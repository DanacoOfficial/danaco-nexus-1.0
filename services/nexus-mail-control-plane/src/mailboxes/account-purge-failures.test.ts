// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/account-purge-failures.test.ts
// Responsibility:   Implements account-purge-failures.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { DomainProblem } from '../problem.js';
import { AccountPurgeService } from './account-purge.service.js';

const view = {
  id: 'm1',
  address: 'jan@example.pl',
  aliases: ['j@example.pl'],
  legalHold: false,
  usedBytes: 10,
};

/** The service with doubles for everything it calls; each double can be replaced per test. */
function build(
  overrides: {
    removeMailbox?: () => Promise<void>;
    removeList?: () => Promise<void>;
    removeDomain?: () => Promise<void>;
  } = {},
) {
  const store = {
    deleteAccountRecords: vi.fn(() => Promise.resolve()),
    deleteBookingGrant: vi.fn(() => Promise.resolve()),
    deleteWkdKeysOf: vi.fn(() => Promise.resolve()),
    listsOwnedBy: vi.fn(() => Promise.resolve([{ listId: 'l1', domain: 'example.pl' }])),
    deleteListOwner: vi.fn(() => Promise.resolve()),
    domainsOwnedBy: vi.fn(() => Promise.resolve(['example.pl'])),
    deleteDomainOwner: vi.fn(() => Promise.resolve()),
    deleteAuditOfActor: vi.fn(() => Promise.resolve()),
    audit: vi.fn(() => Promise.resolve()),
  };
  const externalAccounts = { removeAllOf: vi.fn(() => Promise.resolve(0)) };
  const service = new AccountPurgeService(
    { queuedMessages: () => Promise.resolve([]), cancelQueuedMessage: vi.fn() } as never,
    store as never,
    {
      listByOwner: () => Promise.resolve([view]),
      remove: overrides.removeMailbox ?? (() => Promise.resolve()),
    } as never,
    { remove: overrides.removeList ?? (() => Promise.resolve()) } as never,
    { remove: overrides.removeDomain ?? (() => Promise.resolve()) } as never,
    externalAccounts as never,
  );
  return { service, store, externalAccounts };
}

const problem = (type: string) => new DomainProblem(409, type, 'Refused');

describe('AccountPurgeService with failures it must not hide', () => {
  it.each([
    ['an unexpected error', () => new Error('mail server down')],
    ['a refusal of another kind', () => problem('legal-hold')],
  ])('stops at %s while removing a mailbox and leaves the later steps undone', async (_name, error) => {
    const failure = error();
    const { service, store, externalAccounts } = build({ removeMailbox: () => Promise.reject(failure) });
    await expect(service.purge('sub-1', 'home')).rejects.toBe(failure);
    expect(externalAccounts.removeAllOf).not.toHaveBeenCalled();
    expect(store.deleteAccountRecords).not.toHaveBeenCalled();
    expect(store.audit).not.toHaveBeenCalled();
  });

  it.each([
    ['an unexpected error', () => new Error('mail server down')],
    ['a refusal of another kind', () => problem('list-in-use')],
  ])('stops at %s while removing a list and keeps its ownership row', async (_name, error) => {
    const failure = error();
    const { service, store } = build({ removeList: () => Promise.reject(failure) });
    await expect(service.purge('sub-1', 'home')).rejects.toBe(failure);
    expect(store.deleteListOwner).not.toHaveBeenCalled();
    expect(store.audit).not.toHaveBeenCalled();
  });

  it('continues past a list the mail server no longer has and clears its ownership row', async () => {
    const { service, store } = build({ removeList: () => Promise.reject(problem('list-not-found')) });
    await expect(service.purge('sub-1', 'home')).resolves.toMatchObject({ mailboxes: 1 });
    expect(store.deleteListOwner).toHaveBeenCalledWith('l1');
  });

  it('stops at an unexpected failure while removing a domain and keeps its ownership row', async () => {
    const { service, store } = build({ removeDomain: () => Promise.reject(new Error('mail server down')) });
    await expect(service.purge('sub-1', 'home')).rejects.toThrow('mail server down');
    expect(store.deleteDomainOwner).not.toHaveBeenCalled();
    expect(store.audit).not.toHaveBeenCalled();
  });

  it('stops at a refusal of another kind while removing a domain', async () => {
    const { service, store } = build({ removeDomain: () => Promise.reject(problem('domain-verified')) });
    await expect(service.purge('sub-1', 'home')).rejects.toMatchObject({ type: 'domain-verified' });
    expect(store.deleteDomainOwner).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
