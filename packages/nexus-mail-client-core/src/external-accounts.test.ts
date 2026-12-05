// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/external-accounts.test.ts
// Responsibility:   Implements external-accounts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { describeError, ExternalApiError, SignedOutError } from './errors.js';
import { ExternalAccountsApi } from './external-accounts.js';

const BASE = 'https://mail.example/v1/me/external-accounts';

function api(response: Response | Error = Response.json({}), token: string | null = 'home-token') {
  const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response.clone()),
  );
  return {
    api: new ExternalAccountsApi(BASE, () => Promise.resolve(token), fetchImpl as unknown as typeof fetch),
    fetchImpl,
  };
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

describe('ExternalAccountsApi (native clients)', () => {
  it('calls the control plane with the Home token of the person', async () => {
    const { api: client, fetchImpl } = api(Response.json([{ id: 'x1' }]));
    expect(await client.list()).toEqual([{ id: 'x1' }]);
    expect(last(fetchImpl).url).toBe(BASE);
    expect(last(fetchImpl).headers.get('authorization')).toBe('Bearer home-token');
    await client.capabilities();
    expect(last(fetchImpl).url).toBe(`${BASE}/capabilities`);
  });

  it('reports a missing token as being signed out without calling the server', async () => {
    const { api: client, fetchImpl } = api(Response.json([]), null);
    await expect(client.list()).rejects.toBeInstanceOf(SignedOutError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('asks for the settings of an address and unwraps them', async () => {
    const { api: client, fetchImpl } = api(Response.json({ setups: [{ kind: 'imap' }] }));
    expect(await client.discover('jan@example.pl')).toEqual([{ kind: 'imap' }]);
    expect(last(fetchImpl).url).toBe(`${BASE}/discovery?email=jan%40example.pl`);
  });

  it('adds accounts, starts the provider sign-in and changes credentials and names', async () => {
    const { api: client, fetchImpl } = api(
      Response.json({ id: 'x1', authorizationUrl: 'https://accounts.example/auth' }),
    );
    await client.addWithPassword({ kind: 'imap', email: 'a@b.pl', username: 'u', password: 'p' });
    expect(last(fetchImpl)).toMatchObject({ init: { method: 'POST' }, body: { kind: 'imap' } });
    expect(await client.startOAuth('google', 'a@gmail.com')).toBe('https://accounts.example/auth');
    expect(last(fetchImpl)).toMatchObject({
      url: `${BASE}/oauth/start`,
      body: { provider: 'google', loginHint: 'a@gmail.com' },
    });
    await client.startOAuth('microsoft');
    expect(last(fetchImpl).body).toEqual({ provider: 'microsoft' });
    await client.updatePassword('x1', 'nowe');
    expect(last(fetchImpl)).toMatchObject({ url: `${BASE}/x1/password`, init: { method: 'PUT' } });
    await client.rename('x1', 'Praca');
    expect(last(fetchImpl).body).toEqual({ displayName: 'Praca' });
  });

  it('reads folders and messages and acts on them', async () => {
    const { api: client, fetchImpl } = api(Response.json({ items: [], next: null }));
    await client.messages('x1', { folderId: 'INBOX', limit: 20, unreadOnly: true });
    expect(last(fetchImpl).url).toBe(`${BASE}/x1/messages?folderId=INBOX&limit=20&unreadOnly=true`);
    await client.message('x1', 'INBOX', 'a/b');
    expect(last(fetchImpl).url).toBe(`${BASE}/x1/messages/a%2Fb?folderId=INBOX`);
    await client.act('x1', 'INBOX', ['1'], { type: 'archive' });
    expect(last(fetchImpl).body).toEqual({ folderId: 'INBOX', ids: ['1'], action: { type: 'archive' } });
    await client.unified({ accounts: ['x1', 'x2'], limit: 25 });
    expect(last(fetchImpl).url).toBe(`${BASE}/unified?accounts=x1%2Cx2&limit=25`);
  });

  it('names the problem of a refusal and explains it to the person', async () => {
    const problem = (type: string, status: number) =>
      new Response(JSON.stringify({ type: `https://docs.danaco-nexus.pl/nexus-mail/problems/${type}` }), {
        status,
      });
    const { api: client } = api(problem('external-account/auth', 409));
    const error = await client.list().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ExternalApiError);
    expect((error as ExternalApiError).needsSignIn).toBe(true);
    expect(describeError(error).key).toBe('errors.externalReauth');
    const full = await api(problem('external-account-limit', 409))
      .api.list()
      .catch((caught: unknown) => caught);
    expect(describeError(full).key).toBe('errors.externalUnavailable');
    const gone = await api(new Response('', { status: 401 }))
      .api.list()
      .catch((caught: unknown) => caught);
    expect(describeError(gone)).toMatchObject({ key: 'errors.signedOut', signIn: true });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
