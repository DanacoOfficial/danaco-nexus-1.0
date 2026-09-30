import { randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import {
  openRange,
  openSegment,
  SEALED_SEGMENT_SIZE,
  SEGMENT_SIZE,
  sealedRange,
  sealedSize,
  sealSegments,
  segmentCount,
} from '../../src/crypto/segment-cipher';
import { contentDisposition, parseRange } from '../../src/files/content.service';
import { clamavScan, verdict } from '../../src/scan/clamav';
import { parseUploadMetadata } from '../../src/uploads/uploads.controller';
import { loadCloudConfig } from '../../src/config';
import { isUniqueViolation } from '../../src/files/nodes.service';
import { createS3Client } from '../../src/storage/object-store';

const context = (size: number, objectKey = 'accounts/a/objects/o') => ({
  key: randomBytes(32),
  noncePrefix: randomBytes(8),
  objectKey,
  size,
});

async function* chunks(buffer: Buffer, size: number) {
  for (let i = 0; i < buffer.length; i += size) yield buffer.subarray(i, i + size);
}

async function collect(iterable: AsyncIterable<Buffer>) {
  const parts: Buffer[] = [];
  for await (const part of iterable) parts.push(part);
  return Buffer.concat(parts);
}

describe('segment cipher', () => {
  it('seals and opens any range, whatever the chunking of the sealed stream', async () => {
    const plain = randomBytes(3 * SEGMENT_SIZE + 1000);
    const ctx = context(plain.length);
    const sealed = sealSegments(ctx, 0, plain);
    expect(sealed.length).toBe(sealedSize(plain.length));
    expect(segmentCount(plain.length)).toBe(4);
    for (const [start, end] of [
      [0, plain.length - 1],
      [10, 20],
      [SEGMENT_SIZE - 5, SEGMENT_SIZE + 5],
      [3 * SEGMENT_SIZE + 10, plain.length - 1],
    ] as const) {
      const range = sealedRange(plain.length, start, end);
      const out = await collect(
        openRange(ctx, range, chunks(sealed.subarray(range.start, range.end + 1), 7777)),
      );
      expect(out.equals(plain.subarray(start, end + 1))).toBe(true);
    }
  });

  it('seals uploads piecewise with continuing segment indexes', async () => {
    const plain = randomBytes(2 * SEGMENT_SIZE + 3);
    const ctx = context(plain.length);
    const sealed = Buffer.concat([
      sealSegments(ctx, 0, plain.subarray(0, SEGMENT_SIZE)),
      sealSegments(ctx, 1, plain.subarray(SEGMENT_SIZE)),
    ]);
    // Each segment depends only on its index, so sealing in pieces equals sealing at once.
    expect(sealed.equals(sealSegments(ctx, 0, plain))).toBe(true);
    const range = sealedRange(plain.length, 0, plain.length - 1);
    expect((await collect(openRange(ctx, range, chunks(sealed, 1 << 20)))).equals(plain)).toBe(
      true,
    );
  });

  it('detects tampering, reordering, a foreign object key and truncation', async () => {
    const plain = randomBytes(2 * SEGMENT_SIZE);
    const ctx = context(plain.length);
    const sealed = sealSegments(ctx, 0, plain);
    const flipped = Buffer.from(sealed);
    flipped[5]! ^= 1;
    expect(() => openSegment(ctx, 0, flipped.subarray(0, SEALED_SEGMENT_SIZE))).toThrow();
    expect(() => openSegment(ctx, 1, sealed.subarray(0, SEALED_SEGMENT_SIZE))).toThrow();
    expect(() =>
      openSegment({ ...ctx, objectKey: 'other' }, 0, sealed.subarray(0, SEALED_SEGMENT_SIZE)),
    ).toThrow();
    // Dropping the last segment makes the new last segment fail its "last" flag.
    const shorter = { ...ctx, size: SEGMENT_SIZE };
    expect(() => openSegment(shorter, 0, sealed.subarray(0, SEALED_SEGMENT_SIZE))).toThrow();
    const range = sealedRange(plain.length, 0, plain.length - 1);
    await expect(
      collect(openRange(ctx, range, chunks(sealed.subarray(0, SEALED_SEGMENT_SIZE), 1000))),
    ).rejects.toThrow();
  });

  it('seals an empty object as one empty segment', () => {
    const ctx = context(0);
    const sealed = sealSegments(ctx, 0, Buffer.alloc(0));
    expect(sealed.length).toBe(16);
    expect(openSegment(ctx, 0, sealed).length).toBe(0);
    // A segment truncated to part of its tag must not verify with the shorter tag.
    expect(() => openSegment(ctx, 0, sealed.subarray(0, 8))).toThrow();
  });
});

describe('HTTP helpers', () => {
  it('parses single byte ranges', () => {
    expect(parseRange(undefined, 10)).toBeUndefined();
    expect(parseRange('bytes=2-4', 10)).toEqual({ start: 2, end: 4 });
    expect(parseRange('bytes=5-', 10)).toEqual({ start: 5, end: 9 });
    expect(parseRange('bytes=-3', 10)).toEqual({ start: 7, end: 9 });
    expect(parseRange('bytes=-30', 10)).toEqual({ start: 0, end: 9 });
    expect(parseRange('bytes=2-400', 10)).toEqual({ start: 2, end: 9 });
    expect(parseRange('bytes=12-', 10)).toBe('unsatisfiable');
    expect(parseRange('bytes=5-2', 10)).toBe('unsatisfiable');
    expect(parseRange('bytes=-', 10)).toBeUndefined();
    expect(parseRange('bytes=1-2,4-5', 10)).toBeUndefined();
  });

  it('writes RFC 6266 file names', () => {
    expect(contentDisposition('attachment', 'Zażółć "gęślą".txt')).toBe(
      `attachment; filename="Za____ _g__l__.txt"; filename*=UTF-8''Za%C5%BC%C3%B3%C5%82%C4%87%20%22g%C4%99%C5%9Bl%C4%85%22.txt`,
    );
  });

  it('decodes tus Upload-Metadata', () => {
    expect(
      parseUploadMetadata(
        `filename ${Buffer.from('a b.txt').toString('base64')},flag,bad!key,${' '}`,
      ),
    ).toEqual({ filename: 'a b.txt', flag: '' });
    expect(parseUploadMetadata(undefined)).toEqual({});
  });
});

describe('ClamAV client', () => {
  let server: Server;
  let reply = 'stream: OK';
  let received = Buffer.alloc(0);
  let closeEarly = false;
  const port = new Promise<number>((resolve) => {
    server = createServer((socket) => {
      const parts: Buffer[] = [];
      socket.on('error', () => undefined);
      socket.on('data', (data: Buffer) => {
        parts.push(data);
        // Like clamd past StreamMaxLength: answer once and hang up while the client still writes.
        if (closeEarly && !socket.writableEnded)
          socket.end('INSTREAM size limit exceeded. ERROR\0');
      });
      socket.on('end', () => undefined);
      const done = () => {
        received = Buffer.concat(parts);
        socket.end(`${reply}\0`);
      };
      socket.on('data', () => {
        const all = Buffer.concat(parts);
        if (!closeEarly && all.length >= 4 && all.subarray(all.length - 4).equals(Buffer.alloc(4)))
          done();
      });
    }).listen(0, '127.0.0.1', () => resolve((server.address() as { port: number }).port));
  });
  afterAll(() => server.close());

  it('streams chunks with length prefixes and reads the verdict', async () => {
    const result = await clamavScan('127.0.0.1', await port, chunks(Buffer.from('hello world'), 4));
    expect(result).toEqual({ status: 'clean' });
    expect(received.subarray(0, 10).toString()).toBe('zINSTREAM\0');
    expect(received.readUInt32BE(10)).toBe(4);
    reply = 'stream: Win.Test.EICAR_HDB-1 FOUND';
    expect(await clamavScan('127.0.0.1', await port, chunks(Buffer.from('x'), 1))).toEqual({
      status: 'infected',
      signature: 'Win.Test.EICAR_HDB-1',
    });
  });

  it('reports files the scanner refuses as unscanned and connection failures as errors', async () => {
    closeEarly = true;
    const big = chunks(randomBytes(4 * 1024 * 1024), 64 * 1024);
    expect((await clamavScan('127.0.0.1', await port, big)).status).toBe('unscanned');
    closeEarly = false;
    await expect(clamavScan('127.0.0.1', 1, chunks(Buffer.from('x'), 1))).rejects.toThrow();
    expect(verdict('strange answer')).toEqual({ status: 'unscanned', reason: 'strange answer' });
  });
});

describe('configuration', () => {
  it('validates the environment at startup', () => {
    expect(() => loadCloudConfig({})).toThrow(/Invalid configuration/);
  });

  it('uses the provider endpoint when no S3 endpoint is configured', async () => {
    const client = createS3Client({
      S3_REGION: 'eu-central-1',
      S3_FORCE_PATH_STYLE: false,
      S3_ACCESS_KEY_ID: 'a',
      S3_SECRET_ACCESS_KEY: 'b',
    } as never);
    expect(await client.config.region()).toBe('eu-central-1');
  });

  it('recognizes unique violations raw and wrapped by Drizzle', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
    expect(isUniqueViolation({ message: 'Failed query', cause: { code: '23505' } })).toBe(true);
    expect(isUniqueViolation({ code: '23503' })).toBe(false);
    expect(isUniqueViolation('23505')).toBe(false);
  });
});
