import { Injectable } from '@nestjs/common';
import { DomainError } from '@nexus/service-kit';
import { Readable } from 'node:stream';
import { AccountKeysService } from '../crypto/account-keys.service.js';
import { openRange, sealedRange } from '../crypto/segment-cipher.js';
import { ObjectStore } from '../storage/object-store.js';

export interface StoredObject {
  accountId: string;
  objectKey: string;
  noncePrefix: Buffer;
  size: number;
}

export interface ByteRange {
  start: number;
  end: number;
}

/** Parses a single-range "bytes=a-b" / "bytes=a-" / "bytes=-n" header (RFC 9110 §14.1.2). */
export function parseRange(
  header: string | undefined,
  size: number,
): ByteRange | undefined | 'unsatisfiable' {
  if (!header) return undefined;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === '' && match[2] === '')) return undefined;
  let start: number;
  let end: number;
  if (match[1] === '') {
    const suffix = Number(match[2]);
    if (suffix === 0) return 'unsatisfiable';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start >= size || start > end) return 'unsatisfiable';
  return { start, end };
}

/** RFC 6266 filename parameters: an ASCII fallback plus the exact UTF-8 name. */
export function contentDisposition(kind: 'inline' | 'attachment', name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/** Decrypting reads of stored objects, whole or by byte range. */
@Injectable()
export class ContentService {
  constructor(
    private readonly store: ObjectStore,
    private readonly keys: AccountKeysService,
  ) {}

  async open(object: StoredObject, range?: ByteRange): Promise<Readable> {
    if (object.size === 0) return Readable.from([]);
    const wanted = range ?? { start: 0, end: object.size - 1 };
    const sealed = sealedRange(object.size, wanted.start, wanted.end);
    const key = await this.keys.dataKey(object.accountId);
    const source = await this.store.read(object.objectKey, {
      start: sealed.start,
      end: sealed.end,
    });
    return Readable.from(
      openRange(
        { key, noncePrefix: object.noncePrefix, objectKey: object.objectKey, size: object.size },
        sealed,
        source,
      ),
    );
  }
}

export class ScanBlockedError extends DomainError {
  constructor(status: 'pending' | 'infected') {
    super(
      status === 'infected' ? 'file_infected' : 'scan_pending',
      status === 'infected' ? 403 : 409,
      status === 'infected' ? 'File blocked by the antivirus scan' : 'File is being scanned',
      status === 'infected'
        ? 'The antivirus scanner found malware in this file'
        : 'Try again in a moment',
    );
  }
}
