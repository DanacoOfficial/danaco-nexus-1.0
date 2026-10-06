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
