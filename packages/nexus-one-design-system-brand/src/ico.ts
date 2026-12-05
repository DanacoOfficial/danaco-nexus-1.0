// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/src/ico.ts
// Responsibility:   Implements ico.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readPngInfo } from './png.ts';

/**
 * Builds a Windows .ico containing PNG-compressed images (supported since Windows Vista).
 * Layout: ICONDIR (6 bytes), one ICONDIRENTRY (16 bytes) per image, then the PNG payloads.
 */
export function buildIco(pngs: Buffer[]): Buffer {
  if (pngs.length === 0) throw new Error('An .ico needs at least one image');
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * pngs.length;
  for (const png of pngs) {
    const { width, height } = readPngInfo(png);
    if (width > 256 || height > 256)
      throw new Error(`Icon images must be at most 256px, got ${width}x${height}`);
    const entry = Buffer.alloc(16);
    entry.writeUInt8(width === 256 ? 0 : width, 0);
    entry.writeUInt8(height === 256 ? 0 : height, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...pngs]);
}

export interface IcoEntry {
  width: number;
  height: number;
  size: number;
  offset: number;
}

export function readIcoEntries(data: Buffer): IcoEntry[] {
  if (data.readUInt16LE(0) !== 0 || data.readUInt16LE(2) !== 1) throw new Error('Not an .ico file');
  const count = data.readUInt16LE(4);
  return Array.from({ length: count }, (_, i) => {
    const base = 6 + i * 16;
    return {
      width: data.readUInt8(base) || 256,
      height: data.readUInt8(base + 1) || 256,
      size: data.readUInt32LE(base + 8),
      offset: data.readUInt32LE(base + 12),
    };
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
