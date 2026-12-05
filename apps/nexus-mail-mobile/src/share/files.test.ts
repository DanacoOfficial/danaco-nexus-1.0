// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/share/files.test.ts
// Responsibility:   Implements files.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getDocumentAsync: vi.fn(),
  launchImageLibraryAsync: vi.fn(),
  files: [] as { args: unknown[]; created?: unknown; written?: Uint8Array; uri: string }[],
  arrayBuffer: vi.fn<() => Promise<ArrayBuffer>>(),
}));

vi.mock('expo-document-picker', () => ({ getDocumentAsync: mocks.getDocumentAsync }));
vi.mock('expo-image-picker', () => ({ launchImageLibraryAsync: mocks.launchImageLibraryAsync }));
vi.mock('expo-file-system', () => ({
  Paths: { cache: 'cache-directory' },
  File: class {
    uri: string;
    created?: unknown;
    written?: Uint8Array;
    constructor(...args: unknown[]) {
      this.uri = `file://${args.map(String).join('/')}`;
      mocks.files.push(Object.assign(this, { args }));
    }
    arrayBuffer() {
      return mocks.arrayBuffer();
    }
    create(options: unknown) {
      this.created = options;
    }
    write(bytes: Uint8Array) {
      this.written = bytes;
    }
  },
}));

const files = await import('./files');

beforeEach(() => {
  vi.clearAllMocks();
  mocks.files.length = 0;
});

describe('picking files', () => {
  it('lists the documents chosen, copied to the cache so they can be read', async () => {
    mocks.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///cache/a.pdf', name: 'a.pdf', size: 12, mimeType: 'application/pdf' },
        { uri: 'file:///cache/b.bin', name: 'b.bin' },
      ],
    });
    expect(await files.pickFiles()).toEqual([
      { path: 'file:///cache/a.pdf', name: 'a.pdf', size: 12, type: 'application/pdf' },
      { path: 'file:///cache/b.bin', name: 'b.bin', size: 0, type: undefined },
    ]);
    expect(mocks.getDocumentAsync).toHaveBeenCalledWith({ multiple: true, copyToCacheDirectory: true });
  });

  it('lists nothing when the person cancels', async () => {
    mocks.getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    expect(await files.pickFiles()).toEqual([]);
    mocks.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null });
    expect(await files.pickPhotos()).toEqual([]);
  });

  it('lists photos with their names, or numbered names when the library gives none', async () => {
    mocks.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///p/1.jpg', fileName: 'IMG_1.jpg', fileSize: 2048, mimeType: 'image/jpeg' },
        { uri: 'file:///p/2.jpg' },
      ],
    });
    expect(await files.pickPhotos()).toEqual([
      { path: 'file:///p/1.jpg', name: 'IMG_1.jpg', size: 2048, type: 'image/jpeg' },
      { path: 'file:///p/2.jpg', name: 'photo-2.jpg', size: 0, type: undefined },
    ]);
    expect(mocks.launchImageLibraryAsync).toHaveBeenCalledWith({ allowsMultipleSelection: true, quality: 1 });
  });
});

describe('reading and writing files', () => {
  it('reads a file as bytes', async () => {
    mocks.arrayBuffer.mockResolvedValue(new Uint8Array([1, 2, 3]).buffer);
    expect(await files.readFile('file:///cache/a.pdf')).toEqual(new Uint8Array([1, 2, 3]));
    expect(mocks.files[0]?.args).toEqual(['file:///cache/a.pdf']);
  });

  it('writes downloaded bytes to the cache under a safe name and returns the address', () => {
    const bytes = new Uint8Array([9, 8]);
    const uri = files.saveToCache('../../etc/pass wd?.pdf', bytes);
    const file = mocks.files[0]!;
    expect(file.args[0]).toBe('cache-directory');
    expect(String(file.args[1])).not.toMatch(/[/\\]/);
    expect(file.created).toEqual({ overwrite: true });
    expect(file.written).toBe(bytes);
    expect(uri).toBe(file.uri);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
