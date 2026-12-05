// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/mail-controller-features.test.ts
// Responsibility:   Implements mail-controller-features.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { snoozeKeyword } from '@nexus-mail/domain';
import { MailboxError, type MailApi } from '@nexus-mail/jmap-client';
import { MemoryStore, SyncEngine } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { MailController } from './mail-controller';
import { email, FakeMailAccount, mailbox } from './test-support/fake-mail';

const categories = [{ id: 'pilne', name: 'Pilne', color: 'red' }];

function setup(options: { store?: MemoryStore; account?: FakeMailAccount; conversations?: boolean } = {}) {
  const account = options.account ?? new FakeMailAccount();
  const store = options.store ?? new MemoryStore();
  const clock = { now: new Date('2026-09-30T12:00:00Z') };
  const controller = new MailController(
    account as unknown as MailApi,
    new SyncEngine(account, store),
    () => clock.now,
    () => ({ categories, conversations: options.conversations ?? true }),
  );
  return { account, store, controller, clock };
}

describe('opening a folder from the local copy', () => {
  it('shows the saved list at once and keeps it while the server cannot be reached', async () => {
    const first = setup();
    first.account.add(email('a', 'inbox'), email('b', 'inbox'));
    await first.controller.start();
    expect(first.controller.snapshot().fromReplica).toBe(false);

    const offline = setup({ store: first.store, account: first.account });
    offline.account.offline = true;
    await offline.controller.start();
    const state = offline.controller.snapshot();
    expect(state.online).toBe(false);
    expect(state.fromReplica).toBe(true);
    expect(state.ids.sort()).toEqual(['a', 'b']);
    expect(state.mailboxes.map((entry) => entry.id)).toContain('inbox');
    await offline.controller.openMailbox('archive');
    expect(offline.controller.snapshot().ids).toEqual([]);
  });

  it('cannot start offline before anything was ever loaded', async () => {
    const fresh = setup();
    fresh.account.offline = true;
    await fresh.controller.start();
    expect(fresh.controller.snapshot().online).toBe(false);
    expect(fresh.controller.snapshot().mailboxes).toEqual([]);
  });

  it('searches the local copy for plain words when the server cannot be reached', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox', { subject: 'Faktura' }), email('b', 'inbox', { subject: 'Urlop' }));
    await controller.start();
    account.offline = true;
    await controller.search('faktura from:anna');
    expect(controller.snapshot().ids).toEqual(['a']);
    expect(controller.snapshot().online).toBe(false);
  });

  it('goes back online: sends queued changes and loads the list again', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    account.offline = true;
    await controller.setKeyword(['a'], '$flagged', true);
    expect(controller.snapshot().online).toBe(false);
    account.offline = false;
    await controller.setOnline(true);
    expect(controller.snapshot().online).toBe(true);
    expect(account.messages.get('a')?.keywords['$flagged']).toBe(true);
    await controller.setOnline(false);
    expect(controller.snapshot().online).toBe(false);
    account.failWith = new Error('refresh failed');
    await controller.setOnline(true);
    expect(controller.snapshot().error).toBe('failed');
  });
});

describe('pinned messages, categories and follow-up', () => {
  it('lists pinned messages first and pages after them', async () => {
    const { account, controller } = setup();
    account.add(
      ...Array.from({ length: 120 }, (_, index) => email(`n${String(index)}`, 'inbox')),
      email('p1', 'inbox', { keywords: { $pinned: true } }),
      email('p2', 'inbox', { keywords: { $pinned: true } }),
    );
    await controller.start();
    let state = controller.snapshot();
    expect(state.ids.slice(0, 2).sort()).toEqual(['p1', 'p2']);
    expect(state.pinned).toBe(2);
    expect(state.ids).toHaveLength(102);
    expect(state.total).toBe(122);
    await controller.loadMore();
    state = controller.snapshot();
    expect(state.ids).toHaveLength(122);
    expect(new Set(state.ids).size).toBe(122);
  });

  it('pins and unpins the selection', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'), email('b', 'inbox'));
    await controller.start();
    await controller.togglePin(['a']);
    expect(account.messages.get('a')?.keywords['$pinned']).toBe(true);
    expect(controller.snapshot().ids[0]).toBe('a');
    expect(controller.snapshot().pinned).toBe(1);
    await controller.togglePin(['a']);
    expect(account.messages.get('a')?.keywords['$pinned']).toBeUndefined();
    expect(controller.snapshot().pinned).toBe(0);
  });

  it('adds a category to messages, and takes it off when they all have it', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'), email('b', 'inbox', { keywords: { '$label-pilne': true } }));
    await controller.start();
    await controller.toggleCategory('pilne', ['a', 'b']);
    expect(account.messages.get('a')?.keywords['$label-pilne']).toBe(true);
    await controller.toggleCategory('pilne', ['a', 'b']);
    expect(account.messages.get('a')?.keywords['$label-pilne']).toBeUndefined();
    expect(account.messages.get('b')?.keywords['$label-pilne']).toBeUndefined();
  });

  it('searches by category name', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox', { keywords: { '$label-pilne': true } }), email('b', 'inbox'));
    await controller.start();
    await controller.search('label:Pilne');
    expect(account.pageRequests.at(-1)?.filter).toEqual({ hasKeyword: '$label-pilne' });
  });

  it('flags for a date, moves the date, and clears flag and date together', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    await controller.setFollowUp('2026-10-20', ['a']);
    expect(account.messages.get('a')?.keywords).toMatchObject({ $flagged: true, '$due-2026-10-20': true });
    await controller.setFollowUp('2026-10-25', ['a']);
    expect(account.messages.get('a')?.keywords['$due-2026-10-20']).toBeUndefined();
    expect(account.messages.get('a')?.keywords['$due-2026-10-25']).toBe(true);
    await controller.setFollowUp(null, ['a']);
    expect(account.messages.get('a')?.keywords['$flagged']).toBeUndefined();
    expect(account.messages.get('a')?.keywords['$due-2026-10-25']).toBeUndefined();
    await controller.setFollowUp('2026-11-01', ['a']);
    await controller.toggleFlag(['a']);
    expect(account.messages.get('a')?.keywords['$due-2026-11-01']).toBeUndefined();
  });

  it('marks phishing and moves the message to Junk when the account has it', async () => {
    const { account, controller } = setup();
    account.mailboxList = [...account.mailboxList, mailbox('junk', 'junk', 'Spam')];
    account.add(email('a', 'inbox'));
    await controller.start();
    await controller.reportPhishing(['a']);
    expect(account.messages.get('a')?.keywords['$phishing']).toBe(true);
    expect(account.messages.get('a')?.mailboxIds).toEqual({ junk: true });
  });
});

describe('snoozing', () => {
  it('moves a message to the Snoozed folder, created on first use, and brings it back unread when its time has come', async () => {
    const { account, controller, clock } = setup();
    account.add(email('a', 'inbox', { keywords: { $seen: true } }));
    await controller.start();
    const until = new Date('2026-09-30T13:00:00Z');
    await controller.snooze(until, ['a']);
    const snoozed = account.mailboxList.find((entry) => entry.name === 'Snoozed');
    expect(snoozed).toBeDefined();
    expect(account.messages.get('a')?.mailboxIds).toEqual({ [snoozed!.id]: true });
    expect(account.messages.get('a')?.keywords).toMatchObject({
      $snoozed: true,
      [snoozeKeyword(until)]: true,
    });

    await controller.wakeSnoozed();
    expect(account.messages.get('a')?.mailboxIds).toEqual({ [snoozed!.id]: true });
    clock.now = new Date('2026-09-30T13:01:00Z');
    await controller.wakeSnoozed();
    const woken = account.messages.get('a');
    expect(woken?.mailboxIds).toEqual({ inbox: true });
    expect(woken?.keywords['$seen']).toBeUndefined();
    expect(woken?.keywords['$snoozed']).toBeUndefined();
    expect(Object.keys(woken?.keywords ?? {}).some((keyword) => keyword.startsWith('$snooze-'))).toBe(false);
  });

  it('brings back messages on request, whatever their time, and ignores a missing folder', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'), email('b', 'inbox'));
    await controller.start();
    await controller.wakeSnoozed(true);
    await controller.snooze(new Date('2027-01-01T08:00:00Z'), ['a', 'b']);
    await controller.snooze(new Date('2027-01-02T08:00:00Z'), ['a']);
    await controller.wakeSnoozed(false, ['a']);
    expect(account.messages.get('a')?.mailboxIds).toEqual({ inbox: true });
    expect(account.messages.get('b')?.mailboxIds).not.toEqual({ inbox: true });
    await controller.wakeSnoozed(true);
    expect(account.messages.get('b')?.mailboxIds).toEqual({ inbox: true });
  });

  it('reports a snooze folder that cannot be created', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    account.refuseFolders = new MailboxError('forbidden', null);
    await expect(controller.snooze(new Date(), ['a'])).rejects.toThrow('forbidden');
  });
});

describe('selecting and stepping through the list', () => {
  it('selects the loaded rows, or the whole folder beyond them', async () => {
    const { account, controller } = setup();
    account.add(...Array.from({ length: 150 }, (_, index) => email(`e${String(index)}`, 'inbox')));
    await controller.start();
    controller.selectAll();
    expect(controller.snapshot().selected.size).toBe(100);
    controller.clearSelection();
    expect(controller.snapshot().selected.size).toBe(0);
    expect(await controller.selectAllInFolder()).toBe(150);
    expect(controller.snapshot().selected.size).toBe(150);
    expect(Object.keys(controller.snapshot().emails)).toHaveLength(150);
    await controller.moveToRole('archive');
    expect([...account.messages.values()].every((message) => message.mailboxIds['archive'])).toBe(true);
  });

  it('selects only the rows of a search', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox', { subject: 'Faktura' }), email('b', 'inbox'));
    await controller.start();
    await controller.search('faktura');
    expect(await controller.selectAllInFolder()).toBe(1);
    expect([...controller.snapshot().selected]).toEqual(['a']);
  });

  it('moves the active row up and down, opening it, and stops at the ends', async () => {
    const { account, controller } = setup();
    account.add(
      email('a', 'inbox', { receivedAt: '2026-09-30T10:00:00Z' }),
      email('b', 'inbox', { receivedAt: '2026-09-30T09:00:00Z' }),
    );
    await controller.start();
    await controller.step(1);
    expect(controller.snapshot().active).toBe('a');
    expect(controller.snapshot().selected).toEqual(new Set(['a']));
    await controller.step(1);
    expect(controller.snapshot().active).toBe('b');
    await controller.step(1);
    expect(controller.snapshot().active).toBe('b');
    await controller.step(-1);
    await controller.step(-1);
    expect(controller.snapshot().active).toBe('a');
    const empty = setup();
    await empty.controller.start();
    await empty.controller.step(1);
    expect(empty.controller.snapshot().active).toBeNull();
    const backwards = setup();
    backwards.account.add(email('x', 'inbox'));
    await backwards.controller.start();
    await backwards.controller.step(-1);
    expect(backwards.controller.snapshot().active).toBe('x');
  });
});

describe('folders', () => {
  it('creates, renames, moves, hides and deletes folders, and refreshes the list of folders', async () => {
    const { account, controller } = setup();
    await controller.start();
    const id = await controller.createFolder(' Projekty ', null);
    expect(controller.snapshot().mailboxes.find((entry) => entry.id === id)?.name).toBe('Projekty');
    await controller.renameFolder(id, ' Klienci ');
    await controller.moveFolder(id, 'archive');
    await controller.setSubscribed(id, false);
    expect(controller.snapshot().mailboxes.find((entry) => entry.id === id)).toMatchObject({
      name: 'Klienci',
      parentId: 'archive',
      isSubscribed: false,
    });
    expect(account.folderCalls.map((call) => call[0])).toEqual(['create', 'rename', 'move', 'subscribe']);
    await controller.openMailbox(id);
    await controller.deleteFolder(id, true);
    expect(controller.snapshot().mailboxes.some((entry) => entry.id === id)).toBe(false);
    expect(controller.snapshot().mailboxId).toBe('inbox');
    await controller.deleteFolder('archive', false);
    expect(controller.snapshot().mailboxId).toBe('inbox');
  });

  it('passes on what the server refused', async () => {
    const { account, controller } = setup();
    await controller.start();
    account.refuseFolders = new MailboxError('mailboxHasEmail', null);
    await expect(controller.deleteFolder('archive', false)).rejects.toBeInstanceOf(MailboxError);
  });
});

describe('conversation setting and outbox count', () => {
  it('lists every message when conversations are switched off', async () => {
    const { account, controller } = setup({ conversations: false });
    account.add(email('a', 'inbox', { threadId: 't' }), email('b', 'inbox', { threadId: 't' }));
    await controller.start();
    expect(account.pageRequests.at(-1)?.collapseThreads).toBe(false);
    await controller.moveToRole('archive', ['a']);
    expect(account.messages.get('b')?.mailboxIds).toEqual({ inbox: true });
  });

  it('keeps the number of queued messages in the state', async () => {
    const { controller } = setup();
    controller.setOutbox(3);
    expect(controller.snapshot().outbox).toBe(3);
    await controller.refresh();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
