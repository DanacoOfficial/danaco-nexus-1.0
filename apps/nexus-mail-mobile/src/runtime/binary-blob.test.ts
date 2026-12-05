// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/binary-blob.test.ts
// Responsibility:   Implements binary-blob.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { allowBinaryBlobParts } from './binary-blob';

/** The Blob of React Native: string and Blob parts only, no arrayBuffer(). */
class NativeBlob {
  readonly parts: unknown[];
  constructor(parts: unknown[] = []) {
    if (parts.some((part) => part instanceof ArrayBuffer || ArrayBuffer.isView(part))) {
      throw new Error("Creating blobs from 'ArrayBuffer' and 'ArrayBufferView' are not supported");
    }
    this.parts = parts;
  }

  get size(): number {
    return this.parts.length;
  }
}

function reactNative() {
  const scope = { Blob: NativeBlob as unknown as typeof Blob };
  allowBinaryBlobParts(scope);
  return scope;
}

describe('allowBinaryBlobParts', () => {
  it('joins byte, text and earlier blob parts in memory, as postal-mime needs', async () => {
    const { Blob } = reactNative();
    const first = new Blob([new Uint8Array([1, 2])]);
    const blob = new Blob([
      first,
      new Uint8Array([3, 4]).buffer,
      new DataView(new Uint8Array([9, 5]).buffer, 1),
      'a',
    ]);
    expect(blob).toBeInstanceOf(NativeBlob);
    expect(blob.size).toBe(6);
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([1, 2, 3, 4, 5, 97]);
  });

  it('keeps text parts in the native blob and in memory', async () => {
    const { Blob } = reactNative();
    const blob = new Blob(['ab']);
    expect((blob as unknown as NativeBlob).parts).toEqual(['ab']);
    expect(new TextDecoder().decode(await blob.arrayBuffer())).toBe('ab');
  });

  it('leaves a blob of native parts to the platform', async () => {
    const { Blob } = reactNative();
    const native = new NativeBlob(['x']) as unknown as Blob;
    const blob = new Blob([native, 'y']);
    expect(blob.size).toBe(2);
    await expect(blob.arrayBuffer()).rejects.toBeInstanceOf(TypeError);
    expect(new Blob().size).toBe(0);
  });

  it('changes nothing where Blob takes bytes', () => {
    const scope = { Blob };
    allowBinaryBlobParts(scope);
    expect(scope.Blob).toBe(Blob);
    allowBinaryBlobParts();
    expect(globalThis.Blob).toBe(Blob);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
