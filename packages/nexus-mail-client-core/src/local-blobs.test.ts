// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/local-blobs.test.ts
// Responsibility:   Implements local-blobs.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { LocalBlobs } from './local-blobs.js';

const ref = (blobId: string, name = 'a.txt') => ({ blobId, type: 'text/plain', name, size: 3 });

describe('LocalBlobs', () => {
  it('keeps a file under a local id and serves it without the server', async () => {
    const local = new LocalBlobs();
    const id = local.add(new Uint8Array([1, 2, 3]));
    expect(local.isLocal(id)).toBe(true);
    const download = vi.fn();
    expect(await local.loader(download)(id)).toEqual(new Uint8Array([1, 2, 3]));
    expect(download).not.toHaveBeenCalled();
  });

  it('serves an uploaded file it remembers from memory and downloads one it never saw', async () => {
    const local = new LocalBlobs();
    local.remember('b1', new Uint8Array([9]));
    const download = vi.fn().mockResolvedValue(new Uint8Array([7]));
    expect(await local.loader(download)('b1')).toEqual(new Uint8Array([9]));
    expect(await local.loader(download)('b2')).toEqual(new Uint8Array([7]));
    expect(download).toHaveBeenCalledOnce();
  });

  it('uploads local files when encryption is off, once, and leaves the others alone', async () => {
    const local = new LocalBlobs();
    const id = local.add(new Uint8Array([1, 2, 3]));
    const upload = vi.fn().mockResolvedValue({ blobId: 'server1', type: 'text/plain', name: 'a.txt', size: 3 });
    const fields = { attachments: [ref(id), ref('server0', 'b.txt')], inlineImages: [] };
    const first = await local.release(fields, upload);
    expect(first?.attachments.map((entry) => entry.blobId)).toEqual(['server1', 'server0']);
    await local.release(fields, upload);
    expect(upload).toHaveBeenCalledOnce();
    expect(await local.release({ attachments: [ref('server0')] }, upload)).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
