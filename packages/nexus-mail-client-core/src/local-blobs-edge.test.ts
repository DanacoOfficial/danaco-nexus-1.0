// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/local-blobs-edge.test.ts
// Responsibility:   Implements local-blobs-edge.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { LocalBlobs } from './local-blobs.js';

const ref = (blobId: string, name = 'a.txt') => ({ blobId, type: 'text/plain', name, size: 1 });

describe('files kept on the device', () => {
  it('hands back the bytes of a file by its id', () => {
    const blobs = new LocalBlobs();
    const id = blobs.add(new Uint8Array([1]));
    expect(blobs.get(id)).toEqual(new Uint8Array([1]));
    expect(blobs.get('unknown')).toBeUndefined();
  });

  it('loads a kept file from memory, a server file from the server, and refuses a local file that is gone', async () => {
    const blobs = new LocalBlobs();
    const download = vi.fn((_blobId: string) => Promise.resolve(new Uint8Array([9])));    const load = blobs.loader(download);
    blobs.remember('server-1', new Uint8Array([2]));
    await expect(load('server-1')).resolves.toEqual(new Uint8Array([2]));
    await expect(load('other')).resolves.toEqual(new Uint8Array([9]));
    expect(download).toHaveBeenCalledTimes(1);
    await expect(load('local:gone')).rejects.toThrow('a local file is no longer available');
  });

  it('says whether a message holds files that are only here, among its attachments and its pictures', () => {
    const blobs = new LocalBlobs();
    const local = blobs.add(new Uint8Array([1]));
    expect(blobs.hasLocal({ attachments: [ref('b1')] })).toBe(false);
    expect(blobs.hasLocal({ attachments: [ref('b1')], inlineImages: [ref(local)] })).toBe(true);
    expect(blobs.hasLocal({ attachments: [ref(local)] })).toBe(true);
  });

  it('uploads the local files once and reuses the blob afterwards', async () => {
    const blobs = new LocalBlobs();
    const local = blobs.add(new Uint8Array([1, 2]));
    const upload = vi.fn((_bytes: Uint8Array, name: string, type: string) => Promise.resolve({ blobId: `server-${name}`, type, name, size: 2 }));
    const first = await blobs.release({ attachments: [ref(local), ref('b9', 'kept.txt')] }, upload);
    expect(first).toEqual({ attachments: [{ ...ref('server-a.txt'), size: 2 }, ref('b9', 'kept.txt')], inlineImages: [] });
    const second = await blobs.release({ attachments: [ref(local)] }, upload);
    expect(second?.attachments[0]).toMatchObject({ blobId: 'server-a.txt' });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(blobs.get('server-a.txt')).toEqual(new Uint8Array([1, 2]));
  });

  it('gives nothing back when no file is only here, and fails for a local file that is gone', async () => {
    const blobs = new LocalBlobs();
    const upload = vi.fn();
    await expect(blobs.release({ attachments: [ref('b1')] }, upload)).resolves.toBeNull();
    await expect(blobs.release({ attachments: [ref('local:gone')] }, upload)).rejects.toThrow('a local file is no longer available');
    expect(upload).not.toHaveBeenCalled();
  });

  it('forgets everything when cleared', () => {
    const blobs = new LocalBlobs();
    const id = blobs.add(new Uint8Array([1]));
    blobs.clear();
    expect(blobs.get(id)).toBeUndefined();
    expect(blobs.isLocal(id)).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
