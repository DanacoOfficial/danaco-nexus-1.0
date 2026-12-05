// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/actions.test.ts
// Responsibility:   Implements actions.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, Mailbox } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import {
  apply,
  applyLocally,
  archive,
  bulkChange,
  bulkNotice,
  markSpam,
  moveTo,
  remove,
  setFlagged,
  setSeen,
} from './actions.js';

const box = (id: string, role: Mailbox['role']) => ({ id, role }) as Mailbox;
const mailboxes = [box('i', 'inbox'), box('a', 'archive'), box('t', 'trash'), box('j', 'junk')];
const inInbox = { id: 'e1', mailboxIds: { i: true as const } };
const inTrash = { id: 'e2', mailboxIds: { t: true as const } };

describe('message changes', () => {
  it('sets and clears keywords by pointer', () => {
    expect(setSeen(['a'], true).update).toEqual({ a: { 'keywords/$seen': true } });
    expect(setSeen(['a'], false).update).toEqual({ a: { 'keywords/$seen': null } });
    expect(setFlagged(['a', 'b'], true).update).toEqual({
      a: { 'keywords/$flagged': true },
      b: { 'keywords/$flagged': true },
    });
    expect(setFlagged(['a'], false).update).toEqual({ a: { 'keywords/$flagged': null } });
  });

  it('moves to one folder', () => {
    expect(moveTo([inInbox], 'x').update).toEqual({ e1: { mailboxIds: { x: true } } });
  });

  it('archives only when the account has an archive folder', () => {
    expect(archive([inInbox], mailboxes)?.update).toEqual({ e1: { mailboxIds: { a: true } } });
    expect(archive([inInbox], [box('i', 'inbox')])).toBeNull();
  });

  it('moves to the trash and destroys what is in the trash already', () => {
    expect(remove([inInbox, inTrash], mailboxes)).toEqual({
      update: { e1: { mailboxIds: { t: true } } },
      destroy: ['e2'],
    });
    expect(remove([inInbox], [box('i', 'inbox')])).toEqual({ update: {}, destroy: ['e1'] });
  });

  it('marks spam as junk', () => {
    expect(markSpam([inInbox], mailboxes)?.update).toEqual({
      e1: { mailboxIds: { j: true }, 'keywords/$junk': true, 'keywords/$notjunk': null },
    });
    expect(markSpam([inInbox], [box('i', 'inbox')])).toBeNull();
  });

  it('sends updates and destroys only when there are any', async () => {
    const api = {
      updateEmails: vi.fn(() => Promise.resolve({})),
      destroyEmails: vi.fn(() => Promise.resolve({})),
    };
    await apply(api as never, { update: {}, destroy: [] });
    expect(api.updateEmails).not.toHaveBeenCalled();
    expect(api.destroyEmails).not.toHaveBeenCalled();
    await apply(api as never, { update: { a: { x: 1 } }, destroy: ['b'] });
    expect(api.updateEmails).toHaveBeenCalledWith({ a: { x: 1 } });
    expect(api.destroyEmails).toHaveBeenCalledWith(['b']);
  });

  it('applies a patch to a loaded message', () => {
    const email = { id: 'e', keywords: { $seen: true }, mailboxIds: { i: true } } as unknown as Email;
    expect(
      applyLocally(email, {
        'keywords/$seen': null,
        'keywords/$flagged': true,
        mailboxIds: { t: true },
        other: 1,
      }),
    ).toEqual({
      id: 'e',
      keywords: { $flagged: true },
      mailboxIds: { t: true },
    });
    expect(email.keywords).toEqual({ $seen: true });
  });
});

describe('bulkChange', () => {
  const targets = [inInbox];

  it('maps each toolbar action to its change', () => {
    expect(bulkChange('read', targets, mailboxes)?.update).toEqual(setSeen(['e1'], true).update);
    expect(bulkChange('unread', targets, mailboxes)?.update).toEqual(setSeen(['e1'], false).update);
    expect(bulkChange('star', targets, mailboxes)?.update).toEqual(setFlagged(['e1'], true).update);
    expect(bulkChange('unstar', targets, mailboxes)?.update).toEqual(setFlagged(['e1'], false).update);
    expect(bulkChange('archive', targets, mailboxes)?.update).toEqual({ e1: { mailboxIds: { a: true } } });
    expect(bulkChange('delete', targets, mailboxes)?.update).toEqual({ e1: { mailboxIds: { t: true } } });
    expect(bulkChange('spam', targets, mailboxes)?.update['e1']).toMatchObject({ mailboxIds: { j: true } });
  });

  it('has nothing to do when the folder is missing', () => {
    expect(bulkChange('archive', targets, [box('i', 'inbox')])).toBeNull();
    expect(bulkChange('spam', targets, [box('i', 'inbox')])).toBeNull();
  });

  it('says what happened only for actions that move messages away', () => {
    expect(bulkNotice('archive')).toBe('mail.archived');
    expect(bulkNotice('delete')).toBe('mail.deleted');
    expect(bulkNotice('spam')).toBe('mail.markedSpam');
    expect(bulkNotice('read')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
