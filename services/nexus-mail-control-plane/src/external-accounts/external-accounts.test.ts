// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/external-accounts/external-accounts.test.ts
// Responsibility:   Implements external-accounts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  ConnectorError,
  type Folder,
  googleProvider,
  type MailProvider,
  type MessageSummary,
  microsoftProvider,
  type StoredAccount,
} from '@nexus-mail/mail-connectors';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import type { ExternalMailRuntime } from './runtime.js';

const KEY = randomBytes(32).toString('base64');
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

const summary = (id: string, receivedAt: string, folderId = 'INBOX'): MessageSummary => ({
  id,
  folderId,
  subject: `Temat ${id}`,
  from: { email: 'ala@example.pl' },
  to: [],
  receivedAt,
  snippet: '',
  unread: true,
  flagged: false,
  hasAttachments: false,
});

class FakeProvider implements MailProvider {
  static readonly acted: { folderId: string; ids: readonly string[]; type: string }[] = [];
  static readonly sent: { subject: string; from: string }[] = [];
  static failures = new Map<string, ConnectorError>();
  static pages = new Map<string, MessageSummary[][]>();
  static verified: string[] = [];
  static folderLookups = 0;
  closed = false;

  constructor(private readonly account: StoredAccount) {}

  private check(): void {
    const failure = FakeProvider.failures.get(this.account.id);
    if (failure) throw failure;
  }

  verify(): Promise<void> {
    FakeProvider.verified.push(this.account.id);
    this.check();
    return Promise.resolve();
  }

  folders(): Promise<Folder[]> {
    FakeProvider.folderLookups += 1;
    this.check();
    return Promise.resolve([
      { id: 'INBOX', name: 'Inbox', role: 'inbox', unread: 1, total: 2 },
      { id: 'Sent', name: 'Sent', role: 'sent', unread: 0, total: 1 },
    ]);
  }

  messages(query: { cursor?: string | undefined }) {
    this.check();
    const pages = FakeProvider.pages.get(this.account.id) ?? [[]];
    const index = query.cursor ? Number(query.cursor) : 0;
    return Promise.resolve({
      items: pages[index] ?? [],
      next: index + 1 < pages.length ? String(index + 1) : null,
    });
  }

  message(folderId: string, id: string) {
    this.check();
    return Promise.resolve({
      ...summary(id, '2026-10-11T08:00:00Z', folderId),
      cc: [],
      messageId: null,
      text: 'Treść',
      html: null,
      attachments: [],
    });
  }

  act(folderId: string, ids: readonly string[], action: { type: string }): Promise<void> {
    this.check();
    FakeProvider.acted.push({ folderId, ids, type: action.type });
    return Promise.resolve();
  }

  send(message: { subject: string; from: { email: string; name?: string } }): Promise<void> {
    this.check();
    FakeProvider.sent.push({ subject: message.subject, from: message.from.email });
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closed = true;
    return Promise.resolve();
  }
}

let h: Harness;
const api = () => request(h.app.getHttpServer());

async function start(
  overrides: Record<string, string> = {},
  runtime: Partial<ExternalMailRuntime> = {},
): Promise<void> {
  FakeProvider.failures = new Map();
  FakeProvider.pages = new Map();
  FakeProvider.verified = [];
  FakeProvider.folderLookups = 0;
  FakeProvider.acted.length = 0;
  FakeProvider.sent.length = 0;
  h = await createHarness(
    {
      CONNECTOR_KEK: KEY,
      GOOGLE_OAUTH_CLIENT_ID: 'google-client',
      MICROSOFT_OAUTH_CLIENT_ID: 'ms-client',
      ...overrides,
    },
    {
      createProvider: (account) => new FakeProvider(account),
      discover: () =>
        Promise.resolve([
          {
            source: 'known',
            confidence: 'high',
            kind: 'imap',
            imap: { host: 'imap.example.pl', port: 993, security: 'tls' },
            smtp: null,
            usernameIsAddress: true,
          },
        ]),
      exchangeCode: (provider) =>
        Promise.resolve({
          accessToken: 'at',
          refreshToken: 'rt',
          expiresAt: 1,
          scope: 's',
          email: provider.id === 'google' ? 'Ala@Gmail.com' : undefined,
        }),
      fetch: () => Promise.resolve(new Response(JSON.stringify({ mail: 'ala@contoso.com' }), { status: 200 })),
      ...runtime,
    },
  );
}

afterEach(async () => {
  await h.app.close();
});

const imapAccount = {
  kind: 'imap',
  email: 'Jan@Example.PL',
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

describe('availability', () => {
  it('reports what this installation can offer', async () => {
    await start({ GOOGLE_OAUTH_CLIENT_ID: '', MICROSOFT_OAUTH_CLIENT_ID: 'ms' });
    const response = await api().get('/v1/me/external-accounts/capabilities').set(as('u1')).expect(200);
    expect(response.body).toEqual({
      enabled: true,
      maxAccounts: 10,
      providers: { imap: true, ews: true, gmail: false, microsoft: true },
    });
  });

  it('is off without a master key and says so', async () => {
    await start({ CONNECTOR_KEK: '' });
    expect((await api().get('/v1/me/external-accounts/capabilities').set(as('u1'))).body).toMatchObject({
      enabled: false,
    });
    const refused = await api().post('/v1/me/external-accounts').set(as('u1')).send(imapAccount).expect(503);
    expect(refused.body.type).toContain('external-accounts-unavailable');
  });

  it('requires a Nexus Mail token', async () => {
    await start();
    await api().get('/v1/me/external-accounts').expect(401);
    await api()
      .get('/v1/me/external-accounts')
      .set({ authorization: `Bearer ${userToken('u1', 'nexus.other')}` })
      .expect(401);
  });
});

describe('adding accounts with a password', () => {
  it('checks the login, stores the credentials sealed and lists the account', async () => {
    await start();
    const id = await addImap();
    expect(FakeProvider.verified).toEqual([id]);
    const stored = await h.pool.query<{ credentials: string; email: string }>(
      'SELECT credentials, email FROM external_accounts',
    );
    expect(stored.rows[0]?.credentials).not.toContain('tajne-haslo');
    expect(stored.rows[0]?.email).toBe('jan@example.pl');
    const listed = await api().get('/v1/me/external-accounts').set(as('u1')).expect(200);
    expect(listed.body).toEqual([
      { id, kind: 'imap', email: 'jan@example.pl', displayName: 'jan@example.pl', status: 'active' },
    ]);
    expect(JSON.stringify(listed.body)).not.toContain('tajne');
    const audit = await h.pool.query<{ action: string }>(
      "SELECT action FROM audit_log WHERE action LIKE 'external-account%'",
    );
    expect(audit.rows.map((row) => row.action)).toEqual(['external-account.add']);
  });

  it('adds an Exchange server account', async () => {
    await start();
    const response = await api()
      .post('/v1/me/external-accounts')
      .set(as('u1'))
      .send({
        kind: 'ews',
        email: 'jan@contoso.pl',
        username: 'CONTOSO\\jan',
        password: 'x',
        url: 'https://mail.contoso.pl/EWS/Exchange.asmx',
        displayName: 'Praca',
      })
      .expect(201);
    expect(response.body).toMatchObject({ kind: 'ews', displayName: 'Praca' });
  });

  it('does not save an account whose login fails', async () => {
    await start(
      {},
      {
        createProvider: () =>
          ({
            verify: () => Promise.reject(new ConnectorError('auth', 'The server refused the login.')),
            close: () => Promise.resolve(),
          }) as unknown as MailProvider,
      },
    );
    const response = await api().post('/v1/me/external-accounts').set(as('u1')).send(imapAccount).expect(409);
    expect(response.body.type).toContain('external-account/auth');
    expect((await api().get('/v1/me/external-accounts').set(as('u1'))).body).toEqual([]);
  });

  it('refuses duplicates, invalid input and accounts over the limit', async () => {
    await start({ EXTERNAL_ACCOUNTS_MAX: '2' });
    await addImap('u1', 'a@example.pl');
    await api()
      .post('/v1/me/external-accounts')
      .set(as('u1'))
      .send({ ...imapAccount, email: 'a@example.pl' })
      .expect(409);
    await addImap('u1', 'b@example.pl');
    const limit = await api()
      .post('/v1/me/external-accounts')
      .set(as('u1'))
      .send({ ...imapAccount, email: 'c@example.pl' })
      .expect(409);
    expect(limit.body.type).toContain('external-account-limit');
    await api()
      .post('/v1/me/external-accounts')
      .set(as('u2'))
      .send({ ...imapAccount, imap: { host: 'x', port: 143, security: 'none' } })
      .expect(400);
    await api()
      .post('/v1/me/external-accounts')
      .set(as('u2'))
      .send({ kind: 'ews', email: 'a@b.pl', username: 'u', password: 'p', url: 'http://plain' })
      .expect(400);
  });

  it('keeps accounts private to their owner', async () => {
    await start();
    const id = await addImap('u1');
    expect((await api().get('/v1/me/external-accounts').set(as('u2'))).body).toEqual([]);
    await api().get(`/v1/me/external-accounts/${id}/folders`).set(as('u2')).expect(404);
    await api().delete(`/v1/me/external-accounts/${id}`).set(as('u2')).expect(404);
    await api().delete(`/v1/me/external-accounts/${id}`).set(as('u1')).expect(204);
    await api().delete(`/v1/me/external-accounts/${id}`).set(as('u1')).expect(404);
  });

  it('changes the password after checking it and the display name', async () => {
    await start();
    const id = await addImap();
    const updated = await api()
      .put(`/v1/me/external-accounts/${id}/password`)
      .set(as('u1'))
      .send({ password: 'nowe' })
      .expect(200);
    expect(updated.body.status).toBe('active');
    expect(FakeProvider.verified).toHaveLength(2);
    await api()
      .put(`/v1/me/external-accounts/${id}/name`)
      .set(as('u1'))
      .send({ displayName: 'Dom' })
      .expect(204);
    expect((await api().get('/v1/me/external-accounts').set(as('u1'))).body[0].displayName).toBe('Dom');
    await api()
      .put('/v1/me/external-accounts/3f2b8c9e-7d1a-4c5e-9b0a-1a2b3c4d5e6f/name')
      .set(as('u1'))
      .send({ displayName: 'x' })
      .expect(404);
  });

  it('refuses a password change on a provider sign-in', async () => {
    await start();
    const started = await api()
      .post('/v1/me/external-accounts/oauth/start')
      .set(as('u1'))
      .send({ provider: 'google' })
      .expect(200);
    const state = new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
    const added = await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state, code: 'code' })
      .expect(200);
    const refused = await api()
      .put(`/v1/me/external-accounts/${added.body.id as string}/password`)
      .set(as('u1'))
      .send({ password: 'x' })
      .expect(422);
    expect(refused.body.type).toContain('external-account-no-password');
  });
});

describe('signing in through the provider', () => {
  it('starts with PKCE and finishes once, creating a Gmail account', async () => {
    await start();
    const started = await api()
      .post('/v1/me/external-accounts/oauth/start')
      .set(as('u1'))
      .send({ provider: 'google', loginHint: 'ala@gmail.com' })
      .expect(200);
    const url = new URL(started.body.authorizationUrl as string);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('redirect_uri')).toBe('https://mail.example.com/auth/external/callback');
    const state = url.searchParams.get('state')!;
    const pending = await h.pool.query<{ verifier: string }>('SELECT verifier FROM external_oauth_requests');
    expect(pending.rows[0]?.verifier.startsWith('v1.')).toBe(true);

    const added = await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state, code: 'code' })
      .expect(200);
    expect(added.body).toMatchObject({ kind: 'gmail', email: 'ala@gmail.com', status: 'active' });
    const sealed = await h.pool.query<{ credentials: string }>('SELECT credentials FROM external_accounts');
    expect(sealed.rows[0]?.credentials).not.toContain('"rt"');
    await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state, code: 'code' })
      .expect(400);
  });

  it('asks Microsoft for the address when the ID token has none', async () => {
    await start();
    const started = await api()
      .post('/v1/me/external-accounts/oauth/start')
      .set(as('u1'))
      .send({ provider: 'microsoft' })
      .expect(200);
    const state = new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
    const added = await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state, code: 'code' })
      .expect(200);
    expect(added.body).toMatchObject({ kind: 'microsoft', email: 'ala@contoso.com' });
  });

  it('renews the sign-in of an account that already exists', async () => {
    await start();
    const sign = async () => {
      const started = await api()
        .post('/v1/me/external-accounts/oauth/start')
        .set(as('u1'))
        .send({ provider: 'google' })
        .expect(200);
      const state = new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
      return api()
        .post('/v1/me/external-accounts/oauth/complete')
        .set(as('u1'))
        .send({ state, code: 'code' })
        .expect(200);
    };
    const first = await sign();
    await h.pool.query("UPDATE external_accounts SET status = 'reauth_required'");
    const second = await sign();
    expect(second.body).toMatchObject({ id: first.body.id, status: 'active' });
    expect((await api().get('/v1/me/external-accounts').set(as('u1'))).body).toHaveLength(1);
  });

  it('rejects another person’s state, an expired request and a cancelled one', async () => {
    await start();
    const begin = async () => {
      const started = await api()
        .post('/v1/me/external-accounts/oauth/start')
        .set(as('u1'))
        .send({ provider: 'google' })
        .expect(200);
      return new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
    };
    const stolen = await begin();
    await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u2'))
      .send({ state: stolen, code: 'c' })
      .expect(400);
    const expired = await begin();
    h.now.value = new Date(h.now.value.getTime() + 11 * 60 * 1000);
    await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state: expired, code: 'c' })
      .expect(400);
    h.now.value = new Date('2026-09-15T10:00:00Z');
    const cancelled = await begin();
    await api()
      .post('/v1/me/external-accounts/oauth/cancel')
      .set(as('u1'))
      .send({ state: cancelled })
      .expect(204);
    await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state: cancelled, code: 'c' })
      .expect(400);
    const foreign = await begin();
    await api()
      .post('/v1/me/external-accounts/oauth/cancel')
      .set(as('u2'))
      .send({ state: foreign })
      .expect(204);
    await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state: foreign, code: 'c' })
      .expect(200);
  });

  it('says clearly when the provider application is not set up', async () => {
    await start({ GOOGLE_OAUTH_CLIENT_ID: '' });
    const response = await api()
      .post('/v1/me/external-accounts/oauth/start')
      .set(as('u1'))
      .send({ provider: 'google' })
      .expect(503);
    expect(response.body.type).toContain('provider-not-configured');
  });

  it('turns a refused code or a missing refresh token into a clear failure', async () => {
    await start({}, { exchangeCode: () => Promise.reject(new Error('refused')) });
    let started = await api()
      .post('/v1/me/external-accounts/oauth/start')
      .set(as('u1'))
      .send({ provider: 'google' })
      .expect(200);
    let state = new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
    await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state, code: 'c' })
      .expect(422);
    await h.app.close();
    await start(
      {},
      {
        exchangeCode: () =>
          Promise.resolve({
            accessToken: 'at',
            refreshToken: undefined,
            expiresAt: 1,
            scope: 's',
            email: 'a@gmail.com',
          }),
      },
    );
    started = await api()
      .post('/v1/me/external-accounts/oauth/start')
      .set(as('u1'))
      .send({ provider: 'google' })
      .expect(200);
    state = new URL(started.body.authorizationUrl as string).searchParams.get('state')!;
    const response = await api()
      .post('/v1/me/external-accounts/oauth/complete')
      .set(as('u1'))
      .send({ state, code: 'c' })
      .expect(422);
    expect(response.body.type).toContain('oauth-no-refresh-token');
  });
});

describe('reading and acting on mail', () => {
  it('serves folders, messages, a message, actions and sending through the adapter', async () => {
    await start();
    const id = await addImap();
    FakeProvider.pages.set(id, [[summary('1', '2026-10-11T08:00:00Z')]]);
    const base = `/v1/me/external-accounts/${id}`;
    expect((await api().get(`${base}/folders`).set(as('u1')).expect(200)).body).toHaveLength(2);
    const page = await api()
      .get(`${base}/messages?folderId=INBOX&limit=10&unreadOnly=true&search=umowa`)
      .set(as('u1'))
      .expect(200);
    expect(page.body.items[0].id).toBe('1');
    const detail = await api().get(`${base}/messages/1?folderId=INBOX`).set(as('u1')).expect(200);
    expect(detail.body.text).toBe('Treść');
    await api()
      .post(`${base}/actions`)
      .set(as('u1'))
      .send({ folderId: 'INBOX', ids: ['1'], action: { type: 'move', folderId: 'Sent' } })
      .expect(204);
    expect(FakeProvider.acted).toEqual([{ folderId: 'INBOX', ids: ['1'], type: 'move' }]);
    await api()
      .post(`${base}/send`)
      .set(as('u1'))
      .send({
        to: [{ email: 'a@b.pl' }],
        subject: 'Cześć',
        text: 'x',
        html: '<p>x</p>',
        inReplyTo: '<i@b>',
        references: ['<i@b>'],
      })
      .expect(204);
    expect(FakeProvider.sent).toEqual([{ subject: 'Cześć', from: 'jan@example.pl' }]);
    await api().get(`${base}/messages`).set(as('u1')).expect(400);
    await api()
      .post(`${base}/actions`)
      .set(as('u1'))
      .send({ folderId: 'INBOX', ids: [], action: { type: 'trash' } })
      .expect(400);
  });

  it('marks an account for re-authorization after a refused login and then fails fast', async () => {
    await start();
    const id = await addImap();
    FakeProvider.failures.set(id, new ConnectorError('auth', 'The server refused the login.'));
    const failed = await api().get(`/v1/me/external-accounts/${id}/folders`).set(as('u1')).expect(409);
    expect(failed.body.type).toContain('external-account/auth');
    expect((await api().get('/v1/me/external-accounts').set(as('u1'))).body[0].status).toBe(
      'reauth_required',
    );
    FakeProvider.failures.clear();
    await api().get(`/v1/me/external-accounts/${id}/folders`).set(as('u1')).expect(409);
    await api()
      .put(`/v1/me/external-accounts/${id}/password`)
      .set(as('u1'))
      .send({ password: 'nowe' })
      .expect(200);
    await api().get(`/v1/me/external-accounts/${id}/folders`).set(as('u1')).expect(200);
  });

  it.each([
    ['unreachable', 502],
    ['rate-limited', 429],
    ['not-found', 404],
    ['unsupported', 422],
    ['protocol', 502],
    ['forbidden-host', 422],
    ['not-configured', 503],
  ] as const)('maps %s to HTTP %i', async (code, status) => {
    await start();
    const id = await addImap();
    FakeProvider.failures.set(id, new ConnectorError(code, 'x'));
    const response = await api().get(`/v1/me/external-accounts/${id}/folders`).set(as('u1')).expect(status);
    expect(response.body.type).toContain(`external-account/${code}`);
  });
});

describe('combined inbox', () => {
  async function twoAccounts(): Promise<[string, string]> {
    const first = await addImap('u1', 'a@example.pl');
    const second = await addImap('u1', 'b@example.pl');
    FakeProvider.pages.set(first, [
      [summary('a1', '2026-10-11T10:00:00Z'), summary('a2', '2026-10-11T08:00:00Z')],
      [summary('a3', '2026-10-10T08:00:00Z')],
    ]);
    FakeProvider.pages.set(second, [[summary('b1', '2026-10-11T09:00:00Z')]]);
    return [first, second];
  }

  it('merges accounts newest first and pages every account from its own cursor', async () => {
    await start();
    const [first, second] = await twoAccounts();
    const page = await api().get('/v1/me/external-accounts/unified?limit=2').set(as('u1')).expect(200);
    expect(page.body.items.map((item: { id: string }) => item.id)).toEqual(['a1', 'b1', 'a2']);
    expect(page.body.items[1].accountId).toBe(second);
    expect(page.body.failed).toEqual([]);
    expect(page.body.next).not.toBeNull();
    const more = await api()
      .get(`/v1/me/external-accounts/unified?limit=2&cursor=${page.body.next as string}`)
      .set(as('u1'))
      .expect(200);
    expect(more.body.items.map((item: { id: string }) => item.id)).toEqual(['a3']);
    expect(more.body.next).toBeNull();
    const only = await api()
      .get(`/v1/me/external-accounts/unified?accounts=${first}`)
      .set(as('u1'))
      .expect(200);
    expect(only.body.items.map((item: { id: string }) => item.id)).toEqual(['a1', 'a2']);
  });

  it('reports an account that fails without hiding the others', async () => {
    await start();
    const [first, second] = await twoAccounts();
    FakeProvider.failures.set(first, new ConnectorError('auth', 'x'));
    const page = await api().get('/v1/me/external-accounts/unified').set(as('u1')).expect(200);
    expect(page.body.items.map((item: { id: string }) => item.id)).toEqual(['b1']);
    expect(page.body.failed).toEqual([{ accountId: first, reason: 'auth' }]);
    FakeProvider.failures.clear();
    FakeProvider.failures.set(second, new ConnectorError('unreachable', 'x'));
    const again = await api().get('/v1/me/external-accounts/unified').set(as('u1')).expect(200);
    expect(again.body.failed).toEqual([
      { accountId: first, reason: 'auth' },
      { accountId: second, reason: 'unreachable' },
    ]);
    FakeProvider.failures.clear();
    FakeProvider.failures.set(second, new ConnectorError('protocol', 'x'));
    await h.pool.query("UPDATE external_accounts SET status = 'active'");
    const other = await api().get('/v1/me/external-accounts/unified').set(as('u1')).expect(200);
    expect(other.body.failed).toEqual([{ accountId: second, reason: 'other' }]);
  });

  it('rejects a damaged cursor and runs actions grouped by account', async () => {
    await start();
    const [first, second] = await twoAccounts();
    await api().get('/v1/me/external-accounts/unified?cursor=%25%25').set(as('u1')).expect(400);
    await api()
      .get(`/v1/me/external-accounts/unified?cursor=${Buffer.from('[1]').toString('base64url')}`)
      .set(as('u1'))
      .expect(400);
    await api()
      .post('/v1/me/external-accounts/unified/actions')
      .set(as('u1'))
      .send({
        items: [
          { accountId: first, folderId: 'INBOX', id: 'a1' },
          { accountId: first, folderId: 'INBOX', id: 'a2' },
          { accountId: second, folderId: 'INBOX', id: 'b1' },
        ],
        action: { type: 'mark-read' },
      })
      .expect(204);
    expect(FakeProvider.acted).toEqual([
      { folderId: 'INBOX', ids: ['a1', 'a2'], type: 'mark-read' },
      { folderId: 'INBOX', ids: ['b1'], type: 'mark-read' },
    ]);
    await api()
      .post('/v1/me/external-accounts/unified/actions')
      .set(as('u2'))
      .send({ items: [{ accountId: first, folderId: 'INBOX', id: 'a1' }], action: { type: 'trash' } })
      .expect(404);
  });

  it('looks up folders only once for a while', async () => {
    await start();
    await twoAccounts();
    await api().get('/v1/me/external-accounts/unified').set(as('u1')).expect(200);
    await api().get('/v1/me/external-accounts/unified').set(as('u1')).expect(200);
    expect(FakeProvider.folderLookups).toBe(2);
  });
});

describe('discovery', () => {
  it('returns the settings found and limits how often a person may ask', async () => {
    await start();
    const found = await api()
      .get('/v1/me/external-accounts/discovery?email=jan@example.pl')
      .set(as('u1'))
      .expect(200);
    expect(found.body.setups[0]).toMatchObject({ kind: 'imap', imap: { host: 'imap.example.pl' } });
    for (let call = 1; call < 20; call += 1) {
      await api().get('/v1/me/external-accounts/discovery?email=jan@example.pl').set(as('u1')).expect(200);
    }
    const limited = await api()
      .get('/v1/me/external-accounts/discovery?email=jan@example.pl')
      .set(as('u1'))
      .expect(429);
    expect(limited.body.title).toBe('Too Many Requests');
    await api().get('/v1/me/external-accounts/discovery?email=jan@example.pl').set(as('u2')).expect(200);
    h.now.value = new Date(h.now.value.getTime() + 61_000);
    await api().get('/v1/me/external-accounts/discovery?email=jan@example.pl').set(as('u1')).expect(200);
    await api().get('/v1/me/external-accounts/discovery?email=nie-adres').set(as('u1')).expect(400);
  });
});

describe('lifecycle', () => {
  it('drops the accounts of a person Nexus Home no longer knows', async () => {
    await start();
    await addImap('gone');
    h.home.deleted.add('gone');
    const run = await api().post('/v1/mailboxes/maintenance/sync-accounts').set(h.auth).expect(200);
    expect(run.body).toMatchObject({ checked: 1 });
    const left = await h.pool.query('SELECT id FROM external_accounts');
    expect(left.rows).toEqual([]);
  });

  it('builds both OAuth applications from configuration', () => {
    expect(googleProvider('g', undefined).id).toBe('google');
    expect(microsoftProvider('m', 's', 't').tokenUrl).toContain('/t/oauth2/v2.0/token');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
