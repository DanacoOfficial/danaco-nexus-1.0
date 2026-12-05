// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/unified-inbox-edges.test.ts
// Responsibility:   Implements unified-inbox-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import type { ExternalAccount, UnifiedExternalPage } from './external-accounts.js';
import { email, mailbox } from './test-support/fake-mail.js';
import { UNIFIED_START, UnifiedInbox, type UnifiedSources } from './unified-inbox.js';

const ALL = { accountIds: null, unreadOnly: false, search: '' };

function jmapSource(emails: ReturnType<typeof email>[], total?: number) {
  return {
    accountId: 'a1',
    mailboxes: () => Promise.resolve({ list: [mailbox('inbox', 'inbox')] }),
    page: vi.fn(() =>
      Promise.resolve({
        query: { ids: emails.map((entry) => entry.id), ...(total === undefined ? {} : { total }) },
        emails: { list: emails },
      }),
    ),
    updateEmails: vi.fn(() => Promise.resolve({})),
  };
}

const known: ExternalAccount = {
  id: 'x1',
  kind: 'imap',
  email: 'x1@example.org',
  displayName: 'x1@example.org',
  status: 'active',
};

function externalPage(overrides: Partial<UnifiedExternalPage>): UnifiedExternalPage {
  return { items: [], next: null, failed: [], ...overrides };
}

describe('UnifiedInbox with sparse data', () => {
  it('shows a message without a subject or a sender with empty texts and stops paging when the total is not known', async () => {
    const own = jmapSource([email('o1', 'inbox', { subject: null, from: null })]);
    const sources: UnifiedSources = {
      jmap: [{ api: own as never, name: 'jan@example.com' }],
      external: null,
      externalAccounts: [],
    };
    const result = await new UnifiedInbox(sources).load(ALL);
    expect(result.entries[0]).toMatchObject({ subject: '', from: '' });
    expect(result.cursor.jmap['a1']).toBeNull();
    expect(result.hasMore).toBe(false);
  });

  it('names a sender of another provider by the address when there is no name, and leaves unknown accounts unnamed', async () => {
    const unified = vi.fn(() =>
      Promise.resolve(
        externalPage({
          items: [
            {
              accountId: 'z9',
              id: 'm1',
              folderId: 'INBOX',
              subject: 'Od nieznanego',
              from: { email: 'ktos@example.org' },
              to: [],
              receivedAt: '2026-09-30T10:00:00Z',
              snippet: '',
              unread: true,
              flagged: false,
              hasAttachments: false,
            },
          ],
          failed: [{ accountId: 'z8', reason: 'auth' }],
        }),
      ),
    );
    const sources: UnifiedSources = {
      jmap: [],
      external: { unified, unifiedAct: vi.fn() } as never,
      externalAccounts: [known],
    };
    const result = await new UnifiedInbox(sources).load({ ...ALL, accountIds: null }, UNIFIED_START);
    expect(result.entries[0]).toMatchObject({
      account: '',
      from: 'ktos@example.org',
      subject: 'Od nieznanego',
    });
    expect(result.failed).toEqual([{ accountId: 'z8', name: '', reason: 'auth' }]);
  });
});

describe('UnifiedInbox actions', () => {
  it('marks messages read in one update per account when the server reports no refusals', async () => {
    const own = jmapSource([email('o1', 'inbox')]);
    const inbox = new UnifiedInbox({
      jmap: [{ api: own as never, name: 'jan@example.com' }],
      external: null,
      externalAccounts: [],
    });
    const [entry] = (await inbox.load(ALL)).entries;
    if (!entry) throw new Error('The inbox returned no message');
    await expect(inbox.act([entry], 'mark-read')).resolves.toBeUndefined();
    expect(own.updateEmails).toHaveBeenCalledWith({ o1: { 'keywords/$seen': true } });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
