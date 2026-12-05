// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/mail-controller.test.ts
// Responsibility:   Implements mail-controller.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailApi } from '@nexus-mail/jmap-client';
import { MemoryStore, SyncEngine } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { MailController } from './mail-controller';
import { keywordPatch, listFilter, mailboxTree, movePatch, nextActive, sortMailboxes } from './mail-state';
import { email, FakeMailAccount, mailbox } from './test-support/fake-mail';

function setup() {
  const account = new FakeMailAccount();
  const api = account as unknown as MailApi;
  const store = new MemoryStore();
  const sync = new SyncEngine(account, store);
  const controller = new MailController(api, sync, () => new Date('2026-09-30T12:00:00Z'));
  let notifications = 0;
  controller.subscribe(() => {
    notifications += 1;
  });
  return { account, controller, store, notifications: () => notifications };
}

describe('mail state helpers', () => {
  it('orders folders with system roles first and builds the tree', () => {
    const list = [
      mailbox('p', null, 'Projekty'),
      mailbox('t', 'trash'),
      mailbox('c', null, 'Klient A', 'p'),
      mailbox('i', 'inbox'),
      mailbox('o', null, 'Osierocony', 'gone'),
    ];
    expect(sortMailboxes(list).map((entry) => entry.id)).toEqual(['i', 't', 'c', 'o', 'p']);
    expect(mailboxTree(list).map((node) => `${node.mailbox.id}:${node.depth}`)).toEqual([
      'i:0',
      't:0',
      'o:0',
      'p:0',
      'c:1',
    ]);
  });

  it('builds filters and patches', () => {
    expect(listFilter('inbox', null)).toEqual({ inMailbox: 'inbox' });
    expect(listFilter(null, null)).toBeUndefined();
    expect(listFilter('inbox', { text: 'x' })).toEqual({ text: 'x' });
    expect(movePatch({ mailboxIds: { inbox: true, label: true } }, 'archive')).toEqual({
      'mailboxIds/archive': true,
      'mailboxIds/inbox': null,
      'mailboxIds/label': null,
    });
    expect(keywordPatch('$seen', false)).toEqual({ 'keywords/$seen': null });
  });

  it('chooses the next message after removals', () => {
    const ids = ['a', 'b', 'c', 'd'];
    expect(nextActive(ids, new Set(['b']), 'b')).toBe('c');
    expect(nextActive(ids, new Set(['c', 'd']), 'd')).toBe('b');
    expect(nextActive(ids, new Set(ids), 'a')).toBeNull();
    expect(nextActive(ids, new Set(['a']), 'b')).toBe('b');
    expect(nextActive(ids, new Set(['a']), null)).toBeNull();
  });
});

describe('mail controller', () => {
  it('reports offline changes the server refused and shows its state again', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    account.refuse = 'notFound';
    await controller.toggleFlag(['a']);
    expect(controller.snapshot().rejected).toBe(1);
    controller.dismissRejected();
    expect(controller.snapshot().rejected).toBe(0);
  });

  it('moves whole conversations from a folder, but only the rows in search results or offline', async () => {
    const { account, controller } = setup();
    account.add(
      email('a', 'inbox', { threadId: 't1' }),
      email('b', 'inbox', { threadId: 't1' }),
      email('c', 'sent', { threadId: 't1' }),
      email('d', 'inbox', { threadId: 't2' }),
      email('e', 'inbox', { threadId: 't3' }),
    );
    await controller.start();
    await controller.moveToRole('archive', ['a', 'ghost']);
    expect(account.messages.get('b')?.mailboxIds).toEqual({ archive: true });
    expect(account.messages.get('c')?.mailboxIds).toEqual({ sent: true });

    await controller.search('Temat');
    await controller.moveToRole('archive', ['d']);
    expect(account.messages.get('d')?.mailboxIds).toEqual({ archive: true });

    await controller.openMailbox('inbox');
    account.offline = true;
    await controller.move('archive', ['e']);
    expect(controller.snapshot().ids).not.toContain('e');
    account.offline = false;
  });

  it('opens the inbox, pages through it and marks opened messages read', async () => {
    const { account, controller, notifications } = setup();
    account.add(...Array.from({ length: 150 }, (_, index) => email(`e${index}`, 'inbox')));
    await controller.start();
    let state = controller.snapshot();
    expect(state.mailboxId).toBe('inbox');
    expect(state.ids).toHaveLength(100);
    expect(state.total).toBe(150);
    await controller.loadMore();
    state = controller.snapshot();
    expect(state.ids).toHaveLength(150);
    await controller.loadMore();
    // The first load asks for the pinned messages and for the rest; each further page for the rest only.
    expect(account.pageRequests).toHaveLength(3);

    await controller.open('e1');
    expect(controller.snapshot().emails['e1']?.keywords['$seen']).toBe(true);
    expect(account.messages.get('e1')?.keywords['$seen']).toBe(true);
    await controller.open('e1');
    await controller.open('unknown');
    expect(notifications()).toBeGreaterThan(5);
  });

  it('flags, archives and deletes with optimistic updates', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'), email('b', 'inbox'), email('c', 'inbox'));
    await controller.start();
    controller.select(new Set(['a', 'b']));
    await controller.toggleFlag();
    expect(account.messages.get('a')?.keywords['$flagged']).toBe(true);
    await controller.toggleFlag(['a', 'b']);
    expect(account.messages.get('b')?.keywords['$flagged']).toBeUndefined();

    await controller.open('a');
    await controller.moveToRole('archive', ['a']);
    let state = controller.snapshot();
    expect(state.ids).toEqual(['b', 'c']);
    expect(state.active).toBe('b');
    expect(account.messages.get('a')?.mailboxIds).toEqual({ archive: true });

    await controller.moveToRole('trash');
    expect(account.messages.get('b')?.mailboxIds).toEqual({ trash: true });
    await controller.openMailbox('trash');
    state = controller.snapshot();
    expect(state.ids).toEqual(['b']);
    await controller.moveToRole('trash', ['b']);
    expect(account.messages.has('b')).toBe(false);

    await controller.move('inbox', []);
    await controller.setKeyword([], '$seen', true);
    await controller.moveToRole('trash', []);
  });

  it('does nothing without a matching system folder and keeps a message already in the target', async () => {
    const { account, controller } = setup();
    account.mailboxList = [mailbox('inbox', 'inbox')];
    account.add(email('a', 'inbox'));
    await controller.start();
    await controller.moveToRole('archive', ['a']);
    expect(controller.snapshot().ids).toEqual(['a']);
    await controller.move('inbox', ['a']);
    expect(controller.snapshot().ids).toEqual(['a']);
    expect(controller.mailbox('inbox')?.id).toBe('inbox');
  });

  it('searches with operators across folders', async () => {
    const { account, controller } = setup();
    account.add(
      email('a', 'inbox', { subject: 'Faktura wrzesień' }),
      email('b', 'archive', { subject: 'Urlop' }),
    );
    await controller.start();
    await controller.search('faktura');
    expect(controller.snapshot().ids).toEqual(['a']);
    await controller.search('in:archive');
    expect(account.pageRequests.at(-1)?.filter).toEqual({ inMailbox: 'archive' });
    await controller.search('in:Kosz is:unread');
    expect(account.pageRequests.at(-1)?.filter).toMatchObject({ operator: 'AND' });
    await controller.search('  ');
    expect(account.pageRequests.at(-1)?.filter).toEqual({
      operator: 'AND',
      conditions: [{ inMailbox: 'inbox' }, { notKeyword: '$pinned' }],
    });
  });

  it('keeps working offline and reports errors', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    account.offline = true;
    await controller.setKeyword(['a'], '$seen', true);
    expect(controller.snapshot().online).toBe(false);
    expect(controller.snapshot().emails['a']?.keywords['$seen']).toBe(true);
    await controller.search('x');
    expect(controller.snapshot().online).toBe(false);
    account.offline = false;
    account.failWith = new Error('serverFail');
    await controller.search('y');
    expect(controller.snapshot().error).toBe('failed');
    await controller.setKeyword(['a'], '$flagged', true);
    account.failWith = null;

    const broken = setup();
    broken.account.failWith = new Error('boom');
    await broken.controller.start();
    expect(broken.controller.snapshot().error).toBe('failed');
    const other = setup();
    other.account.failWith = 'text' as unknown as Error;
    await other.controller.start();
    expect(other.controller.snapshot().error).toBe('failed');
  });

  it('ignores answers of superseded queries', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox', { subject: 'Pierwsze' }), email('b', 'inbox', { subject: 'Drugie' }));
    await controller.start();
    let release: () => void = () => undefined;
    account.delayPage = new Promise((resolve) => {
      release = resolve;
    });
    const slow = controller.search('Pierwsze');
    account.delayPage = null;
    const fast = controller.search('Drugie');
    await fast;
    release();
    await slow;
    expect(controller.snapshot().ids).toEqual(['b']);
    account.delayPage = new Promise((resolve) => {
      release = resolve;
    });
    account.failWith = new Error('late failure');
    const failing = controller.search('x');
    account.delayPage = null;
    account.failWith = null;
    await controller.search('Drugie');
    account.failWith = new Error('late failure');
    release();
    await failing;
    expect(controller.snapshot().error).toBeNull();
  });

  it('refreshes folders and the list on push notifications', async () => {
    const { account, controller } = setup();
    await controller.start();
    account.add(email('new', 'inbox'));
    account.mailboxList = [...account.mailboxList, mailbox('p', null, 'Projekty')];
    await controller.onStateChange({
      '@type': 'StateChange',
      changed: { a1: { Email: 'e9', Mailbox: 'm9' } },
    });
    expect(controller.snapshot().ids).toEqual(['new']);
    expect(controller.snapshot().mailboxes).toHaveLength(6);
    await controller.onStateChange({ '@type': 'StateChange', changed: { other: { Email: 'x' } } });
    account.failWith = new Error('push failed');
    await controller.onStateChange({ '@type': 'StateChange', changed: { a1: { Mailbox: 'm10' } } });
    expect(controller.snapshot().error).toBe('failed');
    account.failWith = null;
    expect((await controller.identities())[0]?.email).toBe('jan@example.com');
  });

  it('starts empty when the account has no folders', async () => {
    const { account, controller } = setup();
    account.mailboxList = [];
    await controller.start();
    expect(controller.snapshot().mailboxId).toBeNull();
    const unsubscribe = controller.subscribe(() => undefined);
    unsubscribe();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
