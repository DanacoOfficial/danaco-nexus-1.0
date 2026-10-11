import { CAPABILITIES } from '@nexus-mail/jmap-client';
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

  it('reports a missing token as being signed out', async () => {
    const { fetchImpl } = server();
    await expect(
      MailAccount.open('https://mail.example.com/.well-known/jmap', () => Promise.resolve(null), fetchImpl),
    ).rejects.toBeInstanceOf(SignedOutError);
  });
});
