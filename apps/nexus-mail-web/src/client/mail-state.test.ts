// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/mail-state.test.ts
// Responsibility:   Implements mail-state.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  mailboxByRole,
  mailboxPath,
  mailboxSubtree,
  mailboxTree,
  snoozedMailbox,
  visibleMailboxes,
} from './mail-state';
import { mailbox } from './test-support/fake-mail';

const folders = [
  mailbox('i', 'inbox', 'Odebrane'),
  mailbox('w', null, 'Praca'),
  mailbox('k', null, 'Klienci', 'w'),
  mailbox('a', null, 'Firma A', 'k'),
  mailbox('n', null, 'Notes'),
  mailbox('nn', null, 'Pod notatkami', 'n'),
  mailbox('m', null, 'Nexus Mail settings'),
  mailbox('t', null, 'Templates'),
  mailbox('s', null, 'Snoozed'),
  mailbox('h', null, 'Ukryty'),
];
folders[9] = { ...folders[9]!, isSubscribed: false };

describe('folders of the webmail', () => {
  it('leaves out the folders that hold the webmail’s own data, with everything below them', () => {
    expect(visibleMailboxes(folders).map((entry) => entry.id)).toEqual(['i', 'w', 'k', 'a', 's', 'h']);
  });

  it('makes a tree of subscribed folders, or of all of them for the folder manager', () => {
    expect(
      mailboxTree(folders).map(
        (node) => `${node.mailbox.id}:${String(node.depth)}:${String(node.hasChildren)}`,
      ),
    ).toEqual(['i:0:false', 'w:0:true', 'k:1:true', 'a:2:false', 's:0:false']);
    expect(mailboxTree(folders, true).map((node) => node.mailbox.id)).toContain('h');
  });

  it('finds a folder and everything below it', () => {
    expect([...mailboxSubtree(folders, 'w')].sort()).toEqual(['a', 'k', 'w']);
    expect([...mailboxSubtree(folders, 'a')]).toEqual(['a']);
  });

  it('writes the path of a nested folder, and stops at a loop', () => {
    expect(mailboxPath(folders, folders[3]!)).toBe('Praca / Klienci / Firma A');
    expect(mailboxPath(folders, folders[0]!)).toBe('Odebrane');
    const loop = [mailbox('x', null, 'X', 'y'), mailbox('y', null, 'Y', 'x')];
    expect(mailboxPath(loop, loop[0]!)).toBe('Y / X');
    expect(
      mailboxPath([mailbox('o', null, 'Osierocony', 'gone')], mailbox('o', null, 'Osierocony', 'gone')),
    ).toBe('Osierocony');
  });

  it('finds folders by role and the folder of snoozed messages', () => {
    expect(mailboxByRole(folders, 'inbox')?.id).toBe('i');
    expect(mailboxByRole(folders, 'trash')).toBeUndefined();
    expect(snoozedMailbox(folders)?.id).toBe('s');
    expect(snoozedMailbox([mailbox('c', null, 'Snoozed', 'w')])).toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
