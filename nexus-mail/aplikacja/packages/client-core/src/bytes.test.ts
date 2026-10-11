import { describe, expect, it } from 'vitest';
import { fromBase64, toBase64 } from './bytes.js';

describe('base64', () => {
  it('round-trips binary data, also longer than one chunk', () => {
    const data = Uint8Array.from({ length: 70_000 }, (_, index) => index % 256);
    expect(fromBase64(toBase64(data))).toEqual(data);
  });

  it('encodes known values', () => {
    expect(toBase64(Uint8Array.from([72, 105]))).toBe('SGk=');
    expect(fromBase64('SGk=')).toEqual(Uint8Array.from([72, 105]));
  });
});
