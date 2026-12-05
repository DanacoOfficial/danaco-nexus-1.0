// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/compose-session.test.ts
// Responsibility:   Implements compose-session.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { emptyFields } from './composer.js';
import { AUTOSAVE_DELAY_MS, ComposeSession, mimeFromName } from './compose-session.js';

const identity = { id: 'id1', name: 'Jan', email: 'jan@x.pl', textSignature: '' } as Identity;

function setup(overrides: { size?: number; sendFails?: boolean; canUndo?: boolean } = {}) {
  const scheduled: { work: () => void; ms: number; cancelled: boolean }[] = [];
  const composer = {
    saveDraft: vi.fn(() => Promise.resolve('d1')),
    saveRawDraft: vi.fn(() => Promise.resolve('d2')),
    sendRaw: vi.fn(() => Promise.resolve({ submissionId: 's2', releaseAt: new Date(10_000) })),
    send: vi.fn(() =>
      overrides.sendFails
        ? Promise.reject(new Error('boom'))
        : Promise.resolve({ submissionId: 's1', releaseAt: new Date(10_000) }),
    ),
    undo: vi.fn(() => Promise.resolve(true)),
    discard: vi.fn(() => Promise.resolve()),
    canUndo: overrides.canUndo ?? true,
  };
  const deps = {
    composer,
    identities: [identity],
    upload: vi.fn((_bytes: Uint8Array, name: string, type: string) =>
      Promise.resolve({ blobId: `blob-${name}`, type, name, size: 3 }),
    ),
    pickFiles: vi.fn(() =>
      Promise.resolve([{ path: '/tmp/plan.pdf', name: 'plan.pdf', size: overrides.size ?? 3 }]),
    ),
    readFile: vi.fn(() => Promise.resolve(Uint8Array.from([1, 2, 3]))),
    maxUploadBytes: 100,
    schedule: (work: () => void, ms: number) => {
      const entry = { work, ms, cancelled: false };
      scheduled.push(entry);
      return () => {
        entry.cancelled = true;
      };
    },
  };
  const session = new ComposeSession(deps, emptyFields('id1'));
  return { session, deps, composer, scheduled };
}

describe('ComposeSession', () => {
  it('lets the editor render its HTML into the fields before the draft is stored', async () => {
    const prepare = vi.fn(() => Promise.resolve({ html: '<p>Cześć</p>', text: 'Cześć' }));
    const { session, composer, deps } = setup();
    const withEditor = new ComposeSession({ ...deps, prepare }, { ...emptyFields('id1'), to: 'a@x.pl' });
    withEditor.update({ subject: 'T' });
    await withEditor.saveNow();
    expect(prepare).toHaveBeenCalled();
    expect(composer.saveDraft).toHaveBeenCalledWith(
      expect.objectContaining({ htmlBody: '<p>Cześć</p>', textBody: 'Cześć' }),
    );
    expect(session.status).toBe('editing');
  });

  it('autosaves after a pause and restarts the pause on each edit', async () => {
    const { session, composer, scheduled } = setup();
    session.update({ subject: 'T' });
    session.update({ subject: 'Te' });
    expect(scheduled.map((entry) => entry.cancelled)).toEqual([true, false]);
    expect(scheduled[1]?.ms).toBe(AUTOSAVE_DELAY_MS);
    scheduled[1]?.work();
    await vi.waitFor(() => {
      expect(session.status).toBe('saved');
    });
    expect(composer.saveDraft).toHaveBeenCalledWith(expect.objectContaining({ subject: 'Te', to: [] }));
  });

  it('does not save a blank form', async () => {
    const { session, composer, scheduled } = setup();
    session.update({ text: '  ' });
    expect(scheduled).toHaveLength(0);
    await session.saveNow();
    expect(composer.saveDraft).not.toHaveBeenCalled();
    expect(session.status).toBe('editing');
  });

  it('reports a failed save', async () => {
    const { session, composer } = setup();
    composer.saveDraft.mockRejectedValueOnce(new Error('boom'));
    session.update({ subject: 'x' });
    await session.saveNow();
    expect(session.status).toBe('failed');
    expect(session.error?.key).toBe('errors.generic');
  });

  it('sends a valid message and offers undo', async () => {
    const { session, composer } = setup();
    session.update({ to: 'anna@x.pl', subject: 'Cześć' });
    expect(await session.send()).toBe(true);
    expect(session.status).toBe('sent');
    expect(session.undo?.submissionId).toBe('s1');
    expect(composer.send).toHaveBeenCalledWith(
      expect.objectContaining({ subject: 'Cześć' }),
      'id1',
      undefined,
    );
    expect(await session.undoSend()).toBe(true);
    expect(session.undo).toBeNull();
    expect(session.status).toBe('saved');
    expect(await session.undoSend()).toBe(false);
  });

  it('says what is wrong instead of sending', async () => {
    const { session, composer } = setup();
    expect(await session.send()).toBe(false);
    expect(session.error?.key).toBe('errors.noRecipient');
    session.update({ to: 'zly-adres' });
    expect(await session.send()).toBe(false);
    expect(session.error).toMatchObject({ key: 'errors.invalidRecipients', params: { list: 'zly-adres' } });
    expect(composer.send).not.toHaveBeenCalled();
  });

  it('reports a send that the server refused, and an undo that failed', async () => {
    const failing = setup({ sendFails: true });
    failing.session.update({ to: 'anna@x.pl' });
    expect(await failing.session.send()).toBe(false);
    expect(failing.session.status).toBe('failed');
    const { session, composer } = setup();
    session.update({ to: 'anna@x.pl' });
    await session.send();
    composer.undo.mockRejectedValueOnce(new Error('x'));
    expect(await session.undoSend()).toBe(false);
    expect(session.status).toBe('failed');
    composer.undo.mockResolvedValueOnce(false);
    expect(await session.undoSend()).toBe(false);
  });

  it('attaches picked files as uploaded blobs', async () => {
    const { session, deps } = setup();
    await session.attach();
    expect(deps.readFile).toHaveBeenCalledWith('/tmp/plan.pdf');
    expect(deps.upload).toHaveBeenCalledWith(Uint8Array.from([1, 2, 3]), 'plan.pdf', 'application/pdf');
    expect(session.fields.attachments).toEqual([
      { blobId: 'blob-plan.pdf', type: 'application/pdf', name: 'plan.pdf', size: 3 },
    ]);
    session.removeAttachment('blob-plan.pdf');
    expect(session.fields.attachments).toEqual([]);
  });

  it('refuses files above the upload limit and reports unreadable ones', async () => {
    const big = setup({ size: 1000 });
    await big.session.attach();
    expect(big.deps.readFile).not.toHaveBeenCalled();
    expect(big.session.error?.key).toBe('errors.tooLarge');
    const broken = setup();
    broken.deps.readFile.mockRejectedValueOnce(new Error('denied'));
    await broken.session.attach();
    expect(broken.session.status).toBe('failed');
  });

  it('discards the saved draft and stops its autosave', async () => {
    const { session, composer, scheduled } = setup();
    session.update({ subject: 'x' });
    await session.discard();
    expect(scheduled[0]?.cancelled).toBe(true);
    expect(composer.discard).toHaveBeenCalled();
    composer.discard.mockRejectedValueOnce(new Error('x'));
    await session.discard();
    expect(session.status).toBe('failed');
  });

  it('notifies listeners until it is disposed', () => {
    const { session } = setup();
    const listener = vi.fn();
    session.subscribe(listener)();
    session.subscribe(listener);
    session.update({ subject: 'x' });
    expect(listener).toHaveBeenCalledTimes(1);
    session.dispose();
    session.update({ subject: 'y' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('ComposeSession without a connection', () => {
  const offline = () => new JmapNetworkError(new Error('offline'));

  function withQueue() {
    const made = setup();
    const queue = { keep: vi.fn(() => Promise.resolve()), drop: vi.fn(() => Promise.resolve()) };
    const session = new ComposeSession({ ...made.deps, queue }, { ...emptyFields('id1'), to: 'ola@x.pl', subject: 'T' });
    return { ...made, session, queue };
  }

  it('keeps a message that could not be sent in the outbox and reports it as queued', async () => {
    const { session, composer, queue } = withQueue();
    composer.send.mockRejectedValueOnce(offline());
    expect(await session.send()).toBe(true);
    expect(session.status).toBe('queued');
    expect(queue.keep).toHaveBeenCalledWith(expect.objectContaining({ kind: 'send' }));
  });

  it('keeps a scheduled message with the moment it is to be released', async () => {
    const { session, composer, queue } = withQueue();
    composer.send.mockRejectedValueOnce(offline());
    await session.send(new Date(Date.UTC(2026, 9, 12, 8)));
    expect(queue.keep).toHaveBeenCalledWith(expect.objectContaining({ sendAt: '2026-10-12T08:00:00.000Z' }));
  });

  it('keeps the draft instead of failing when the autosave has no connection', async () => {
    const { session, composer, queue } = withQueue();
    composer.saveDraft.mockRejectedValueOnce(offline());
    await session.saveNow();
    expect(session.status).toBe('queued');
    expect(queue.keep).toHaveBeenCalledWith(expect.objectContaining({ kind: 'draft' }));
  });

  it('forgets what was kept when the message goes out or is discarded', async () => {
    const { session, queue } = withQueue();
    await session.send();
    expect(queue.drop).toHaveBeenCalledTimes(1);
    await session.discard();
    expect(queue.drop).toHaveBeenCalledTimes(2);
  });

  it('shows the error when the outbox itself refuses', async () => {
    const { session, composer, queue } = withQueue();
    composer.send.mockRejectedValueOnce(offline());
    queue.keep.mockRejectedValueOnce(new Error('disk full'));
    expect(await session.send()).toBe(false);
    expect(session.status).toBe('failed');
  });

  it('is an error of the screen when there is no outbox', async () => {
    const { session, composer } = setup();
    composer.send.mockRejectedValueOnce(offline());
    session.update({ to: 'ola@x.pl' });
    expect(await session.send()).toBe(false);
    expect(session.status).toBe('failed');
  });
});

describe('mimeFromName', () => {
  it('knows common extensions in any case and falls back to binary data', () => {
    expect(mimeFromName('Zdjecie.JPG')).toBe('image/jpeg');
    expect(mimeFromName('a.b.docx')).toContain('wordprocessingml');
    expect(mimeFromName('dziwny.xyz')).toBe('application/octet-stream');
    expect(mimeFromName('bez-rozszerzenia')).toBe('application/octet-stream');
  });

  it('says that sending cannot be undone when the person switched the time to take a message back off', () => {
    expect(setup().session.canUndo).toBe(true);
    expect(setup({ canUndo: false }).session.canUndo).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
