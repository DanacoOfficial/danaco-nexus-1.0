// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/unified-inbox.test.ts
// Responsibility:   Implements unified-inbox.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import type { ExternalAccount, UnifiedExternalPage } from './external-accounts.js';
import { email, FakeMailAccount, mailbox } from './test-support/fake-mail.js';
import { UNIFIED_START, UnifiedInbox, type UnifiedSources } from './unified-inbox.js';

function account(id: string, messages: ReturnType<typeof email>[]) {
  const fake = new FakeMailAccount();
  Object.assign(fake, { accountId: id });
  fake.add(...messages);
  return fake;
}

const externalAccount = (id: string, status: ExternalAccount['status'] = 'active'): ExternalAccount => ({
  id,
  kind: 'imap',
  email: `${id}@example.org`,
  displayName: `${id}@example.org`,
  status,
});

function page(overrides: Partial<UnifiedExternalPage> = {}): UnifiedExternalPage {
  return {
    items: [
      {
        accountId: 'x1',
        id: 'm1',
        folderId: 'INBOX',
        subject: 'Zewnętrzna',
        from: { name: 'Ewa', email: 'ewa@example.org' },
        to: [],
        receivedAt: '2026-09-30T10:00:00Z',
        snippet: 'Podgląd',
        unread: true,
        flagged: false,
        hasAttachments: true,
      },
      {
        accountId: 'x1',
        id: 'm2',
        folderId: 'INBOX',
        subject: 'Bez nadawcy',
        from: null,
        to: [],
        receivedAt: '2026-09-29T10:00:00Z',
        snippet: '',
        unread: false,
        flagged: true,
        hasAttachments: false,
      },
    ],
    next: null,
    failed: [],
    ...overrides,
  };
}

function sources(overrides: Partial<UnifiedSources> = {}) {
  const own = account('a1', [
    email('o1', 'inbox', { receivedAt: '2026-09-30T08:00:00Z' }),
    email('o2', 'archive', { receivedAt: '2026-09-30T11:00:00Z' }),
    email('o3', 'inbox', { receivedAt: '2026-09-28T08:00:00Z', keywords: { $seen: true } }),
  ]);
  const shared = account('b1', [email('s1', 'inbox', { receivedAt: '2026-09-30T09:00:00Z' })]);
  const external = {
    unified: vi.fn<(options: object) => Promise<UnifiedExternalPage>>(() => Promise.resolve(page())),
    unifiedAct: vi.fn<(items: object[], action: object) => Promise<void>>(() => Promise.resolve()),
  };
  const value: UnifiedSources = {
    jmap: [
      { api: own as never, name: 'jan@example.com' },
      { api: shared as never, name: 'biuro@example.com' },
    ],
    external,
    externalAccounts: [externalAccount('x1'), externalAccount('x2', 'reauth_required')],
    ...overrides,
  };
  return { value, own, shared, external };
}

const ALL = { accountIds: null, unreadOnly: false, search: '' };

describe('UnifiedInbox.accounts', () => {
  it('lists JMAP accounts and accounts at other providers, marking those that need a new sign-in', () => {
    expect(new UnifiedInbox(sources().value).accounts()).toEqual([
      { id: 'a1', name: 'jan@example.com', source: 'jmap', needsSignIn: false },
      { id: 'b1', name: 'biuro@example.com', source: 'jmap', needsSignIn: false },
      { id: 'x1', name: 'x1@example.org', source: 'external', needsSignIn: false },
      { id: 'x2', name: 'x2@example.org', source: 'external', needsSignIn: true },
    ]);
  });
});

describe('UnifiedInbox.load', () => {
  it('merges inboxes of both kinds by arrival and reports where each source stopped', async () => {
    const { value, external } = sources();
    const result = await new UnifiedInbox(value, 10).load(ALL);
    expect(result.entries.map((entry) => `${entry.account}:${entry.id}`)).toEqual([
      'x1@example.org:m1',
      'biuro@example.com:s1',
      'jan@example.com:o1',
      'x1@example.org:m2',
      'jan@example.com:o3',
    ]);
    expect(result.entries[0]).toMatchObject({
      source: 'external',
      from: 'Ewa',
      folderId: 'INBOX',
      unread: true,
      hasAttachments: true,
      key: 'x1:m1',
    });
    expect(result.entries[1]).toMatchObject({
      source: 'jmap',
      accountId: 'b1',
      unread: true,
      flagged: false,
      folderId: 'inbox',
    });
    expect(result.entries.at(-1)).toMatchObject({ unread: false });
    expect(result.entries.find((entry) => entry.id === 'm2')?.from).toBe('');
    expect(result.cursor).toEqual({ jmap: { a1: null, b1: null }, external: null });
    expect(result.hasMore).toBe(false);
    expect(result.failed).toEqual([]);
    expect(external.unified).toHaveBeenCalledWith({ accounts: ['x1', 'x2'], limit: 10, unreadOnly: false });
  });

  it('pages every source from its own position and stops asking finished ones', async () => {
    const { value, external } = sources();
    const inbox = new UnifiedInbox(value, 1);
    external.unified.mockResolvedValueOnce(page({ items: page().items.slice(0, 1), next: 'cursor-2' }));
    const first = await inbox.load(ALL);
    expect(first.cursor).toEqual({ jmap: { a1: 1, b1: null }, external: 'cursor-2' });
    expect(first.hasMore).toBe(true);
    external.unified.mockResolvedValueOnce(page({ items: [], next: null }));
    const second = await inbox.load(ALL, first.cursor);
    expect(second.entries.map((entry) => entry.id)).toEqual(['o3']);
    expect(second.cursor).toEqual({ jmap: { a1: null, b1: null }, external: null });
    expect(second.hasMore).toBe(false);
    expect(external.unified).toHaveBeenLastCalledWith({
      accounts: ['x1', 'x2'],
      limit: 1,
      unreadOnly: false,
      cursor: 'cursor-2',
    });
    external.unified.mockClear();
    const done = await inbox.load(ALL, second.cursor);
    expect(done.entries).toEqual([]);
    expect(external.unified).not.toHaveBeenCalled();
  });

  it('filters by account, unread state and search text', async () => {
    const { value, own, external } = sources();
    const inbox = new UnifiedInbox(value);
    const onlyShared = await inbox.load({ ...ALL, accountIds: ['b1'] });
    expect(onlyShared.entries.map((entry) => entry.id)).toEqual(['s1']);
    expect(external.unified).not.toHaveBeenCalled();
    expect(own.pageRequests).toEqual([]);
    const unread = await inbox.load({ accountIds: ['a1', 'x1'], unreadOnly: true, search: 'Temat o1' });
    expect(unread.entries.map((entry) => entry.id)).toContain('o1');
    expect(unread.entries.map((entry) => entry.id)).not.toContain('o3');
    expect(own.pageRequests[0]?.filter).toEqual({
      operator: 'AND',
      conditions: [{ inMailbox: 'inbox' }, { notKeyword: '$seen' }, { text: 'Temat o1' }],
    });
    expect(external.unified).toHaveBeenLastCalledWith({
      accounts: ['x1'],
      limit: 25,
      unreadOnly: true,
      search: 'Temat o1',
    });
  });

  it('leaves out a failing source without hiding the others', async () => {
    const { value, own, external } = sources();
    own.offline = true;
    external.unified.mockResolvedValueOnce(
      page({ items: [], failed: [{ accountId: 'x2', reason: 'auth' }] }),
    );
    const result = await new UnifiedInbox(value).load(ALL);
    expect(result.entries.map((entry) => entry.id)).toEqual(['s1']);
    expect(result.failed).toEqual([
      { accountId: 'a1', name: 'jan@example.com', reason: 'unreachable' },
      { accountId: 'x2', name: 'x2@example.org', reason: 'auth' },
    ]);
    external.unified.mockRejectedValueOnce(new Error('network'));
    const down = await new UnifiedInbox(value).load({ ...ALL, accountIds: ['x1'] });
    expect(down.failed).toEqual([{ accountId: 'x1', name: 'x1@example.org', reason: 'unreachable' }]);
  });

  it('treats an account without an inbox as finished and works without accounts at other providers', async () => {
    const noInbox = account('d1', []);
    noInbox.mailboxList = [mailbox('x', null, 'Inne')];
    const result = await new UnifiedInbox({
      jmap: [{ api: noInbox as never, name: 'bez@example.com' }],
      external: null,
      externalAccounts: [],
    }).load(ALL, UNIFIED_START);
    expect(result).toMatchObject({ entries: [], cursor: { jmap: { d1: null } }, hasMore: false });
  });
});

describe('UnifiedInbox.act', () => {
  it('applies keyword changes to JMAP messages, one update per account', async () => {
    const { value, own, shared, external } = sources();
    const ownUpdate = vi.spyOn(own, 'updateEmails');
    const sharedUpdate = vi.spyOn(shared, 'updateEmails');
    const inbox = new UnifiedInbox(value);
    const { entries } = await inbox.load(ALL);
    const jmap = entries.filter((entry) => entry.source === 'jmap');
    await inbox.act(jmap, 'mark-read');
    expect(ownUpdate).toHaveBeenCalledWith({
      o1: { 'keywords/$seen': true },
      o3: { 'keywords/$seen': true },
    });
    expect(sharedUpdate).toHaveBeenCalledWith({ s1: { 'keywords/$seen': true } });
    await inbox.act(jmap.slice(0, 1), 'flag');
    await inbox.act(jmap.slice(0, 1), 'mark-unread');
    await inbox.act(jmap.slice(0, 1), 'unflag');
    expect(external.unifiedAct).not.toHaveBeenCalled();
  });

  it('moves JMAP messages to the archive or the trash of their own account', async () => {
    const { value, own } = sources();
    const update = vi.spyOn(own, 'updateEmails');
    const inbox = new UnifiedInbox(value);
    const { entries } = await inbox.load({ ...ALL, accountIds: ['a1'] });
    await inbox.act(entries.slice(0, 1), 'archive');
    expect(update).toHaveBeenLastCalledWith({ o1: { mailboxIds: { archive: true } } });
    await inbox.act(entries.slice(0, 1), 'trash');
    expect(update).toHaveBeenLastCalledWith({ o1: { mailboxIds: { trash: true } } });
    own.mailboxList = own.mailboxList.filter((entry) => entry.role !== 'trash');
    const fresh = new UnifiedInbox({ ...value, jmap: [{ api: own as never, name: 'jan' }] });
    await expect(fresh.act(entries.slice(0, 1), 'trash')).rejects.toThrow('no trash folder');
  });

  it('reports a change the server refused', async () => {
    const { value, own } = sources();
    own.refuse = 'forbidden';
    const inbox = new UnifiedInbox(value);
    const { entries } = await inbox.load({ ...ALL, accountIds: ['a1'] });
    await expect(inbox.act(entries.slice(0, 1), 'flag')).rejects.toThrow('refused');
  });

  it('sends changes of accounts at other providers in one call', async () => {
    const { value, external } = sources();
    const inbox = new UnifiedInbox(value);
    const { entries } = await inbox.load({ ...ALL, accountIds: ['x1'] });
    await inbox.act(entries, 'trash');
    expect(external.unifiedAct).toHaveBeenCalledWith(
      [
        { accountId: 'x1', folderId: 'INBOX', id: 'm1' },
        { accountId: 'x1', folderId: 'INBOX', id: 'm2' },
      ],
      { type: 'trash' },
    );
    await expect(new UnifiedInbox({ ...value, external: null }).act(entries, 'trash')).rejects.toThrow(
      'not available',
    );
  });

  it('ignores a JMAP message whose account is no longer known', async () => {
    const { value } = sources();
    const inbox = new UnifiedInbox({ ...value, jmap: [] });
    await expect(
      inbox.act(
        [
          {
            key: 'gone:1',
            source: 'jmap',
            accountId: 'gone',
            account: 'gone',
            id: '1',
            folderId: 'inbox',
            subject: '',
            from: '',
            receivedAt: '',
            snippet: '',
            unread: true,
            flagged: false,
            hasAttachments: false,
          },
        ],
        'flag',
      ),
    ).resolves.toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
