// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/uploads-local.test.ts
// Responsibility:   Implements uploads-local.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type JmapClient, UploadTooLargeError } from '@nexus-mail/jmap-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalBlobs } from './local-blobs.js';

const mocks = vi.hoisted(() => ({ uploadFile: vi.fn<(...args: unknown[]) => Promise<unknown>>() }));

vi.mock('@nexus-mail/jmap-client', async (original) => ({
  ...(await original<typeof import('@nexus-mail/jmap-client')>()),
  uploadFile: mocks.uploadFile,
}));

const { UploadQueue } = await import('./uploads.js');

const client = {} as JmapClient;
const file = (name = 'a.txt', type = 'text/plain') => new File([new Uint8Array([1, 2, 3])], name, { type });

/** Lets the queued work of the upload finish. */
const settle = async () => {
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
};

beforeEach(() => {
  mocks.uploadFile.mockReset();
  mocks.uploadFile.mockResolvedValue({ blobId: 'b1', type: 'text/plain', size: 3 });
});

describe('uploads', () => {
  it('uploads a file and hands the stored blob over with the name of the file', async () => {
    const queue = new UploadQueue(client, 'a1');
    const done = vi.fn();
    queue.add(file(), done);
    await settle();
    expect(done).toHaveBeenCalledWith({ blobId: 'b1', type: 'text/plain', size: 3, name: 'a.txt' });
    expect(queue.snapshot()).toEqual([]);
  });

  it('passes the ledger on and reports progress', async () => {
    const ledger = { get: vi.fn(), set: vi.fn(), delete: vi.fn() };
    const queue = new UploadQueue(client, 'a1', ledger);
    mocks.uploadFile.mockImplementation((_client, _account, _file, options) => {
      (options as { onProgress: (progress: { loaded: number; total: number }) => void }).onProgress({ loaded: 1, total: 3 });
      expect(queue.snapshot()[0]).toMatchObject({ loaded: 1, total: 3, state: 'uploading' });
      return Promise.resolve({ blobId: 'b1', type: 'text/plain', size: 3 });
    });
    queue.add(file(), vi.fn());
    await settle();
    expect((mocks.uploadFile.mock.calls[0]![3] as { ledger: unknown }).ledger).toBe(ledger);
  });

  it('keeps the bytes next to the upload, so that encrypting the message later needs no download', async () => {
    const blobs = new LocalBlobs();
    const queue = new UploadQueue(client, 'a1');
    queue.add(file(), vi.fn(), { blobs, only: false });
    await settle();
    expect(blobs.get('b1')).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('keeps a file that is to be encrypted on this device and gives its local id', async () => {
    const blobs = new LocalBlobs();
    const queue = new UploadQueue(client, 'a1');
    const done = vi.fn();
    queue.add(file('b.bin', ''), done, { blobs, only: true });
    await settle();
    expect(mocks.uploadFile).not.toHaveBeenCalled();
    const uploaded = done.mock.calls[0]![0] as { blobId: string; type: string; size: number; name: string };
    expect(blobs.isLocal(uploaded.blobId)).toBe(true);
    expect(uploaded).toMatchObject({ type: 'application/octet-stream', size: 3, name: 'b.bin' });
    expect(queue.snapshot()).toEqual([]);
  });

  it('marks a file above the limit of the server as too large and any other failure as failed, and retries only a failed one', async () => {
    const queue = new UploadQueue(client, 'a1');
    const done = vi.fn();
    mocks.uploadFile.mockRejectedValueOnce(new UploadTooLargeError(1, 3));
    const first = queue.add(file(), done);
    await settle();
    expect(queue.snapshot()[0]).toMatchObject({ state: 'failed', problem: 'too-large' });
    mocks.uploadFile.mockRejectedValueOnce(new Error('broken'));
    queue.retry(first);
    await settle();
    expect(queue.snapshot()[0]).toMatchObject({ state: 'failed', problem: 'failed' });
    queue.retry(first);
    await settle();
    expect(done).toHaveBeenCalledTimes(1);
    queue.retry(first);
    queue.retry('unknown');
    expect(mocks.uploadFile).toHaveBeenCalledTimes(3);
  });

  it('forgets a file that is removed while it uploads, and ignores its result', async () => {
    let finish: (value: unknown) => void = () => undefined;
    mocks.uploadFile.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const queue = new UploadQueue(client, 'a1');
    const listener = vi.fn();
    queue.subscribe(listener)();
    const done = vi.fn();
    const id = queue.add(file(), done, { blobs: new LocalBlobs(), only: false });
    await settle();
    queue.remove(id);
    finish({ blobId: 'b1', type: 'text/plain', size: 3 });
    await settle();
    expect(done).not.toHaveBeenCalled();
    expect(queue.snapshot()).toEqual([]);
  });

  it('does not report a failure of an upload that was removed', async () => {
    let fail: (error: Error) => void = () => undefined;
    mocks.uploadFile.mockReturnValue(
      new Promise((_resolve, reject) => {
        fail = reject;
      }),
    );
    const queue = new UploadQueue(client, 'a1');
    const id = queue.add(file(), vi.fn());
    await settle();
    queue.remove(id);
    fail(new Error('aborted'));
    await settle();
    expect(queue.snapshot()).toEqual([]);
  });

  it('notifies the listeners of every change until they leave', async () => {
    const queue = new UploadQueue(client, 'a1');
    const listener = vi.fn();
    const leave = queue.subscribe(listener);
    queue.add(file(), vi.fn());
    await settle();
    expect(listener).toHaveBeenCalled();
    const seen = listener.mock.calls.length;
    leave();
    queue.add(file('b.txt'), vi.fn());
    await settle();
    expect(listener).toHaveBeenCalledTimes(seen);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
