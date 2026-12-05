// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/folders.test.ts
// Responsibility:   Implements folders.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Mailbox } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { folderEntries, folderLabelKey, mailboxWithRole, moveTargets } from './folders.js';

const rights = {} as Mailbox['myRights'];
const box = (
  id: string,
  name: string,
  role: Mailbox['role'],
  parentId: string | null = null,
  sortOrder = 0,
): Mailbox => ({
  id,
  name,
  role,
  parentId,
  sortOrder,
  totalEmails: 10,
  unreadEmails: 2,
  totalThreads: 5,
  unreadThreads: 1,
  myRights: rights,
  isSubscribed: true,
});

const mailboxes = [
  box('t', 'Trash', 'trash'),
  box('p2', 'Zeta', null, null, 2),
  box('i', 'Inbox', 'inbox'),
  box('p1', 'Alfa', null, null, 1),
  box('c', 'Dzieci', null, 'p1'),
  box('s', 'Sent', 'sent'),
];

describe('folderEntries', () => {
  it('puts system folders first, then own folders with children below their parent', () => {
    expect(folderEntries(mailboxes).map((entry) => [entry.id, entry.depth])).toEqual([
      ['i', 0],
      ['s', 0],
      ['t', 0],
      ['p1', 0],
      ['c', 1],
      ['p2', 0],
    ]);
  });

  it('marks folders with a role as system folders and carries the counters', () => {
    const [inbox, , , own] = folderEntries(mailboxes);
    expect(inbox).toMatchObject({ system: true, unread: 2, total: 10 });
    expect(own?.system).toBe(false);
  });
});

describe('helpers', () => {
  it('names folders by role', () => {
    expect(folderLabelKey('trash')).toBe('folders.trash');
    expect(folderLabelKey(null)).toBeNull();
  });

  it('finds a folder by role', () => {
    expect(mailboxWithRole(mailboxes, 'sent')?.id).toBe('s');
    expect(mailboxWithRole(mailboxes, 'junk')).toBeUndefined();
  });

  it('hides the folders that keep the data of the apps, with what is inside them', () => {
    const entries = folderEntries([
      ...mailboxes,
      box('n', 'Notes', null),
      box('n1', 'Pomysły', null, 'n'),
      box('st', 'Nexus Mail settings', null),
      box('sn', 'Snoozed', null),
    ]);
    expect(entries.map((entry) => entry.id)).not.toContain('n');
    expect(entries.map((entry) => entry.id)).not.toContain('n1');
    expect(entries.map((entry) => entry.id)).not.toContain('st');
    expect(entries.map((entry) => entry.id)).toContain('sn');
  });

  it('offers every folder but drafts and the current one as a move target', () => {
    const entries = folderEntries([...mailboxes, box('d', 'Drafts', 'drafts')]);
    expect(moveTargets(entries, ['i']).map((entry) => entry.id)).toEqual(['s', 't', 'p1', 'c', 'p2']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
