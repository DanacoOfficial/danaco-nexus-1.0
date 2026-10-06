import { createCipheriv, createDecipheriv } from 'node:crypto';

/**
 * Objects are encrypted in fixed 64 KiB plaintext segments, each sealed with AES-256-GCM
 * (STREAM construction). Every segment stands alone, so a byte range is served by fetching and
 * opening only the segments it touches, and uploads can be sealed piece by piece.
 *
 * Nonce = 8-byte random prefix per object || 4-byte big-endian segment index. The associated data
 * binds each segment to its object, index and the "last segment" flag, so segments cannot be
 * reordered, moved between objects or cut off at a segment boundary without detection.
 */
export const SEGMENT_SIZE = 64 * 1024;
export const TAG_SIZE = 16;
export const SEALED_SEGMENT_SIZE = SEGMENT_SIZE + TAG_SIZE;
export const NONCE_PREFIX_SIZE = 8;

function nonce(prefix: Buffer, index: number): Buffer {
  const value = Buffer.alloc(12);
  prefix.copy(value, 0, 0, NONCE_PREFIX_SIZE);
  value.writeUInt32BE(index, NONCE_PREFIX_SIZE);
  return value;
}

function associatedData(objectKey: string, index: number, last: boolean): Buffer {
  return Buffer.from(`${objectKey}|${index}|${last ? 1 : 0}`);
}

export interface ObjectCipherContext {
  key: Buffer;
  noncePrefix: Buffer;
  objectKey: string;
  /** Plaintext size of the whole object (decides which segment is the last one). */
  size: number;
}

export function segmentCount(size: number): number {
  return Math.max(1, Math.ceil(size / SEGMENT_SIZE));
}

export function sealedSize(size: number): number {
  return size + segmentCount(size) * TAG_SIZE;
}

export function sealSegment(
  context: ObjectCipherContext,
  index: number,
  plaintext: Buffer,
): Buffer {
  const last = index === segmentCount(context.size) - 1;
  const cipher = createCipheriv('aes-256-gcm', context.key, nonce(context.noncePrefix, index));
  cipher.setAAD(associatedData(context.objectKey, index, last));
  return Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
}

export function openSegment(context: ObjectCipherContext, index: number, sealed: Buffer): Buffer {
  const last = index === segmentCount(context.size) - 1;
  // A fixed tag length: a truncated segment must not verify with a shorter, weaker tag.
  const decipher = createDecipheriv('aes-256-gcm', context.key, nonce(context.noncePrefix, index), {
    authTagLength: TAG_SIZE,
  });
  decipher.setAAD(associatedData(context.objectKey, index, last));
  decipher.setAuthTag(sealed.subarray(sealed.length - TAG_SIZE));
  return Buffer.concat([
    decipher.update(sealed.subarray(0, sealed.length - TAG_SIZE)),
    decipher.final(),
  ]);
}

/** Seals consecutive whole segments starting at `firstIndex`; the final piece may be partial. */
export function sealSegments(
  context: ObjectCipherContext,
  firstIndex: number,
  plaintext: Buffer,
): Buffer {
  // An empty object still has one (empty) segment, so its tag proves nothing was cut off.
  if (plaintext.length === 0) return sealSegment(context, firstIndex, plaintext);
  const out: Buffer[] = [];
  for (let offset = 0; offset < plaintext.length; offset += SEGMENT_SIZE) {
    out.push(
      sealSegment(
        context,
        firstIndex + offset / SEGMENT_SIZE,
        plaintext.subarray(offset, offset + SEGMENT_SIZE),
      ),
    );
  }
  return Buffer.concat(out);
}

export interface SealedRange {
  firstSegment: number;
  lastSegment: number;
  /** Byte range of the sealed object to fetch (inclusive end, as in HTTP Range). */
  start: number;
  end: number;
  /** Bytes to drop from the first opened segment and to keep in total. */
  skip: number;
  length: number;
}

/** Maps a plaintext byte range (inclusive) to the sealed segments that contain it. */
export function sealedRange(size: number, start: number, end: number): SealedRange {
  const firstSegment = Math.floor(start / SEGMENT_SIZE);
  const lastSegment = Math.floor(end / SEGMENT_SIZE);
  const lastSealedEnd = Math.min((lastSegment + 1) * SEALED_SEGMENT_SIZE, sealedSize(size)) - 1;
  return {
    firstSegment,
    lastSegment,
    start: firstSegment * SEALED_SEGMENT_SIZE,
    end: lastSealedEnd,
    skip: start - firstSegment * SEGMENT_SIZE,
    length: end - start + 1,
  };
}

/**
 * Opens a stream of sealed bytes covering `range` and yields the requested plaintext. Sealed
 * input may arrive in arbitrary chunks; segments are opened as soon as they are complete.
 */
export async function* openRange(
  context: ObjectCipherContext,
  range: SealedRange,
  sealed: AsyncIterable<Uint8Array>,
): AsyncGenerator<Buffer> {
  let pending = Buffer.alloc(0);
  let index = range.firstSegment;
  let skip = range.skip;
  let remaining = range.length;
  const emit = function* (segment: Buffer) {
    const plain = openSegment(context, index, segment);
    index += 1;
    const piece = plain.subarray(skip, skip + remaining);
    skip = 0;
    remaining -= piece.length;
    if (piece.length > 0) yield piece;
  };
  for await (const chunk of sealed) {
    pending = pending.length === 0 ? Buffer.from(chunk) : Buffer.concat([pending, chunk]);
    while (pending.length >= SEALED_SEGMENT_SIZE && index <= range.lastSegment && remaining > 0) {
      const lastSegment = index === segmentCount(context.size) - 1;
      if (lastSegment) break;
      yield* emit(pending.subarray(0, SEALED_SEGMENT_SIZE));
      pending = pending.subarray(SEALED_SEGMENT_SIZE);
    }
  }
  if (pending.length > 0 && remaining > 0) yield* emit(pending);
  if (remaining > 0) throw new Error('Sealed object is shorter than its recorded size');
}
