// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/uploads.test.ts
// Responsibility:   Implements uploads.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CAPABILITIES, JmapClient, type Session } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { browserLedger, UploadQueue } from './uploads';

function session(maxSizeUpload = 1_000_000): Session {
  return {
    capabilities: {
      [CAPABILITIES.core]: {
        maxSizeUpload,
        maxConcurrentUpload: 4,
        maxSizeRequest: 1,
        maxConcurrentRequests: 1,
        maxCallsInRequest: 1,
        maxObjectsInGet: 1,
        maxObjectsInSet: 1,
        collationAlgorithms: [],
      },
    },
    accounts: {},
    primaryAccounts: {},
    username: 'jan@example.com',
    apiUrl: 'https://mail.example.com/jmap/',
    downloadUrl: 'https://mail.example.com/jmap/download/{accountId}/{blobId}/{name}',
    uploadUrl: 'https://mail.example.com/jmap/upload/{accountId}/',
    eventSourceUrl: 'https://mail.example.com/jmap/eventsource/',
    state: 's',
  };
}

function client(options: { maxSizeUpload?: number; failUpload?: boolean } = {}) {
  let attempts = 0;
  const fetchImpl = (input: RequestInfo | URL): Promise<Response> => {
    if (String(input).endsWith('/.well-known/jmap'))
      return Promise.resolve(Response.json(session(options.maxSizeUpload)));
    attempts += 1;
    if (options.failUpload) return Promise.resolve(new Response(null, { status: 500 }));
    return Promise.resolve(
      Response.json({ blobId: `blob-${String(attempts)}`, type: 'text/plain', size: 1 }),
    );
  };
  return new JmapClient({
    sessionUrl: 'https://mail.example.com/.well-known/jmap',
    fetch: fetchImpl as typeof fetch,
  });
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 10));

describe('upload queue', () => {
  it('uploads a file, reports it and forgets the job', async () => {
    const queue = new UploadQueue(client(), 'a1');
    const heard = vi.fn();
    queue.subscribe(heard);
    const done = vi.fn();
    const id = queue.add(new File(['x'], 'a.txt'), done);
    expect(queue.snapshot()).toMatchObject([{ id, state: 'uploading', problem: null }]);
    await settled();
    expect(done).toHaveBeenCalledWith(expect.objectContaining({ blobId: 'blob-1', name: 'a.txt' }));
    expect(queue.snapshot()).toEqual([]);
    expect(heard).toHaveBeenCalled();
  });

  it('keeps a failed transfer for a retry, and tells a file above the limit from a broken transfer', async () => {
    const broken = new UploadQueue(client({ failUpload: true }), 'a1');
    const id = broken.add(new File(['x'], 'a.txt'), vi.fn());
    await settled();
    expect(broken.snapshot()).toMatchObject([{ id, state: 'failed', problem: 'failed' }]);
    broken.retry('missing');
    broken.retry(id);
    expect(broken.snapshot()[0]?.state).toBe('uploading');
    await settled();
    expect(broken.snapshot()[0]?.state).toBe('failed');

    const small = new UploadQueue(client({ maxSizeUpload: 1 }), 'a1');
    small.add(new File(['xxxx'], 'big.bin'), vi.fn());
    await settled();
    expect(small.snapshot()).toMatchObject([{ state: 'failed', problem: 'too-large' }]);
  });

  it('drops a job that is removed while it runs, without reporting it', async () => {
    const queue = new UploadQueue(client(), 'a1');
    const done = vi.fn();
    const id = queue.add(new File(['x'], 'a.txt'), done);
    queue.remove(id);
    await settled();
    expect(done).not.toHaveBeenCalled();
    expect(queue.snapshot()).toEqual([]);
  });
});

describe('ledger of stored chunks', () => {
  function storage() {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
      removeItem: (key: string) => {
        data.delete(key);
      },
    };
  }

  it('remembers, reads and forgets entries', async () => {
    const browser = storage();
    const ledger = browserLedger(browser);
    expect(await ledger.get('k')).toBeNull();
    await ledger.set('k', { chunkSize: 10, blobIds: ['b1'] });
    expect(await ledger.get('k')).toEqual({ chunkSize: 10, blobIds: ['b1'] });
    await ledger.delete('k');
    expect(await ledger.get('k')).toBeNull();
  });

  it('copes with broken or refusing storage', async () => {
    const broken = browserLedger({
      getItem: () => '{nope',
      setItem: () => undefined,
      removeItem: () => undefined,
    });
    expect(await broken.get('k')).toBeNull();
    const refusing = browserLedger({
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    });
    expect(await refusing.get('k')).toBeNull();
    await expect(refusing.set('k', { chunkSize: 1, blobIds: [] })).resolves.toBeUndefined();
    await expect(refusing.delete('k')).resolves.toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
