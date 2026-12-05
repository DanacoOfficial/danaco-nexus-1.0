// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/account.test.ts
// Responsibility:   Implements account.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CAPABILITIES, JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { MailAccount } from './account.js';
import { SignedOutError } from './errors.js';

const SESSION = {
  capabilities: { [CAPABILITIES.core]: {}, [CAPABILITIES.mail]: {} },
  accounts: { a1: { name: 'Jan', isPersonal: true, isReadOnly: false, accountCapabilities: {} } },
  primaryAccounts: {
    [CAPABILITIES.mail]: 'a1',
    [CAPABILITIES.calendars]: 'a1',
    [CAPABILITIES.contacts]: 'a1',
  },
  username: 'jan@example.com',
  apiUrl: 'https://mail.example.com/jmap/',
  downloadUrl: '',
  uploadUrl: '',
  eventSourceUrl: '',
  state: 's1',
};

function server() {
  const authorizations: (string | null)[] = [];
  const fetchImpl = ((input: RequestInfo | URL, init: RequestInit = {}) => {
    authorizations.push(new Headers(init.headers).get('authorization'));
    return Promise.resolve(
      String(input).endsWith('/.well-known/jmap') ? Response.json(SESSION) : Response.json({}),
    );
  }) as typeof fetch;
  return { fetchImpl, authorizations };
}

describe('MailAccount', () => {
  it('opens the mail account with the bearer token of the source', async () => {
    const { fetchImpl, authorizations } = server();
    const account = await MailAccount.open(
      'https://mail.example.com/.well-known/jmap',
      () => Promise.resolve('tok'),
      fetchImpl,
    );
    expect(account.mail.accountId).toBe('a1');
    expect(authorizations).toEqual(['Bearer tok']);
  });

  it('opens the module APIs once and reuses them', async () => {
    const { fetchImpl } = server();
    const account = await MailAccount.open(
      'https://mail.example.com/.well-known/jmap',
      () => Promise.resolve('tok'),
      fetchImpl,
    );
    expect(await account.calendar()).toBe(await account.calendar());
    expect(await account.contacts()).toBe(await account.contacts());
    expect(await account.notes()).toBe(await account.notes());
  });

  it('shows a delegated mailbox of the session through the same client', async () => {
    const { fetchImpl } = server();
    const account = await MailAccount.open(
      'https://mail.example.com/.well-known/jmap',
      () => Promise.resolve('tok'),
      fetchImpl,
    );
    const shared = account.forMailbox('a2');
    expect(shared.mail.accountId).toBe('a2');
    expect(shared.client).toBe(account.client);
    expect(account.forMailbox('a1')).toBe(account);
  });

  it('opens without the server: every request fails like a lost connection', async () => {
    const account = MailAccount.offline('https://mail.example.com/.well-known/jmap', 'a1');
    expect(account.offline).toBe(true);
    expect(account.mail.accountId).toBe('a1');
    await expect(account.mail.mailboxes()).rejects.toBeInstanceOf(JmapNetworkError);
  });

  it('reports a missing token as being signed out', async () => {
    const { fetchImpl } = server();
    await expect(
      MailAccount.open('https://mail.example.com/.well-known/jmap', () => Promise.resolve(null), fetchImpl),
    ).rejects.toBeInstanceOf(SignedOutError);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
