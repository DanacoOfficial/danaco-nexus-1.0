// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/mail-controller-edges.test.ts
// Responsibility:   Implements mail-controller-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailApi } from '@nexus-mail/jmap-client';
import { MemoryStore, SyncEngine } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { MailController } from './mail-controller';
import { email, FakeMailAccount } from './test-support/fake-mail';

function setup(conversations = false) {
  const account = new FakeMailAccount();
  const controller = new MailController(
    account as unknown as MailApi,
    new SyncEngine(account, new MemoryStore()),
    () => new Date('2026-09-30T12:00:00Z'),
    () => ({ categories: [], conversations }),
  );
  return { account, controller };
}

const ids = (controller: MailController) => controller.snapshot().ids;

describe('moving through the list with the keyboard', () => {
  it('does nothing in an empty list', async () => {
    const { controller } = setup();
    await controller.start();
    await controller.step(1);
    expect(controller.snapshot().active).toBeNull();
  });

  it('starts at the first message going down and at the last going up, and stops at the ends', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox', { receivedAt: '2026-09-30T10:00:00Z' }), email('b', 'inbox', { receivedAt: '2026-09-30T09:00:00Z' }));
    await controller.start();
    await controller.step(1);
    expect(controller.snapshot().active).toBe(ids(controller)[0]);
    await controller.step(-1);
    expect(controller.snapshot().active).toBe(ids(controller)[0]);
    await controller.open(ids(controller)[1]!);
    await controller.step(1);
    expect(controller.snapshot().active).toBe(ids(controller)[1]);
    await controller.openMailbox('inbox');
    await controller.step(-1);
    expect(controller.snapshot().active).toBe(ids(controller)[1]);
  });
});

describe('changes without a target', () => {
  it('change nothing when no message is selected or open', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    await controller.toggleFlag();
    expect(account.messages.get('a')?.keywords['$flagged']).toBeUndefined();
  });
});

describe('selecting the whole folder', () => {
  it('selects the messages beyond the loaded page and loads their rows', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    account.add(email('late', 'inbox'));
    await expect(controller.selectAllInFolder()).resolves.toBe(2);
    expect([...controller.snapshot().selected].sort()).toEqual(['a', 'late']);
    expect(controller.snapshot().emails['late']).toBeDefined();
  });

  it('selects only the rows shown in search results', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox', { subject: 'Alfa' }), email('b', 'inbox', { subject: 'Beta' }));
    await controller.start();
    await controller.search('Alfa');
    await expect(controller.selectAllInFolder()).resolves.toBe(1);
    expect([...controller.snapshot().selected]).toEqual(['a']);
  });
});

describe('conversations', () => {
  it('moves the whole conversation from a folder', async () => {
    const { account, controller } = setup(true);
    account.add(
      email('a', 'inbox', { threadId: 't1' }),
      email('b', 'inbox', { threadId: 't1' }),
      email('c', 'sent', { threadId: 't1' }),
    );
    await controller.start();
    await controller.moveToRole('archive', ['a']);
    expect(account.messages.get('b')?.mailboxIds).toEqual({ archive: true });
    expect(account.messages.get('c')?.mailboxIds).toEqual({ sent: true });
  });

  it('moves only the row when the conversation cannot be read', async () => {
    const { account, controller } = setup(true);
    account.add(email('a', 'inbox', { threadId: 't1' }), email('b', 'inbox', { threadId: 't1' }));
    await controller.start();
    account.conversation = () => Promise.reject(new Error('down'));
    await controller.moveToRole('archive', ['a']);
    expect(account.messages.get('a')?.mailboxIds).toEqual({ archive: true });
    expect(account.messages.get('b')?.mailboxIds).toEqual({ inbox: true });
  });
});

describe('overlapping requests', () => {
  it('shows the answer of the last search only', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox', { subject: 'Alfa' }), email('b', 'inbox', { subject: 'Beta' }));
    await controller.start();
    let release: () => void = () => undefined;
    account.delayPage = new Promise<void>((resolve) => {
      release = resolve;
    });
    const first = controller.search('Alfa');
    const second = controller.search('Beta');
    release();
    await Promise.all([first, second]);
    expect(ids(controller)).toEqual(['b']);
    expect(controller.snapshot().loading).toBe(false);
  });

  it('does not load more when everything is loaded', async () => {
    const { account, controller } = setup();
    account.add(email('a', 'inbox'));
    await controller.start();
    const before = account.pageRequests.length;
    await controller.loadMore();
    expect(account.pageRequests).toHaveLength(before);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
