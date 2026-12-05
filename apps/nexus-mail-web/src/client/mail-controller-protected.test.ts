// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/mail-controller-protected.test.ts
// Responsibility:   Implements mail-controller-protected.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { ProtectedIndex } from '@nexus-mail/client-core';
import type { MailApi } from '@nexus-mail/jmap-client';
import { MemoryStore, SyncEngine } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { MailController } from './mail-controller';
import { email, FakeMailAccount } from './test-support/fake-mail';

async function setup(withIndex = true) {
  const account = new FakeMailAccount();
  const store = new MemoryStore();
  const index = new ProtectedIndex(store);
  const controller = new MailController(
    account as unknown as MailApi,
    new SyncEngine(account, store),
    () => new Date('2026-09-30T12:00:00Z'),
    undefined,
    withIndex ? index : null,
  );
  account.add(
    email('a', 'inbox', { subject: 'Zwykła umowa' }),
    email('b', 'inbox', { subject: 'Szyfrowana', preview: 'Zaszyfrowane' }),
    email('c', 'inbox', { subject: 'Inna', preview: 'Zaszyfrowane', from: [{ name: 'Ola', email: 'ola@example.com' }] }),
  );
  await index.note('b', 'Treść: umowa o pracę');
  await index.note('c', 'Treść: umowa najmu');
  await controller.start();
  return { account, controller };
}

describe('search over opened encrypted messages', () => {
  it('adds the messages the server could not find by what they say', async () => {
    const { controller } = await setup();
    await controller.search('umowa');
    const state = controller.snapshot();
    expect(state.ids).toEqual(['a', 'b', 'c']);
    expect(state.total).toBe(3);
  });

  it('keeps only the messages that also match the rest of the search', async () => {
    const { controller } = await setup();
    await controller.search('umowa from:anna');
    expect(controller.snapshot().ids).toEqual(['a', 'b']);
  });

  it('does not list a message twice when the server found it too', async () => {
    const { account, controller } = await setup();
    account.add(email('b', 'inbox', { subject: 'Szyfrowana umowa' }));
    await controller.search('umowa');
    expect(controller.snapshot().ids.filter((id) => id === 'b')).toHaveLength(1);
  });

  it('finds nothing extra when the index has no match, or when there is no index, or when the search has no words', async () => {
    const { controller } = await setup();
    await controller.search('nieistniejące');
    expect(controller.snapshot().ids).toEqual([]);
    await controller.search('from:anna');
    expect(controller.snapshot().ids).toEqual(['a', 'b']);
    const plain = await setup(false);
    await plain.controller.search('umowa');
    expect(plain.controller.snapshot().ids).toEqual(['a']);
  });

  it('shows the list without the extra messages when they cannot be read', async () => {
    const { account, controller } = await setup();
    account.emails = () => Promise.reject(new Error('down'));
    await controller.search('umowa');
    expect(controller.snapshot().ids).toEqual(['a']);
    expect(controller.snapshot().error).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
