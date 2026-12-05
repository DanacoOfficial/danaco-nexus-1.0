// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/archive.ts
// Responsibility:   Implements archive.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { gunzipSync, inflateRawSync } from 'node:zlib';
import { ReportParseError } from './xml.js';

/** Largest report after decompression; bigger archives are refused rather than expanded. */
export const MAX_REPORT_BYTES = 32 * 1024 * 1024;

const GZIP = [0x1f, 0x8b];
const ZIP_LOCAL = 0x04034b50;
const ZIP_CENTRAL = 0x02014b50;
const ZIP_END = 0x06054b50;

function startsWith(data: Buffer, prefix: readonly number[]): boolean {
  return prefix.every((byte, index) => data[index] === byte);
}

/** Content of the first file of a ZIP archive, located through the central directory. */
function unzipFirst(data: Buffer): Buffer {
  let end = -1;
  for (let index = data.length - 22; index >= Math.max(0, data.length - 22 - 0xffff); index -= 1) {
    if (data.readUInt32LE(index) === ZIP_END) {
      end = index;
      break;
    }
  }
  if (end === -1) throw new ReportParseError('ZIP archive has no end record');
  const entries = data.readUInt16LE(end + 10);
  let central = data.readUInt32LE(end + 16);
  for (let entry = 0; entry < entries; entry += 1) {
    if (central + 46 > data.length || data.readUInt32LE(central) !== ZIP_CENTRAL) {
      throw new ReportParseError('ZIP central directory is damaged');
    }
    const method = data.readUInt16LE(central + 10);
    const compressedSize = data.readUInt32LE(central + 20);
    const nameLength = data.readUInt16LE(central + 28);
    const extraLength = data.readUInt16LE(central + 30);
    const commentLength = data.readUInt16LE(central + 32);
    const local = data.readUInt32LE(central + 42);
    const name = data.toString('utf8', central + 46, central + 46 + nameLength);
    central += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue;
    if (local + 30 > data.length || data.readUInt32LE(local) !== ZIP_LOCAL) {
      throw new ReportParseError('ZIP local header is damaged');
    }
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    if (start + compressedSize > data.length) throw new ReportParseError('ZIP entry is truncated');
    const body = data.subarray(start, start + compressedSize);
    if (method === 0) return body;
    if (method === 8) return inflateRawSync(body, { maxOutputLength: MAX_REPORT_BYTES });
    throw new ReportParseError('ZIP compression method is not supported');
  }
  throw new ReportParseError('ZIP archive has no file');
}

export type ReportDocument = { kind: 'xml' | 'json'; content: string } | null;

/**
 * Plain, gzip or ZIP content of a report attachment as text, classified by its first character; `null`
 * for anything that is neither an XML nor a JSON document (signatures, logos, forwarded messages).
 */
export function readReportAttachment(data: Buffer): ReportDocument {
  let bytes = data;
  try {
    if (startsWith(bytes, GZIP)) bytes = gunzipSync(bytes, { maxOutputLength: MAX_REPORT_BYTES });
    else if (bytes.length >= 4 && bytes.readUInt32LE(0) === ZIP_LOCAL) bytes = unzipFirst(bytes);
  } catch (error) {
    if (error instanceof ReportParseError) throw error;
    throw new ReportParseError('Report archive cannot be decompressed');
  }
  const text = bytes
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart();
  if (text.startsWith('<')) return { kind: 'xml', content: text };
  if (text.startsWith('{')) return { kind: 'json', content: text };
  return null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
