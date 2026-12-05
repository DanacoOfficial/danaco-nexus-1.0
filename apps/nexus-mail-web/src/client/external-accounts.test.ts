// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/external-accounts.test.ts
// Responsibility:   Implements external-accounts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { bffExternalAccounts, ExternalApiError } from './external-accounts';

function api(response: Response | Error = Response.json({})) {
  const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response.clone()),
  );
  return { api: bffExternalAccounts(fetchImpl as unknown as typeof fetch), fetchImpl };
}

const last = (fetchImpl: ReturnType<typeof api>['fetchImpl']) => {
  const [url, init] = fetchImpl.mock.calls.at(-1) as [string, RequestInit];
  return {
    url,
    init,
    headers: new Headers(init.headers),
    body: init.body ? (JSON.parse(init.body as string) as unknown) : undefined,
  };
};

describe('ExternalAccountsApi', () => {
  it('reads accounts and capabilities through the BFF with the same-origin marker', async () => {
    const { api: client, fetchImpl } = api(Response.json([{ id: 'x1' }]));
    expect(await client.list()).toEqual([{ id: 'x1' }]);
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts');
    expect(last(fetchImpl).headers.get('x-requested-with')).toBe('nexus');
    await client.capabilities();
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts/capabilities');
  });

  it('asks for the settings of an address and unwraps them', async () => {
    const { api: client, fetchImpl } = api(Response.json({ setups: [{ kind: 'imap' }] }));
    expect(await client.discover('jan@example.pl')).toEqual([{ kind: 'imap' }]);
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts/discovery?email=jan%40example.pl');
  });

  it('adds accounts, starts the provider sign-in and changes credentials and names', async () => {
    const { api: client, fetchImpl } = api(
      Response.json({ id: 'x1', authorizationUrl: 'https://accounts.example/auth' }),
    );
    await client.addWithPassword({
      kind: 'ews',
      email: 'a@b.pl',
      username: 'u',
      password: 'p',
      url: 'https://x/EWS',
    });
    expect(last(fetchImpl)).toMatchObject({
      init: { method: 'POST' },
      body: { kind: 'ews', url: 'https://x/EWS' },
    });
    expect(await client.startOAuth('google', 'a@gmail.com')).toBe('https://accounts.example/auth');
    expect(last(fetchImpl)).toMatchObject({
      url: '/api/control/external-accounts/oauth/start',
      body: { provider: 'google', loginHint: 'a@gmail.com' },
    });
    await client.startOAuth('microsoft');
    expect(last(fetchImpl).body).toEqual({ provider: 'microsoft' });
    await client.updatePassword('x1', 'nowe');
    expect(last(fetchImpl)).toMatchObject({
      url: '/api/control/external-accounts/x1/password',
      init: { method: 'PUT' },
    });
    await client.rename('x1', 'Dom');
    expect(last(fetchImpl).body).toEqual({ displayName: 'Dom' });
  });

  it('reads folders, pages and one message, leaving out empty and false options', async () => {
    const { api: client, fetchImpl } = api(Response.json({ items: [], next: null }));
    await client.folders('x1');
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts/x1/folders');
    await client.messages('x1', { folderId: 'INBOX', limit: 10, unreadOnly: false, search: '' });
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts/x1/messages?folderId=INBOX&limit=10');
    await client.messages('x1', { folderId: 'A/B', cursor: 'c', unreadOnly: true, search: 'umowa' });
    expect(last(fetchImpl).url).toBe(
      '/api/control/external-accounts/x1/messages?folderId=A%2FB&cursor=c&unreadOnly=true&search=umowa',
    );
    await client.message('x1', 'INBOX', 'id/with=chars');
    expect(last(fetchImpl).url).toBe(
      '/api/control/external-accounts/x1/messages/id%2Fwith%3Dchars?folderId=INBOX',
    );
  });

  it('acts, sends and reads the combined inbox', async () => {
    const { api: client, fetchImpl } = api(Response.json({ items: [], next: null, failed: [] }));
    await client.act('x1', 'INBOX', ['1'], { type: 'move', folderId: 'Archive' });
    expect(last(fetchImpl).body).toEqual({
      folderId: 'INBOX',
      ids: ['1'],
      action: { type: 'move', folderId: 'Archive' },
    });
    await client.send('x1', { to: [{ email: 'a@b.pl' }], subject: 's', text: 't' });
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts/x1/send');
    await client.unified({ accounts: ['x1', 'x2'], cursor: 'c', limit: 5, search: 'q', unreadOnly: true });
    expect(last(fetchImpl).url).toBe(
      '/api/control/external-accounts/unified?accounts=x1%2Cx2&cursor=c&limit=5&search=q&unreadOnly=true',
    );
    await client.unified({});
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts/unified');
    await client.unifiedAct([{ accountId: 'x1', folderId: 'INBOX', id: '1' }], { type: 'trash' });
    expect(last(fetchImpl).url).toBe('/api/control/external-accounts/unified/actions');
  });

  it('accepts an empty answer and removes an account', async () => {
    const { api: client, fetchImpl } = api(new Response(null, { status: 204 }));
    await expect(client.remove('x1')).resolves.toBeUndefined();
    expect(last(fetchImpl)).toMatchObject({
      url: '/api/control/external-accounts/x1',
      init: { method: 'DELETE' },
    });
  });

  it('turns a problem document into an error that knows whether a new sign-in is needed', async () => {
    const problem = (type: string, status = 409) =>
      Response.json({ type: `https://docs.danaco-nexus.pl/nexus-mail/problems/${type}` }, { status });
    const auth = await api(problem('external-account/auth'))
      .api.list()
      .catch((error: unknown) => error);
    expect(auth).toBeInstanceOf(ExternalApiError);
    expect(auth).toMatchObject({ status: 409, type: 'external-account/auth', needsSignIn: true });
    const exists = await api(problem('external-account-exists'))
      .api.list()
      .catch((error: unknown) => error);
    expect(exists).toMatchObject({ type: 'external-account-exists', needsSignIn: false });
    const plain = await api(new Response('oops', { status: 502 }))
      .api.list()
      .catch((error: unknown) => error);
    expect(plain).toMatchObject({ status: 502, type: 'unknown' });
  });

  it('uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn(() => Promise.resolve(Response.json([]))) as unknown as typeof fetch;
    try {
      expect(await bffExternalAccounts().list()).toEqual([]);
    } finally {
      globalThis.fetch = original;
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
