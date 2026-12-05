// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/src/png.ts
// Responsibility:   Implements png.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface PngInfo {
  width: number;
  height: number;
  hasAlpha: boolean;
}

/** Reads dimensions and colour type from the IHDR chunk (always the first chunk). */
export function readPngInfo(data: Buffer): PngInfo {
  if (
    data.length < 33 ||
    !data.subarray(0, 8).equals(SIGNATURE) ||
    data.toString('ascii', 12, 16) !== 'IHDR'
  ) {
    throw new Error('Not a PNG file');
  }
  const colorType = data.readUInt8(25);
  return {
    width: data.readUInt32BE(16),
    height: data.readUInt32BE(20),
    hasAlpha: colorType === 4 || colorType === 6,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
