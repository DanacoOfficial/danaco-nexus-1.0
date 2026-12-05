// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/external-accounts/external-accounts-edge-cases.test.ts
// Responsibility:   Implements external-accounts-edge-cases.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  ConnectorError,
  CredentialVault,
  type Folder,
  googleProvider,
  type MailProvider,
  type OutgoingMessage,
  type ProviderDependencies,
  type StoredAccount,
  type StoredCredentials,
} from '@nexus-mail/mail-connectors';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import type { ExternalMailRuntime } from './runtime.js';

const KEY = randomBytes(32).toString('base64');
const OLD_KEY = randomBytes(32).toString('base64');
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

const inbox: Folder = { id: 'INBOX', name: 'Inbox', role: 'inbox', unread: 0, total: 0 };

function stub(overrides: Partial<MailProvider> = {}): MailProvider {
  return {
    folders: () => Promise.resolve([inbox]),
    messages: () => Promise.resolve({ items: [], next: null }),
    message: () => Promise.reject(new Error('not used')),
    act: () => Promise.resolve(),
    send: () => Promise.resolve(),
    close: () => Promise.resolve(),
    ...overrides,
  };
}

let h: Harness;
const api = () => request(h.app.getHttpServer());

async function start(
  overrides: Record<string, string> = {},
  runtime: Partial<ExternalMailRuntime> = {},
): Promise<void> {
  h = await createHarness(
    {
      CONNECTOR_KEK: KEY,
      GOOGLE_OAUTH_CLIENT_ID: 'google-client',
      MICROSOFT_OAUTH_CLIENT_ID: 'ms-client',
      ...overrides,
    },
    {
      exchangeCode: (provider) =>
        Promise.resolve({
          accessToken: 'access-1',
          refreshToken: 'refresh-1',
          expiresAt: 1,
          scope: 's',
          email: provider.id === 'google' ? undefined : 'ola@contoso.com',
        }),
      ...runtime,
    },
  );
}

afterEach(async () => {
  await h.app.close();
});

const imapAccount = {
  kind: 'imap',
  email: 'jan@example.pl',
  username: 'jan',
  password: 'tajne-haslo',
  imap: { host: 'imap.example.pl', port: 993, security: 'tls' },
  smtp: { host: 'smtp.example.pl', port: 465, security: 'tls' },
};

async function addImap(subject = 'u1', email = 'jan@example.pl'): Promise<string> {
  const response = await api()
    .post('/v1/me/external-accounts')
    .set(as(subject))
    .send({ ...imapAccount, email })
    .expect(201);
  return (response.body as { id: string }).id;
}

async function signIn(provider: 'google' | 'microsoft', expected: number, subject = 'u1') {
  const started = await api()
    .post('/v1/me/external-accounts/oauth/start')
    .set(as(subject))
    .send({ provider })
    .expect(200);
  const state = new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
  return api()
    .post('/v1/me/external-accounts/oauth/complete')
    .set(as(subject))
    .send({ state, code: 'code' })
    .expect(expected);
}

describe('the resealing job', () => {
  const seed = async (id: string, sealed: string, owner = 'u1') => {
    await h.pool.query(
      `INSERT INTO external_accounts (id, owner_subject, kind, email, display_name, settings, credentials)
       VALUES ($1, $2, 'imap', $3, $3, '{}', $4)`,
      [id, owner, `${id}@example.pl`, sealed],
    );
  };
  const run = () => api().post('/v1/external-accounts/maintenance/reseal').set(h.auth).expect(200);
  const credentialsOf = async (id: string) =>
    (
      await h.pool.query<{ credentials: string }>('SELECT credentials FROM external_accounts WHERE id = $1', [
        id,
      ])
    ).rows[0]?.credentials;

  it('does nothing without a master key', async () => {
    await start({ CONNECTOR_KEK: '' });
    expect((await run()).body).toEqual({ checked: 0, resealed: 0, failed: 0 });
  });

  it('seals again what an older key sealed and leaves current and unreadable values counted', async () => {
    await start({ CONNECTOR_KEK: `${KEY},${OLD_KEY}` });
    const oldVault = new CredentialVault([OLD_KEY]);
    const currentVault = new CredentialVault([KEY]);
    const [stale, fresh, broken] = [randomUUID(), randomUUID(), randomUUID()];
    await seed(stale, oldVault.seal(stale, '{"kind":"password","username":"a","password":"b"}'));
    await seed(fresh, currentVault.seal(fresh, '{"kind":"password","username":"a","password":"b"}'));
    const foreign = new CredentialVault([randomBytes(32).toString('base64')]);
    await seed(broken, foreign.seal(broken, '{}'));

    expect((await run()).body).toEqual({ checked: 3, resealed: 1, failed: 1 });

    const reopened = new CredentialVault([KEY]);
    expect(reopened.needsResealing(stale, (await credentialsOf(stale))!)).toBe(false);
    expect(reopened.open(stale, (await credentialsOf(stale))!)).toBe(
      '{"kind":"password","username":"a","password":"b"}',
    );
    expect((await run()).body).toEqual({ checked: 3, resealed: 0, failed: 1 });
  });

  it('leaves a value that another request replaced while it was being sealed again', async () => {
    class ConcurrentWriteVault extends CredentialVault {
      concurrentWrite: (() => Promise<unknown>) | null = null;
      override seal(accountId: string, plaintext: string): string {
        const sealed = super.seal(accountId, plaintext);
        void this.concurrentWrite?.();
        return sealed;
      }
    }
    const vault = new ConcurrentWriteVault([KEY, OLD_KEY]);
    await start({}, { vault });
    const id = randomUUID();
    await seed(
      id,
      new CredentialVault([OLD_KEY]).seal(id, '{"kind":"password","username":"a","password":"b"}'),
    );
    const newer = vault.seal(id, '{"kind":"password","username":"a","password":"refreshed"}');
    vault.concurrentWrite = () =>
      h.pool.query('UPDATE external_accounts SET credentials = $2 WHERE id = $1', [id, newer]);

    expect((await run()).body).toEqual({ checked: 1, resealed: 0, failed: 0 });
    expect(await credentialsOf(id)).toBe(newer);
  });

  it('walks through every page of accounts', async () => {
    await start();
    const vault = new CredentialVault([KEY]);
    for (let index = 0; index < 101; index += 1) {
      const id = randomUUID();
      await seed(id, vault.seal(id, '{}'));
    }
    expect((await run()).body).toEqual({ checked: 101, resealed: 0, failed: 0 });
  });
});

describe('checking and using an adapter', () => {
  it('checks a login through the folder list when the adapter cannot verify', async () => {
    const folders = vi.fn(() => Promise.resolve([inbox]));
    await start({}, { createProvider: () => stub({ folders }) });
    await addImap();
    expect(folders).toHaveBeenCalledOnce();
  });

  it('passes the host lookup and the clock to the adapter and keeps nothing during the check', async () => {
    const seen: { account: StoredAccount; dependencies: ProviderDependencies }[] = [];
    const lookup = vi.fn(() => Promise.resolve(['93.184.216.34']));
    await start(
      {},
      {
        lookup,
        createProvider: (account, dependencies) => {
          seen.push({ account, dependencies });
          return stub({ verify: () => Promise.resolve() });
        },
      },
    );
    const id = await addImap();
    const checking = seen[0]!;
    expect(checking.dependencies.lookup).toBe(lookup);
    await expect(checking.dependencies.persist(checking.account.credentials)).resolves.toBeUndefined();

    await api().get(`/v1/me/external-accounts/${id}/folders`).set(as('u1')).expect(200);
    const using = seen[1]!;
    expect(using.dependencies.lookup).toBe(lookup);
    expect(using.dependencies.now?.()).toBe(h.now.value.getTime());
  });

  it('stores the credentials an adapter refreshed and activates the account', async () => {
    let refreshed: StoredCredentials | null = null;
    await start(
      {},
      {
        createProvider: (_account, dependencies) =>
          stub({
            folders: async () => {
              if (refreshed) await dependencies.persist(refreshed);
              return [inbox];
            },
            verify: () => Promise.resolve(),
          }),
      },
    );
    const id = await addImap();
    refreshed = { kind: 'password', username: 'jan', password: 'rotated-by-adapter' };
    await api().get(`/v1/me/external-accounts/${id}/folders`).set(as('u1')).expect(200);
    const stored = await h.pool.query<{ credentials: string }>(
      'SELECT credentials FROM external_accounts WHERE id = $1',
      [id],
    );
    expect(JSON.parse(new CredentialVault([KEY]).open(id, stored.rows[0]!.credentials))).toEqual(refreshed);
  });

  it('sends with the display name of the account as the sender name and keeps names of recipients', async () => {
    const sent: OutgoingMessage[] = [];
    await start(
      {},
      {
        createProvider: () =>
          stub({
            verify: () => Promise.resolve(),
            send: (message) => {
              sent.push(message);
              return Promise.resolve();
            },
          }),
      },
    );
    const id = await addImap();
    const base = `/v1/me/external-accounts/${id}`;
    await api().put(`${base}/name`).set(as('u1')).send({ displayName: 'Jan Kowalski' }).expect(204);
    await api()
      .post(`${base}/send`)
      .set(as('u1'))
      .send({
        to: [{ name: 'Ala', email: 'ala@example.pl' }],
        cc: [{ name: 'Ola', email: 'ola@example.pl' }, { email: 'ewa@example.pl' }],
        bcc: [{ name: 'Ida', email: 'ida@example.pl' }, { email: 'jo@example.pl' }],
        subject: 'Temat',
        text: 'Treść',
      })
      .expect(204);
    expect(sent).toEqual([
      {
        from: { name: 'Jan Kowalski', email: 'jan@example.pl' },
        to: [{ name: 'Ala', email: 'ala@example.pl' }],
        cc: [{ name: 'Ola', email: 'ola@example.pl' }, { email: 'ewa@example.pl' }],
        bcc: [{ name: 'Ida', email: 'ida@example.pl' }, { email: 'jo@example.pl' }],
        subject: 'Temat',
        text: 'Treść',
      },
    ]);
  });
});

describe('signing in through the provider: failures', () => {
  it('refuses to finish when the provider was removed from the installation meanwhile', async () => {
    const oauth = { google: googleProvider('google-client', undefined), microsoft: null };
    await start({}, { oauth });
    const started = await api()
      .post('/v1/me/external-accounts/oauth/start')
      .set(as('u1'))
      .send({ provider: 'google' })
      .expect(200);
    const state = new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
    oauth.google = null as never;
    const response = await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state, code: 'code' })
      .expect(503);
    expect(response.body.type).toContain('provider-not-configured');
  });

  it('passes on the connector error of a code exchange that failed on the way to the provider', async () => {
    await start(
      {},
      {
        exchangeCode: () => Promise.reject(new ConnectorError('unreachable', 'The provider did not answer.')),
      },
    );
    const response = await signIn('google', 502);
    expect(response.body.type).toContain('external-account/unreachable');
  });

  it('gives the code exchange the clock of the service', async () => {
    let seen = 0;
    await start(
      {},
      {
        exchangeCode: (_provider, _grant, _fetch, now) => {
          seen = now?.() ?? 0;
          return Promise.resolve({
            accessToken: 'at',
            refreshToken: 'rt',
            expiresAt: 1,
            scope: 's',
            email: 'ola@contoso.com',
          });
        },
      },
    );
    await signIn('microsoft', 200);
    expect(seen).toBe(h.now.value.getTime());
  });

  it('asks Google who signed in and takes the address from the profile', async () => {
    const asked: { url: string; authorization: string | null }[] = [];
    await start(
      {},
      {
        fetch: (input, init) => {
          asked.push({
            url: String(input),
            authorization: new Headers(init?.headers).get('authorization'),
          });
          return Promise.resolve(new Response(JSON.stringify({ email: 'Ala@Gmail.com' }), { status: 200 }));
        },
      },
    );
    const added = await signIn('google', 200);
    expect(added.body).toMatchObject({ kind: 'gmail', email: 'ala@gmail.com' });
    expect(asked).toEqual([
      { url: 'https://openidconnect.googleapis.com/v1/userinfo', authorization: 'Bearer access-1' },
    ]);
  });

  it.each([
    ['answers with an error status', () => Promise.resolve(new Response('{}', { status: 401 }))],
    ['cannot be reached', () => Promise.reject(new Error('network down'))],
    [
      'answers without an address',
      () => Promise.resolve(new Response('{"email":"no-at-sign"}', { status: 200 })),
    ],
    ['answers with null', () => Promise.resolve(new Response('null', { status: 200 }))],
  ])('refuses the sign-in when the profile of the provider %s', async (_name, answer) => {
    await start({}, { fetch: answer });
    const response = await signIn('google', 502);
    expect(response.body.type).toContain('oauth-profile-unavailable');
    expect((await api().get('/v1/me/external-accounts').set(as('u1'))).body).toEqual([]);
  });
});

describe('the combined inbox: special accounts and queries', () => {
  it('reads the inbox of a Gmail account without looking up its folders', async () => {
    const folders = vi.fn(() => Promise.resolve([inbox]));
    const asked: unknown[] = [];
    await start(
      {},
      {
        fetch: () => Promise.resolve(new Response('{"email":"ala@gmail.com"}', { status: 200 })),
        createProvider: () =>
          stub({
            folders,
            messages: (query) => {
              asked.push(query);
              return Promise.resolve({ items: [], next: null });
            },
          }),
      },
    );
    await signIn('google', 200);
    const page = await api()
      .get('/v1/me/external-accounts/unified?search=umowa&unreadOnly=true&limit=5')
      .set(as('u1'))
      .expect(200);
    expect(page.body).toEqual({ items: [], next: null, failed: [] });
    expect(folders).not.toHaveBeenCalled();
    expect(asked).toEqual([{ folderId: 'INBOX', limit: 5, unreadOnly: true, search: 'umowa' }]);
  });

  it('reports an account without an inbox and an unexpected failure as other', async () => {
    const ids: string[] = [];
    await start(
      {},
      {
        createProvider: (account) => {
          const order = ids.indexOf(account.id);
          return stub({
            verify: () => Promise.resolve(),
            folders: () => Promise.resolve(order === 0 ? [{ ...inbox, id: 'Sent', role: 'sent' }] : [inbox]),
            messages: () => Promise.reject(new Error('adapter bug')),
          });
        },
      },
    );
    ids.push(await addImap('u1', 'a@example.pl'), await addImap('u1', 'b@example.pl'));
    const page = await api().get('/v1/me/external-accounts/unified').set(as('u1')).expect(200);
    expect(page.body.items).toEqual([]);
    expect(page.body.failed).toEqual(
      expect.arrayContaining([
        { accountId: ids[0], reason: 'other' },
        { accountId: ids[1], reason: 'other' },
      ]),
    );
    expect(page.body.failed).toHaveLength(2);
  });

  it('ignores cursor entries that are neither a cursor nor the end marker', async () => {
    const seenCursors: (string | undefined)[] = [];
    await start(
      {},
      {
        createProvider: () =>
          stub({
            verify: () => Promise.resolve(),
            messages: (query) => {
              seenCursors.push(query.cursor);
              return Promise.resolve({ items: [], next: null });
            },
          }),
      },
    );
    const id = await addImap();
    const cursor = Buffer.from(JSON.stringify({ [id]: 42, other: 'x' })).toString('base64url');
    await api().get(`/v1/me/external-accounts/unified?cursor=${cursor}`).set(as('u1')).expect(200);
    expect(seenCursors).toEqual([undefined]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
