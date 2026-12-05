// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/src/icns.ts
// Responsibility:   Implements icns.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readPngInfo } from './png.ts';

/** PNG-backed ICNS element types by pixel size (Apple Icon Image format). */
const ICNS_TYPES: Record<number, string[]> = {
  16: ['icp4'],
  32: ['icp5', 'ic11'],
  64: ['icp6', 'ic12'],
  128: ['ic07'],
  256: ['ic08', 'ic13'],
  512: ['ic09', 'ic14'],
  1024: ['ic10'],
};

/**
 * Builds an .icns file from square PNGs. Each size is stored under every element type that
 * uses that pixel size (e.g. 32px serves both 32x32 @1x and 16x16 @2x).
 */
export function buildIcns(pngs: Buffer[]): Buffer {
  const chunks: Buffer[] = [];
  for (const png of pngs) {
    const { width, height } = readPngInfo(png);
    const types = ICNS_TYPES[width];
    if (width !== height || !types)
      throw new Error(`Unsupported ICNS image size ${width}x${height}`);
    for (const type of types) {
      const header = Buffer.alloc(8);
      header.write(type, 0, 'ascii');
      header.writeUInt32BE(png.length + 8, 4);
      chunks.push(header, png);
    }
  }
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(8);
  header.write('icns', 0, 'ascii');
  header.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([header, body]);
}

export function readIcnsTypes(data: Buffer): string[] {
  if (data.toString('ascii', 0, 4) !== 'icns' || data.readUInt32BE(4) !== data.length)
    throw new Error('Not an .icns file');
  const types: string[] = [];
  for (let offset = 8; offset < data.length; offset += data.readUInt32BE(offset + 4)) {
    types.push(data.toString('ascii', offset, offset + 4));
  }
  return types;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
