import { createHash, randomBytes } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { runMigrations } from '../../src/database/migrate';
import { DATABASE, type Database } from '../../src/database/db';
import { accounts, signingKeys, syncEntities, syncStores } from '../../src/database/schema';
import {
  KEY_GRACE_MS,
  KEY_LIFETIME_MS,
  KEY_PREPUBLISH_MS,
  SigningKeysService,
} from '../../src/keys/signing-keys.service';
import { VirtualAuthenticator } from '../support/authenticator';
import { TestGithub, TestOidcProvider } from '../support/identity-providers';
import { ORIGIN, PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

let t: TestApp;
const idp = new TestOidcProvider('google-client', 'google-secret');
const github = new TestGithub();
const PASSWORD = 'correct horse battery staple';
const location = (res: { headers: Record<string, unknown> }) =>
  new URL(String(res.headers.location));

beforeAll(async () => {
  await Promise.all([idp.start(), github.start()]);
  t = await startApp({
    OIDC_GOOGLE_CLIENT_ID: 'google-client',
    OIDC_GOOGLE_CLIENT_SECRET: 'google-secret',
    OIDC_GOOGLE_ISSUER: idp.url,
    OIDC_MICROSOFT_CLIENT_ID: 'ms-client',
    OIDC_MICROSOFT_CLIENT_SECRET: 'ms-secret',
    OIDC_MICROSOFT_ISSUER: 'http://127.0.0.1:9/unreachable',
    // Apple shares the test provider (same client registration) to exercise form_post handling.
    OIDC_APPLE_CLIENT_ID: 'google-client',
    OIDC_APPLE_CLIENT_SECRET: 'google-secret',
    OIDC_APPLE_ISSUER: idp.url,
    OAUTH_GITHUB_CLIENT_ID: 'gh',
    OAUTH_GITHUB_CLIENT_SECRET: 'gh-secret',
    GITHUB_OAUTH_BASE: github.url,
    GITHUB_API_BASE: github.url,
  });
});
afterAll(async () => {
  await t.close();
  await Promise.all([idp.stop(), github.stop()]);
});

const db = () => t.app.get<Database>(DATABASE);

async function signedIn(email = uniqueEmail()) {
  const client = new PortalClient(t.app);
  await client.request('POST', '/v1/auth/register', {
    email,
    password: PASSWORD,
    displayName: 'Edge Case',
  });
  await client.request('POST', '/v1/auth/verify-email', { token: t.mailbox.token(email) });
  const login = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
  return { client, email, accountId: login.json.accountId as string };
}

describe('database and keys', () => {
  it('applies migrations idempotently', async () => {
    await expect(runMigrations(inject('postgresUrl'))).resolves.toBeUndefined();
  });

  it('pre-publishes the next signing key, switches to it and retires the old one', async () => {
    // Other test files share the key table, so the timeline is derived from the stored keys.
    const keys = t.app.get(SigningKeysService);
    const newest = async () =>
      (await db().select().from(signingKeys).orderBy(desc(signingKeys.activatesAt)).limit(1))[0]!;
    const setNow = (ms: number) => (t.clock.offsetMs = ms - Date.now());
    const previous = await newest();
    setNow(previous.activatesAt.getTime() + KEY_LIFETIME_MS - KEY_PREPUBLISH_MS + 1000);
    const { client } = await signedIn();
    await keys.rotateIfDue();
    const next = await newest();
    expect(next.kid).not.toBe(previous.kid);
    keys.invalidate();
    expect((await keys.jwks()).keys.map((k) => k.kid)).toEqual(
      expect.arrayContaining([previous.kid, next.kid]),
    );
    setNow(next.activatesAt.getTime() + 1000);
    keys.invalidate();
    await client.request('POST', '/v1/auth/refresh');
    const header = JSON.parse(
      Buffer.from(client.accessToken!.split('.')[0]!, 'base64url').toString(),
    );
    expect(header.kid).toBe(next.kid);
    expect((await client.request('GET', '/v1/me')).status).toBe(200);
    setNow(next.activatesAt.getTime() + KEY_GRACE_MS + 1000);
    keys.invalidate();
    expect((await keys.jwks()).keys.map((k) => k.kid)).not.toContain(previous.kid);
  });
});

describe('account edge cases', () => {
  it('unlocks a locked account through password reset', async () => {
    const { email } = await signedIn();
    const client = new PortalClient(t.app);
    for (let i = 0; i < 5; i += 1)
      await client.request('POST', '/v1/auth/login', { email, password: 'bad password!!' });
    await db().update(accounts).set({ status: 'locked' }).where(eq(accounts.email, email));
    await client.request('POST', '/v1/auth/password/forgot', { email });
    await client.request('POST', '/v1/auth/password/reset', {
      token: t.mailbox.token(email),
      password: 'recovered passphrase 7',
    });
    const login = await client.request('POST', '/v1/auth/login', {
      email,
      password: 'recovered passphrase 7',
    });
    expect(login.json.status).toBe('authenticated');
    expect((await client.request('GET', '/v1/me')).json.status).toBe('active');
  });

  it('sets a first password for a password-less account without the current one', async () => {
    const { client, email } = await signedIn();
    await db().update(accounts).set({ passwordHash: null }).where(eq(accounts.email, email));
    expect(
      (await client.request('POST', '/v1/me/password', { newPassword: 'first real passphrase' }))
        .status,
    ).toBe(204);
  });

  it('skips reset e-mails for accounts pending deletion and reports unknown avatars', async () => {
    const { client, email } = await signedIn();
    await client.request('POST', '/v1/me/deletion', { password: PASSWORD });
    const sent = t.mailbox.messages.length;
    await client.request('POST', '/v1/auth/password/forgot', { email });
    expect(t.mailbox.messages.length).toBe(sent);
    expect(
      (await client.request('GET', '/v1/avatars/00000000-0000-7000-8000-000000000000')).json.detail,
    ).toBe('Account does not exist');
  });

  it('refuses a second TOTP confirmation and TOTP codes for accounts without TOTP', async () => {
    const { client, email } = await signedIn();
    const setup = await client.request('POST', '/v1/me/mfa/totp/setup');
    const { TOTP, Secret } = await import('otpauth');
    const totp = new TOTP({ secret: Secret.fromBase32(setup.json.secret) });
    await client.request('POST', '/v1/me/mfa/totp/confirm', {
      code: totp.generate({ timestamp: t.clock.now().getTime() }),
    });
    expect(
      (await client.request('POST', '/v1/me/mfa/totp/confirm', { code: '123456' })).json.code,
    ).toBe('totp_already_enabled');

    const passkeyOnly = await signedIn();
    const device = new VirtualAuthenticator('account.nexus.test', ORIGIN);
    const options = await passkeyOnly.client.request('POST', '/v1/me/passkeys/options');
    await passkeyOnly.client.request('POST', '/v1/me/passkeys', {
      handle: options.json.handle,
      name: 'Key',
      response: device.create(options.json.options),
    });
    const second = await passkeyOnly.client.request('POST', '/v1/me/passkeys/options');
    expect(second.json.options.excludeCredentials).toHaveLength(1);
    const login = new PortalClient(t.app);
    const first = await login.request('POST', '/v1/auth/login', {
      email: passkeyOnly.email,
      password: PASSWORD,
    });
    expect(
      (
        await login.request('POST', '/v1/auth/mfa/verify', {
          challengeId: first.json.challengeId,
          method: 'totp',
          code: '123456',
        })
      ).json.code,
    ).toBe('invalid_mfa_code');
    expect(email).toBeTruthy();
  });

  it('rejects passkey assertions with a broken signature', async () => {
    const { client } = await signedIn();
    const device = new VirtualAuthenticator('account.nexus.test', ORIGIN);
    const options = await client.request('POST', '/v1/me/passkeys/options');
    await client.request('POST', '/v1/me/passkeys', {
      handle: options.json.handle,
      name: 'Key',
      response: device.create(options.json.options),
    });
    const anonymous = new PortalClient(t.app);
    const login = await anonymous.request('POST', '/v1/auth/passkeys/options');
    const assertion = device.get(login.json.options);
    assertion.response.signature = Buffer.from(randomBytes(70)).toString('base64url');
    expect(
      (
        await anonymous.request('POST', '/v1/auth/passkeys/verify', {
          handle: login.json.handle,
          response: assertion,
        })
      ).json.code,
    ).toBe('webauthn_verification_failed');
  });

  it('removes a browser device together with its sessions', async () => {
    const { client } = await signedIn();
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const params = new URLSearchParams({
      client_id: 'nexus-browser',
      redirect_uri: `${ORIGIN}/browser-signin/complete`,
      response_type: 'code',
      state: 'state-123456',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      device_name: 'Laptop',
    });
    const code = location(
      await client.request('GET', `/oauth2/authorize?${params}`),
    ).searchParams.get('code')!;
    const form = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: 'nexus-browser',
      code,
      code_verifier: verifier,
      redirect_uri: `${ORIGIN}/browser-signin/complete`,
    });
    const tokens = (
      await t.app.inject({
        method: 'POST',
        url: '/oauth2/v4/token',
        payload: form.toString(),
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
      })
    ).json();
    const [device] = (await client.request('GET', '/v1/me/devices')).json.items;
    expect(device.platform).toBe('unknown');
    expect((await client.request('DELETE', `/v1/me/devices/${device.id}`)).status).toBe(204);
    const refresh = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: 'nexus-browser',
      refresh_token: tokens.refresh_token,
    });
    expect(
      (
        await t.app.inject({
          method: 'POST',
          url: '/oauth2/v4/token',
          payload: refresh.toString(),
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
        })
      ).json().error,
    ).toBe('invalid_grant');
  });

  it('sends users with an expired portal session back to sign-in from authorize', async () => {
    const { client } = await signedIn();
    await client.request('POST', '/v1/auth/logout');
    client.cookies.set('__Host-nx_rt', 'revoked-or-unknown-token-value-0000000000000');
    const verifier = randomBytes(32).toString('base64url');
    const params = new URLSearchParams({
      client_id: 'nexus-browser',
      redirect_uri: `${ORIGIN}/browser-signin/complete`,
      response_type: 'code',
      state: 'state-123456',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    });
    expect(location(await client.request('GET', `/oauth2/authorize?${params}`)).pathname).toBe(
      '/signin',
    );
  });

  it('detects concurrent use of one refresh token', async () => {
    const { client } = await signedIn();
    const results = await Promise.all(
      Array.from({ length: 4 }, () => client.request('POST', '/v1/auth/refresh')),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.json.code === 'invalid_grant').length).toBe(3);
  });

  it('exports sync entities as stored', async () => {
    const { client, accountId } = await signedIn();
    await db()
      .insert(syncStores)
      .values({ accountId, birthday: 'b1', keystoreKey: Buffer.from('sealed-keystore-key') });
    await db()
      .insert(syncEntities)
      .values({
        accountId,
        idString: 'e1',
        dataType: 32904,
        version: 1n,
        ctime: 1n,
        mtime: 1_700_000_000_000n,
        specifics: Buffer.from('ciphertext'),
      });
    const exported = await client.request(
      'GET',
      `/v1/me/export/${(await client.request('POST', '/v1/me/export')).json.id}`,
    );
    expect(exported.json.sync).toEqual([
      {
        dataType: 32904,
        id: 'e1',
        version: '1',
        modified: '2023-11-14T22:13:20.000Z',
        deleted: false,
        specificsBase64: Buffer.from('ciphertext').toString('base64'),
      },
    ]);
  });
});

describe('identity provider failures', () => {
  it('reports provider errors, missing e-mail and identities linked elsewhere', async () => {
    idp.nextUser = { sub: 'no-email', email: '', email_verified: true, name: '' };
    const client = new PortalClient(t.app);
    const start = await client.request('GET', '/v1/auth/oidc/google/authorize');
    const callback = new URL(
      (await fetch(String(start.headers.location), { redirect: 'manual' })).headers.get(
        'location',
      )!,
    );
    expect(
      location(await client.request('GET', callback.pathname + callback.search)).searchParams.get(
        'error',
      ),
    ).toBe('external_login_failed');

    const again = await client.request('GET', '/v1/auth/oidc/google/authorize');
    const tampered = new URL(
      (await fetch(String(again.headers.location), { redirect: 'manual' })).headers.get(
        'location',
      )!,
    );
    tampered.searchParams.set('code', 'forged-code');
    expect(
      location(await client.request('GET', tampered.pathname + tampered.search)).searchParams.get(
        'error',
      ),
    ).toBe('external_login_failed');

    const owner = await signedIn();
    idp.nextUser = {
      sub: 'shared-sub',
      email: uniqueEmail('shared'),
      email_verified: true,
      name: 'Shared',
    };
    const first = await owner.client.request('POST', '/v1/me/identities/google/link');
    const cb1 = new URL(
      (await fetch(first.json.redirectUrl, { redirect: 'manual' })).headers.get('location')!,
    );
    await owner.client.request('GET', cb1.pathname + cb1.search);
    const other = await signedIn();
    const second = await other.client.request('POST', '/v1/me/identities/google/link');
    const cb2 = new URL(
      (await fetch(second.json.redirectUrl, { redirect: 'manual' })).headers.get('location')!,
    );
    expect(
      location(await other.client.request('GET', cb2.pathname + cb2.search)).searchParams.get(
        'error',
      ),
    ).toBe('identity_linked_elsewhere');
  });

  it('uses form_post for Apple and derives a display name from the e-mail', async () => {
    const email = uniqueEmail('apple');
    idp.nextUser = { sub: `apple-${email}`, email, email_verified: 'true' as never, name: '' };
    const client = new PortalClient(t.app);
    const start = await client.request('GET', '/v1/auth/oidc/apple/authorize');
    expect(location(start).searchParams.get('response_mode')).toBe('form_post');
    const callback = new URL(
      (await fetch(String(start.headers.location), { redirect: 'manual' })).headers.get(
        'location',
      )!,
    );
    const res = await client.request(
      'POST',
      '/v1/auth/oidc/apple/callback',
      Object.fromEntries(callback.searchParams),
    );
    expect(String(res.headers.location)).toBe(`${ORIGIN}/`);
    await client.request('GET', '/v1/auth/session');
    await client.request('POST', '/v1/auth/refresh');
    expect((await client.request('GET', '/v1/me')).json.displayName).toBe(email.split('@')[0]);
  });

  it('turns unreachable providers into a portal error and GitHub API failures into sign-in errors', async () => {
    const client = new PortalClient(t.app);
    expect((await client.request('GET', '/v1/auth/oidc/microsoft/authorize')).status).toBe(500);
    const res = await client.request('GET', '/v1/auth/oidc/microsoft/callback?code=x&state=y');
    expect(location(res).searchParams.get('error')).toBe('external_login_state');
    const state = location(
      await client.request('GET', '/v1/auth/oidc/github/authorize'),
    ).searchParams.get('state')!;
    const saved = github.user;
    github.user = undefined as never;
    const broken = await client.request(
      'GET',
      `/v1/auth/oidc/github/callback?code=good-code&state=${state}`,
    );
    github.user = saved;
    expect(location(broken).searchParams.get('error')).toBe('external_login_failed');
    github.user = { id: 777, login: 'nameless', name: null };
    const state2 = location(
      await client.request('GET', '/v1/auth/oidc/github/authorize'),
    ).searchParams.get('state')!;
    github.emails = [{ email: 'nameless@example.test', primary: true, verified: true }];
    await client.request('GET', `/v1/auth/oidc/github/callback?code=good-code&state=${state2}`);
    await client.request('GET', '/v1/auth/session');
    await client.request('POST', '/v1/auth/refresh');
    expect((await client.request('GET', '/v1/me')).json.displayName).toBe('nameless');
  });

  it('handles organisations without SSO and failing DNS', async () => {
    const domain = `nxdomain-${Date.now()}.test`;
    const admin = await signedIn(`owner@${domain}`);
    const org = (
      await admin.client.request('POST', '/v1/organizations', { name: 'No SSO', domain })
    ).json;
    t.txtRecords.delete(domain);
    expect(
      (await admin.client.request('POST', `/v1/organizations/${org.id}/verify-domain`)).json.code,
    ).toBe('domain_not_verified');
    expect((await admin.client.request('GET', `/v1/auth/sso/${org.id}/start`)).status).toBe(404);
    const member = await signedIn();
    const { OrganizationsService } = await import('../../src/identity/organizations.service');
    await t.app.get(OrganizationsService).addMember(org.id, member.accountId);
    expect(
      (await member.client.request('POST', `/v1/organizations/${org.id}/verify-domain`)).json.code,
    ).toBe('organisation_admin_required');
  });
});
