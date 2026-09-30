import { CAPABILITIES } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { inbox, openMail, toRow } from './inbox';

const SESSION = {
  capabilities: { [CAPABILITIES.core]: {}, [CAPABILITIES.mail]: {} },
  accounts: {},
  primaryAccounts: { [CAPABILITIES.mail]: 'a1' },
  username: 'jan@example.com',
  apiUrl: 'https://mail.example.com/jmap/',
  downloadUrl: '',
  uploadUrl: '',
  eventSourceUrl: '',
  state: 's1',
};

const message = {
  id: 'e1',
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  subject: 'Spotkanie',
  preview: 'Jutro o 10',
  receivedAt: '2026-09-30T08:00:00Z',
  keywords: {},
};

function server(mailboxes: Record<string, unknown>[]) {
  const authorizations: (string | null)[] = [];
  const fetchImpl = (input: RequestInfo | URL, init: RequestInit = {}) => {
    authorizations.push(new Headers(init.headers).get('authorization'));
    if (String(input).endsWith('/.well-known/jmap')) return Promise.resolve(Response.json(SESSION));
    const body = JSON.parse(init.body as string) as {
      methodCalls: [string, Record<string, unknown>, string][];
    };
    const results: Record<string, Record<string, unknown>> = {
      'Mailbox/get': { list: mailboxes },
      'Email/query': { ids: ['e1'], position: 0, total: 1, queryState: 'q1' },
      'Email/get': { list: [message], state: 's1' },
    };
    return Promise.resolve(
      Response.json({
        sessionState: 's1',
        methodResponses: body.methodCalls.map(([name, , id]) => [name, results[name], id]),
      }),
    );
  };
  return { fetchImpl: fetchImpl as typeof fetch, authorizations };
}

describe('toRow', () => {
  it('shows the sender name, falling back to the address', () => {
    expect(toRow(message)).toEqual({
      id: 'e1',
      from: 'Anna',
      subject: 'Spotkanie',
      preview: 'Jutro o 10',
      receivedAt: '2026-09-30T08:00:00Z',
      unread: true,
    });
    expect(
      toRow({ ...message, from: [{ name: null, email: 'b@example.com' }], keywords: { $seen: true } }),
    ).toMatchObject({
      from: 'b@example.com',
      unread: false,
    });
    expect(toRow({ ...message, from: null, subject: null })).toMatchObject({ from: '', subject: '' });
  });
});

describe('inbox', () => {
  it('lists the inbox with the bearer token of the session', async () => {
    const { fetchImpl, authorizations } = server([{ id: 'm1', role: 'inbox' }]);
    const api = await openMail(
      'https://mail.example.com/.well-known/jmap',
      () => Promise.resolve('t1'),
      fetchImpl,
    );
    expect(await inbox(api)).toHaveLength(1);
    expect(authorizations.every((value) => value === 'Bearer t1')).toBe(true);
  });

  it('asks the session for a renewed token after a 401', async () => {
    const { fetchImpl } = server([{ id: 'm1', role: 'inbox' }]);
    let first = true;
    const rejecting = ((input: RequestInfo | URL, init?: RequestInit) => {
      if (first && !String(input).endsWith('/.well-known/jmap')) {
        first = false;
        return Promise.resolve(new Response(null, { status: 401 }));
      }
      return fetchImpl(input, init);
    }) as typeof fetch;
    const token = vi.fn((force: boolean) => Promise.resolve(force ? 't2' : 't1'));
    const api = await openMail('https://mail.example.com/.well-known/jmap', token, rejecting);
    expect(await inbox(api)).toHaveLength(1);
    expect(token).toHaveBeenCalledWith(true);
  });

  it('is empty without an inbox', async () => {
    const { fetchImpl } = server([{ id: 'm2', role: 'archive' }]);
    const api = await openMail(
      'https://mail.example.com/.well-known/jmap',
      () => Promise.resolve('t1'),
      fetchImpl,
    );
    expect(await inbox(api)).toEqual([]);
  });

  it('refuses to connect when signed out', async () => {
    const { fetchImpl } = server([]);
    await expect(
      openMail('https://mail.example.com/.well-known/jmap', () => Promise.resolve(null), fetchImpl),
    ).rejects.toThrow('signed out');
  });

  it('uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = server([{ id: 'm1', role: 'inbox' }]).fetchImpl;
    try {
      const api = await openMail('https://mail.example.com/.well-known/jmap', () => Promise.resolve('t1'));
      expect(api.accountId).toBe('a1');
    } finally {
      globalThis.fetch = original;
    }
  });
});
