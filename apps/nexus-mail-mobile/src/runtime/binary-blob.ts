// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/binary-blob.ts
// Responsibility:   Implements binary-blob.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// React Native's Blob refuses byte parts and has no arrayBuffer(); postal-mime needs both.
const bytesOf = new WeakMap<object, Uint8Array>();

function isBytes(part: unknown): part is ArrayBuffer | ArrayBufferView {
  return part instanceof ArrayBuffer || ArrayBuffer.isView(part);
}

function joined(parts: readonly unknown[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks = parts.map((part) => {
    if (typeof part === 'string') return encoder.encode(part);
    if (part instanceof ArrayBuffer) return new Uint8Array(part);
    if (ArrayBuffer.isView(part)) return new Uint8Array(part.buffer, part.byteOffset, part.byteLength);
    return bytesOf.get(part as object) ?? new Uint8Array();
  });
  const all = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.length;
  }
  return all;
}

function acceptsBytes(Native: typeof Blob): boolean {
  try {
    return 'arrayBuffer' in new Native([new Uint8Array(1)]);
  } catch {
    return false;
  }
}

export function allowBinaryBlobParts(scope: { Blob: typeof Blob } = globalThis): void {
  const Native = scope.Blob;
  if (acceptsBytes(Native)) return;
  class BinaryBlob extends Native {
    constructor(parts: BlobPart[] = [], options?: BlobPropertyBag) {
      const own = parts.every((part) => typeof part === 'string' || isBytes(part) || bytesOf.has(part));
      super(own && !parts.every((part) => typeof part === 'string') ? [] : parts, options);
      if (own) bytesOf.set(this, joined(parts));
    }

    override get size(): number {
      return bytesOf.get(this)?.length ?? super.size;
    }

    override arrayBuffer(): Promise<ArrayBuffer> {
      const bytes = bytesOf.get(this);
      if (!bytes) return Promise.reject(new TypeError('The blob has no bytes in memory'));
      return Promise.resolve(bytes.slice().buffer);
    }
  }
  scope.Blob = BinaryBlob;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
