// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-tools.test.ts
// Responsibility:   Implements message-tools.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, Mailbox } from '@nexus-mail/jmap-client';
import { snoozeKeyword } from '@nexus-mail/domain';
import { describe, expect, it, vi } from 'vitest';
import {
  ensureSnoozedFolder,
  followUpChange,
  keywordChange,
  SNOOZED_FOLDER,
  snoozeChange,
  toggleCategory,
  togglePinned,
  wakeChange,
  wakeDue,
} from './message-tools.js';

const mail = (id: string, keywords: Record<string, true> = {}, mailboxIds: Record<string, true> = { inbox: true }) =>
  ({ id, keywords, mailboxIds }) as unknown as Email;
const folder = (id: string, name: string, role: Mailbox['role'] = null) =>
  ({ id, name, role, parentId: null }) as unknown as Mailbox;

describe('keywords of messages', () => {
  it('adds and removes keywords in one patch per message', () => {
    const change = keywordChange([mail('a'), mail('b')], ['$flagged'], ['$pinned']);
    expect(change.update['a']).toEqual({ 'keywords/$pinned': null, 'keywords/$flagged': true });
    expect(Object.keys(change.update)).toEqual(['a', 'b']);
  });

  it('puts a category on every message, or takes it off when all have it', () => {
    expect(toggleCategory([mail('a'), mail('b', { '$label-praca': true })], 'praca').update['a']).toEqual({
      'keywords/$label-praca': true,
    });
    const both = [mail('a', { '$label-praca': true }), mail('b', { '$label-praca': true })];
    expect(toggleCategory(both, 'praca').update['b']).toEqual({ 'keywords/$label-praca': null });
  });

  it('pins and unpins', () => {
    expect(togglePinned([mail('a')]).update['a']).toEqual({ 'keywords/$pinned': true });
    expect(togglePinned([mail('a', { $pinned: true })]).update['a']).toEqual({ 'keywords/$pinned': null });
  });

  it('flags for follow-up with a date and replaces an older date', () => {
    const change = followUpChange([mail('a', { '$due-2026-10-01': true })], '2026-10-20');
    expect(change.update['a']).toEqual({
      'keywords/$flagged': true,
      'keywords/$due-2026-10-20': true,
      'keywords/$due-2026-10-01': null,
    });
  });

  it('clears the flag and every date', () => {
    const change = followUpChange([mail('a', { $flagged: true, '$due-2026-10-01': true })], null);
    expect(change.update['a']).toEqual({ 'keywords/$flagged': null, 'keywords/$due-2026-10-01': null });
  });
});

describe('snoozing', () => {
  const until = new Date(Date.UTC(2026, 9, 12, 8, 0));

  it('moves the message to the snoozed folder with the keywords that carry the wake-up time', () => {
    const change = snoozeChange([mail('a')], { id: 'z' }, until);
    expect(change.update['a']).toEqual({
      'keywords/$snoozed': true,
      [`keywords/${snoozeKeyword(until)}`]: true,
      'mailboxIds/z': true,
      'mailboxIds/inbox': null,
    });
  });

  it('wakes only the messages that are due, unread and without the snooze keywords', () => {
    const due = mail('due', { $snoozed: true, [snoozeKeyword(until)]: true, $seen: true }, { z: true });
    const later = mail('later', { $snoozed: true, [snoozeKeyword(new Date(Date.UTC(2026, 9, 20)))]: true }, { z: true });
    const change = wakeChange([due, later], { id: 'inbox' }, new Date(Date.UTC(2026, 9, 12, 9, 0)));
    expect(Object.keys(change.update)).toEqual(['due']);
    expect(change.update['due']).toMatchObject({
      'mailboxIds/inbox': true,
      'mailboxIds/z': null,
      'keywords/$seen': null,
      'keywords/$snoozed': null,
      [`keywords/${snoozeKeyword(until)}`]: null,
    });
  });

  it('wakes all or the named messages regardless of the time', () => {
    const later = mail('later', { $snoozed: true, [snoozeKeyword(until)]: true }, { z: true });
    const now = new Date(Date.UTC(2026, 9, 1));
    expect(Object.keys(wakeChange([later], { id: 'inbox' }, now).update)).toEqual([]);
    expect(Object.keys(wakeChange([later], { id: 'inbox' }, now, { all: true }).update)).toEqual(['later']);
    expect(Object.keys(wakeChange([later], { id: 'inbox' }, now, { ids: ['later'] }).update)).toEqual(['later']);
  });

  it('creates the snoozed folder only once', async () => {
    const existing = folder('z', SNOOZED_FOLDER);
    const createMailbox = vi.fn();
    expect(await ensureSnoozedFolder({ createMailbox, mailboxes: vi.fn() }, [existing])).toBe(existing);
    expect(createMailbox).not.toHaveBeenCalled();
    const mailboxes = vi.fn().mockResolvedValue({ list: [existing] });
    expect(await ensureSnoozedFolder({ createMailbox: vi.fn().mockResolvedValue('z'), mailboxes }, [])).toBe(existing);
  });

  it('wakes what is due on the server and reports how many came back', async () => {
    const due = mail('due', { $snoozed: true, [snoozeKeyword(until)]: true }, { z: true });
    const updateEmails = vi.fn().mockResolvedValue({});
    const api = {
      page: vi.fn().mockResolvedValue({ emails: { list: [due] } }),
      updateEmails,
      destroyEmails: vi.fn(),
    };
    const boxes = [folder('inbox', 'Inbox', 'inbox'), folder('z', SNOOZED_FOLDER)];
    expect(await wakeDue(api as never, boxes, new Date(Date.UTC(2026, 9, 12, 9)))).toBe(1);
    expect(updateEmails).toHaveBeenCalledOnce();
    expect(await wakeDue(api as never, [boxes[0] as Mailbox], new Date())).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
