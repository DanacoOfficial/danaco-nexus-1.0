// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/compose-session-protection.test.ts
// Responsibility:   Implements compose-session-protection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { type ComposeFields, emptyFields } from './composer.js';
import { ComposeSession, type ProtectedMessage } from './compose-session.js';
import { CryptoError } from './crypto/types.js';
import { LocalBlobs } from './local-blobs.js';

const identity = { id: 'id1', name: 'Jan', email: 'jan@x.pl', textSignature: '' } as Identity;
const sealed: ProtectedMessage = { message: Uint8Array.from([1, 2, 3]), from: 'jan@x.pl', recipients: ['anna@x.pl'] };
const offline = () => new JmapNetworkError(new Error('offline'));

function setup(options: { local?: boolean; queue?: boolean } = {}) {
  const composer = {
    saveDraft: vi.fn(() => Promise.resolve('d1')),
    saveRawDraft: vi.fn(() => Promise.resolve('d2')),
    sendRaw: vi.fn(() => Promise.resolve({ submissionId: 's2', releaseAt: new Date(10_000) })),
    send: vi.fn(() => Promise.resolve({ submissionId: 's1', releaseAt: new Date(10_000) })),
    undo: vi.fn(() => Promise.resolve(true)),
    discard: vi.fn(() => Promise.resolve()),
    canUndo: true,
  };
  const queue = { keep: vi.fn(() => Promise.resolve()), drop: vi.fn(() => Promise.resolve()) };
  const local = new LocalBlobs();
  const deps = {
    composer,
    identities: [identity],
    upload: vi.fn((_bytes: Uint8Array, name: string, type: string) => Promise.resolve({ blobId: `blob-${name}`, type, name, size: 3 })),
    pickFiles: vi.fn(() => Promise.resolve([])),
    readFile: vi.fn(() => Promise.resolve(Uint8Array.from([1, 2, 3]))),
    maxUploadBytes: 100,
    protect: vi.fn<(fields: ComposeFields, mode: 'draft' | 'send') => Promise<ProtectedMessage | null>>(() => Promise.resolve(null)),
    autocrypt: vi.fn<(identityId: string) => Promise<string | null>>(() => Promise.resolve(null)),
    ...(options.local ? { local } : {}),
    ...(options.queue === false ? {} : { queue }),
    schedule: (): (() => void) => () => undefined,
  };
  const fields: ComposeFields = { ...emptyFields('id1'), to: 'anna@x.pl', subject: 'Temat', text: 'Treść' };
  return { session: new ComposeSession(deps, fields), deps, composer, queue, local };
}

describe('protected drafts', () => {
  it('stores the protected form of a draft and not the plain one', async () => {
    const { session, deps, composer } = setup();
    deps.protect.mockResolvedValueOnce(sealed);
    await session.saveNow();
    expect(deps.protect).toHaveBeenCalledWith(expect.objectContaining({ subject: 'Temat' }), 'draft');
    expect(composer.saveRawDraft).toHaveBeenCalledWith(sealed.message);
    expect(composer.saveDraft).not.toHaveBeenCalled();
    expect(session.status).toBe('saved');
  });

  it('reports why a draft could not be protected', async () => {
    const { session, deps, composer } = setup();
    deps.protect.mockRejectedValueOnce(new CryptoError('no-key', []));
    await session.saveNow();
    expect(session.status).toBe('failed');
    expect(session.error?.key).toBe('errors.cryptoNoKey');
    expect(composer.saveDraft).not.toHaveBeenCalled();
  });

  it('keeps a draft in the outbox when the connection fails, as protected bytes only', async () => {
    const { session, deps, composer, queue } = setup();
    session.update({ html: '<p>Treść</p>' });
    deps.protect.mockResolvedValueOnce(sealed);
    composer.saveRawDraft.mockRejectedValueOnce(offline());
    await session.saveNow();
    expect(session.status).toBe('queued');
    expect(queue.keep).toHaveBeenCalledWith({
      kind: 'draft',
      fields: expect.objectContaining({ text: '', html: '' }),
      sealed: { message: 'AQID', from: 'jan@x.pl', recipients: ['anna@x.pl'] },
    });
  });

  it('keeps an ordinary draft in the outbox with its text when the connection fails', async () => {
    const { session, composer, queue } = setup();
    composer.saveDraft.mockRejectedValueOnce(offline());
    await session.saveNow();
    expect(session.status).toBe('queued');
    expect(queue.keep).toHaveBeenCalledWith({ kind: 'draft', fields: expect.objectContaining({ text: 'Treść' }) });
  });

  it('shows the lost connection as an error when there is no outbox', async () => {
    const { session, composer } = setup({ queue: false });
    composer.saveDraft.mockRejectedValueOnce(offline());
    await session.saveNow();
    expect(session.status).toBe('failed');
    expect(session.error?.key).toBe('errors.network');
  });

  it('says the draft could not wait when the outbox itself fails', async () => {
    const { session, composer, queue } = setup();
    composer.saveDraft.mockRejectedValueOnce(offline());
    queue.keep.mockRejectedValueOnce(new Error('disk full'));
    await session.saveNow();
    expect(session.status).toBe('failed');
  });
});

describe('sending a protected message', () => {
  it('sends the protected bytes with the envelope and the chosen time, and forgets the copy in the outbox', async () => {
    const { session, deps, composer, queue } = setup();
    deps.protect.mockResolvedValueOnce(sealed);
    const at = new Date('2026-12-01T08:00:00Z');
    await expect(session.send(at)).resolves.toBe(true);
    expect(composer.sendRaw).toHaveBeenCalledWith(sealed.message, { identityId: 'id1', from: 'jan@x.pl', recipients: ['anna@x.pl'], sendAt: at });
    expect(composer.send).not.toHaveBeenCalled();
    expect(queue.drop).toHaveBeenCalled();
    expect(session.status).toBe('sent');
    expect(session.undo?.submissionId).toBe('s2');
  });

  it('sends a protected message at once when no time is chosen, and ignores a failing outbox', async () => {
    const { session, deps, composer, queue } = setup();
    deps.protect.mockResolvedValueOnce(sealed);
    queue.drop.mockRejectedValueOnce(new Error('disk'));
    await expect(session.send()).resolves.toBe(true);
    expect(composer.sendRaw).toHaveBeenCalledWith(sealed.message, { identityId: 'id1', from: 'jan@x.pl', recipients: ['anna@x.pl'] });
  });

  it('does not send when the message cannot be protected', async () => {
    const { session, deps, composer } = setup();
    deps.protect.mockRejectedValueOnce(new CryptoError('no-key', []));
    await expect(session.send()).resolves.toBe(false);
    expect(session.status).toBe('failed');
    expect(composer.sendRaw).not.toHaveBeenCalled();
    expect(composer.send).not.toHaveBeenCalled();
  });

  it('keeps a protected message in the outbox when the connection fails', async () => {
    const { session, deps, composer, queue } = setup();
    deps.protect.mockResolvedValueOnce(sealed);
    composer.sendRaw.mockRejectedValueOnce(offline());
    const at = new Date('2026-12-01T08:00:00Z');
    await expect(session.send(at)).resolves.toBe(true);
    expect(session.status).toBe('queued');
    expect(queue.keep).toHaveBeenCalledWith({
      kind: 'send',
      fields: expect.objectContaining({ text: '' }),
      sealed: { message: 'AQID', from: 'jan@x.pl', recipients: ['anna@x.pl'] },
      sendAt: at.toISOString(),
    });
  });

  it('protects a message again before it waits, when it was meant to be encrypted', async () => {
    const { session, deps, composer, queue } = setup();
    session.update({ protection: { encrypt: true, sign: false, protocol: 'openpgp' } });
    deps.protect.mockResolvedValueOnce(null).mockResolvedValueOnce(sealed);
    composer.send.mockRejectedValueOnce(offline());
    await expect(session.send()).resolves.toBe(true);
    expect(deps.protect).toHaveBeenLastCalledWith(expect.anything(), 'send');
    expect(queue.keep).toHaveBeenCalledWith(expect.objectContaining({ kind: 'send', sealed: expect.anything() }));
  });

  it('does not let an encrypted message wait as plain text', async () => {
    const { session, deps, composer, queue } = setup();
    session.update({ protection: { encrypt: true, sign: false, protocol: 'openpgp' } });
    deps.protect.mockResolvedValue(null);
    composer.send.mockRejectedValueOnce(offline());
    await expect(session.send()).resolves.toBe(false);
    expect(queue.keep).not.toHaveBeenCalled();
    expect(session.status).toBe('failed');
  });

  it('lets a signed message wait only when it can be signed first', async () => {
    const { session, deps, composer, queue } = setup();
    session.update({ protection: { encrypt: false, sign: true, protocol: 'smime' } });
    deps.protect.mockResolvedValueOnce(null).mockResolvedValueOnce(sealed);
    composer.send.mockRejectedValueOnce(offline());
    await expect(session.send()).resolves.toBe(true);
    expect(queue.keep).toHaveBeenCalledTimes(1);
  });

  it('lets a draft that is only signed wait as it is', async () => {
    const { session, composer, queue } = setup();
    session.update({ protection: { encrypt: false, sign: true, protocol: 'smime' } });
    composer.saveDraft.mockRejectedValueOnce(offline());
    await session.saveNow();
    expect(queue.keep).toHaveBeenCalledWith({ kind: 'draft', fields: expect.objectContaining({ text: 'Treść' }) });
  });

  it('shows the lost connection when there is no outbox, and any other failure as it is', async () => {
    const { session, composer } = setup({ queue: false });
    composer.send.mockRejectedValueOnce(offline());
    await expect(session.send()).resolves.toBe(false);
    expect(session.error?.key).toBe('errors.network');
    composer.send.mockRejectedValueOnce(new Error('boom'));
    await expect(session.send()).resolves.toBe(false);
    expect(session.error?.key).toBe('errors.generic');
  });
});

describe('what is added before storing or sending', () => {
  it('turns the files that stayed on the device into uploaded ones when encryption is off', async () => {
    const { session, deps, composer, local } = setup({ local: true });
    const id = local.add(Uint8Array.from([9, 9]));
    session.update({ attachments: [{ blobId: id, type: 'text/plain', name: 'a.txt', size: 2 }] });
    await session.saveNow();
    expect(deps.upload).toHaveBeenCalledWith(Uint8Array.from([9, 9]), 'a.txt', 'text/plain');
    expect(composer.saveDraft).toHaveBeenCalledWith(
      expect.objectContaining({ attachments: [expect.objectContaining({ blobId: 'blob-a.txt' })] }),
    );
  });

  it('keeps the files on the device while the message is to be encrypted', async () => {
    const { session, deps, local } = setup({ local: true });
    const id = local.add(Uint8Array.from([9, 9]));
    session.update({ protection: { encrypt: true, sign: false, protocol: 'openpgp' }, attachments: [{ blobId: id, type: 'text/plain', name: 'a.txt', size: 2 }] });
    await session.saveNow();
    expect(deps.upload).not.toHaveBeenCalled();
  });

  it('adds the key header of an ordinary message, and goes on without it when it cannot be made', async () => {
    const { session, deps, composer } = setup();
    deps.autocrypt.mockResolvedValueOnce('addr=jan@x.pl; keydata=AAAA');
    await session.send();
    expect(deps.autocrypt).toHaveBeenCalledWith('id1');
    expect(composer.send).toHaveBeenLastCalledWith(expect.objectContaining({ autocrypt: 'addr=jan@x.pl; keydata=AAAA' }), 'id1', undefined);
    deps.autocrypt.mockRejectedValueOnce(new Error('no key'));
    await session.send();
    expect(composer.send).toHaveBeenLastCalledWith(expect.not.objectContaining({ autocrypt: expect.anything() }), 'id1', undefined);
  });

  it('adds no key header to a message that is encrypted or signed', async () => {
    const { session, deps, composer } = setup();
    session.update({ protection: { encrypt: false, sign: true, protocol: 'openpgp' } });
    await session.send();
    expect(deps.autocrypt).not.toHaveBeenCalled();
    expect(composer.send).toHaveBeenCalled();
  });

  it('adds a key header when the choice of protection is on but nothing is protected', async () => {
    const { session, deps } = setup();
    session.update({ protection: { encrypt: false, sign: false, protocol: 'openpgp' } });
    await session.send();
    expect(deps.autocrypt).toHaveBeenCalled();
  });

  it('does not send when the form is not valid', async () => {
    const { session, composer } = setup();
    session.update({ to: 'not an address' });
    await expect(session.send()).resolves.toBe(false);
    expect(session.status).toBe('failed');
    expect(composer.send).not.toHaveBeenCalled();
  });
});

describe('attachments', () => {
  const file = { path: '/tmp/a.png', name: 'a.png', size: 3 };

  it('uploads a chosen file and remembers its bytes for later encryption', async () => {
    const { session, deps, local } = setup({ local: true });
    await session.attachPicked([file]);
    expect(deps.upload).toHaveBeenCalledWith(Uint8Array.from([1, 2, 3]), 'a.png', 'image/png');
    expect(local.get('blob-a.png')).toEqual(Uint8Array.from([1, 2, 3]));
    expect(session.fields.attachments).toHaveLength(1);
  });

  it('keeps a file on the device while the message is to be encrypted', async () => {
    const { session, deps, local } = setup({ local: true });
    session.update({ protection: { encrypt: true, sign: false, protocol: 'openpgp' } });
    await session.attachPicked([{ ...file, type: 'image/x-special' }]);
    expect(deps.upload).not.toHaveBeenCalled();
    const attached = session.fields.attachments[0]!;
    expect(local.isLocal(attached.blobId)).toBe(true);
    expect(attached).toMatchObject({ type: 'image/x-special', name: 'a.png', size: 3 });
  });

  it('refuses a file that is too large and goes on with the others', async () => {
    const { session, deps } = setup();
    await session.attachPicked([{ ...file, size: 1000 }, { ...file, name: 'b.png' }]);
    expect(deps.upload).toHaveBeenCalledTimes(1);
    expect(session.fields.attachments.map((entry) => entry.name)).toEqual(['b.png']);
  });

  it('reports a file that cannot be read, and a picker that fails', async () => {
    const { session, deps } = setup();
    deps.readFile.mockRejectedValueOnce(new Error('gone'));
    await session.attachPicked([file]);
    expect(session.status).toBe('failed');
    deps.pickFiles.mockRejectedValueOnce(new Error('cancelled'));
    await session.attach();
    expect(session.status).toBe('failed');
  });

  it('removes an attachment', async () => {
    const { session } = setup();
    await session.attachPicked([file]);
    session.removeAttachment('blob-a.png');
    expect(session.fields.attachments).toEqual([]);
  });
});

describe('undoing, discarding and closing', () => {
  it('has nothing to undo before a send', async () => {
    const { session, composer } = setup();
    await expect(session.undoSend()).resolves.toBe(false);
    expect(composer.undo).not.toHaveBeenCalled();
    expect(session.canUndo).toBe(true);
  });

  it('keeps the send when it can no longer be cancelled, and reports a failure', async () => {
    const { session, composer } = setup();
    await session.send();
    composer.undo.mockResolvedValueOnce(false);
    await expect(session.undoSend()).resolves.toBe(false);
    expect(session.undo).not.toBeNull();
    composer.undo.mockRejectedValueOnce(new Error('boom'));
    await expect(session.undoSend()).resolves.toBe(false);
    expect(session.status).toBe('failed');
    composer.undo.mockResolvedValueOnce(true);
    await expect(session.undoSend()).resolves.toBe(true);
    expect(session.status).toBe('saved');
  });

  it('discards the draft and the copy in the outbox, and reports a failure', async () => {
    const { session, composer, queue } = setup();
    await session.discard();
    expect(composer.discard).toHaveBeenCalled();
    expect(queue.drop).toHaveBeenCalled();
    composer.discard.mockRejectedValueOnce(new Error('boom'));
    await session.discard();
    expect(session.status).toBe('failed');
    queue.drop.mockRejectedValueOnce(new Error('disk'));
    await session.discard();
  });

  it('forgets the files of the device and the listeners when closed', () => {
    const { session, local } = setup({ local: true });
    const id = local.add(Uint8Array.from([1]));
    const listener = vi.fn();
    session.subscribe(listener);
    session.dispose();
    expect(local.get(id)).toBeUndefined();
    session.update({ subject: 'x' });
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('autosave with the real clock', () => {
  it('saves after the pause and cancels the pause on each edit', async () => {
    vi.useFakeTimers();
    try {
      const composer = {
        saveDraft: vi.fn(() => Promise.resolve('d1')),
        saveRawDraft: vi.fn(),
        send: vi.fn(),
        sendRaw: vi.fn(),
        undo: vi.fn(),
        discard: vi.fn(),
        canUndo: true,
      };
      const session = new ComposeSession(
        {
          composer,
          identities: [identity],
          upload: vi.fn(),
          pickFiles: vi.fn(),
          readFile: vi.fn(),
          maxUploadBytes: 1,
        },
        { ...emptyFields('id1'), to: 'anna@x.pl' },
      );
      session.update({ subject: 'a' });
      await vi.advanceTimersByTimeAsync(2000);
      session.update({ subject: 'ab' });
      await vi.advanceTimersByTimeAsync(2000);
      expect(composer.saveDraft).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1000);
      expect(composer.saveDraft).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
