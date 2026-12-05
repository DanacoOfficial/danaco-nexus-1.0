// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/composer-raw.test.ts
// Responsibility:   Implements composer-raw.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { Composer } from './composer';

const folders = { drafts: 'd', sent: 's' };
const bytes = new Uint8Array([1, 2, 3]);
const envelope = { identityId: 'i1', from: 'jan@example.com', recipients: ['anna@example.com', 'ola@example.com'] };

function api(withImport = true) {
  return {
    saveDraft: vi.fn((..._args: unknown[]) => Promise.resolve('d1')),
    importDraft: vi.fn((..._args: unknown[]) => Promise.resolve('raw-1')),
    submit: vi.fn((..._args: unknown[]) => Promise.resolve('sub-1')),
    cancelSubmission: vi.fn(),
    updateEmails: vi.fn(),
    destroyEmails: vi.fn((..._args: unknown[]) => Promise.resolve()),
    ...(withImport ? {} : { importDraft: undefined }),
  };
}

const NOW = new Date('2026-12-01T08:00:00Z');

describe('messages built as bytes', () => {
  it('stores them as the draft, replacing the earlier one, and notes the id', async () => {
    const server = api();
    const composer = new Composer(server as never, folders, {}, () => NOW);
    const noted = vi.fn(() => Promise.resolve());
    composer.onSaved = noted;
    await expect(composer.saveRawDraft(bytes)).resolves.toBe('raw-1');
    expect(server.importDraft).toHaveBeenLastCalledWith(bytes, 'd', undefined);
    await composer.saveRawDraft(bytes);
    expect(server.importDraft).toHaveBeenLastCalledWith(bytes, 'd', 'raw-1');
    expect(noted).toHaveBeenCalledWith('raw-1');
    expect(composer.savedDraft).toBe('raw-1');
  });

  it('cannot be stored through a connection that has no import', async () => {
    const composer = new Composer(api(false) as never, folders);
    await expect(composer.saveRawDraft(bytes)).rejects.toThrow('cannot store a message built as bytes');
  });

  it('are held for the undo window, with the envelope', async () => {
    const server = api();
    const composer = new Composer(server as never, folders, { undoSeconds: 20 }, () => NOW);
    const result = await composer.sendRaw(bytes, envelope);
    expect(result).toEqual({ submissionId: 'sub-1', releaseAt: new Date(NOW.getTime() + 20_000) });
    expect(server.submit).toHaveBeenCalledWith({
      emailId: 'raw-1',
      identityId: 'i1',
      draftsMailboxId: 'd',
      sentMailboxId: 's',
      sendAt: { holdForSeconds: 20, from: 'jan@example.com', recipients: envelope.recipients },
    });
    expect(composer.savedDraft).toBeNull();
  });

  it('are released at the chosen time', async () => {
    const server = api();
    const composer = new Composer(server as never, folders, { undoSeconds: 20 }, () => NOW);
    const at = new Date('2026-12-05T10:00:00Z');
    const result = await composer.sendRaw(bytes, { ...envelope, sendAt: at });
    expect(result.releaseAt).toBe(at);
    expect(server.submit).toHaveBeenCalledWith(expect.objectContaining({ sendAt: { at, from: 'jan@example.com', recipients: envelope.recipients } }));
  });

  it('go at once when the undo window is off', async () => {
    const server = api();
    const composer = new Composer(server as never, folders, { undoSeconds: 0 }, () => NOW);
    const result = await composer.sendRaw(bytes, envelope);
    expect(result.releaseAt).toEqual(NOW);
    expect(server.submit).toHaveBeenCalledWith(
      expect.objectContaining({ envelope: { from: 'jan@example.com', recipients: envelope.recipients } }),
    );
    expect(composer.canUndo).toBe(false);
  });

  it('leave no draft behind once they are sent, so discarding destroys nothing', async () => {
    const server = api();
    const composer = new Composer(server as never, folders, { undoSeconds: 20 }, () => NOW);
    await composer.sendRaw(bytes, envelope);
    expect(server.destroyEmails).not.toHaveBeenCalled();
    await composer.discard();
    expect(server.destroyEmails).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
