import { Secret, TOTP } from 'otpauth';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { safeNext } from '../../src/identity/identity.controller';
import { TestGithub, TestOidcProvider, TestSamlIdp } from '../support/identity-providers';
import { ORIGIN, PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

let t: TestApp;
const google = new TestOidcProvider('google-client', 'google-secret');
const corpOidc = new TestOidcProvider('corp-client', 'corp-secret');
const github = new TestGithub();
const saml = new TestSamlIdp();
const PASSWORD = 'correct horse battery staple';

beforeAll(async () => {
  await Promise.all([google.start(), corpOidc.start(), github.start()]);
  t = await startApp({
    OIDC_GOOGLE_CLIENT_ID: 'google-client',
    OIDC_GOOGLE_CLIENT_SECRET: 'google-secret',
    OIDC_GOOGLE_ISSUER: google.url,
    OAUTH_GITHUB_CLIENT_ID: 'gh-client',
    OAUTH_GITHUB_CLIENT_SECRET: 'gh-secret',
    GITHUB_OAUTH_BASE: github.url,
    GITHUB_API_BASE: github.url,
  });
});
afterAll(async () => {
  await t.close();
  await Promise.all([google.stop(), corpOidc.stop(), github.stop()]);
});

const location = (res: { headers: Record<string, unknown> }) =>
  new URL(String(res.headers.location));

/** Follows the provider hop the way a browser would, returning our callback URL. */
async function throughProvider(authorizeUrl: string): Promise<string> {
  const response = await fetch(authorizeUrl, { redirect: 'manual' });
  return response.headers.get('location')!;
}

async function oidcLogin(client: PortalClient, provider: string, next?: string) {
  const start = await client.request(
    'GET',
    `/v1/auth/oidc/${provider}/authorize${next ? `?next=${encodeURIComponent(next)}` : ''}`,
  );
  const callback = new URL(await throughProvider(String(start.headers.location)));
  return client.request('GET', callback.pathname + callback.search);
}

async function passwordAccount(email = uniqueEmail()) {
  const client = new PortalClient(t.app);
  await client.request('POST', '/v1/auth/register', {
    email,
    password: PASSWORD,
    displayName: 'Password User',
  });
  await client.request('POST', '/v1/auth/verify-email', { token: t.mailbox.token(email) });
  await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
  return client;
}

describe('consumer identity providers', () => {
  it('lists configured providers', async () => {
    expect((await new PortalClient(t.app).request('GET', '/v1/auth/providers')).json).toEqual({
      providers: ['google', 'github'],
    });
  });

  it('creates an account from a verified Google identity and signs in again with it', async () => {
    const email = uniqueEmail('google');
    google.nextUser = { sub: `g-${email}`, email, email_verified: true, name: 'Grace Google' };
    const client = new PortalClient(t.app);
    const done = await oidcLogin(client, 'google', '/security');
    expect(done.status).toBe(302);
    expect(String(done.headers.location)).toBe(`${ORIGIN}/security`);
    expect(client.cookies.has('__Host-nx_rt')).toBe(true);
    await client.request('GET', '/v1/auth/session');
    await client.request('POST', '/v1/auth/refresh');
    const me = await client.request('GET', '/v1/me');
    expect(me.json).toMatchObject({
      email,
      emailVerified: true,
      displayName: 'Grace Google',
      hasPassword: false,
    });
    expect((await client.request('GET', '/v1/me/identities')).json.items).toEqual([
      expect.objectContaining({ provider: 'google', email }),
    ]);
    const again = new PortalClient(t.app);
    await oidcLogin(again, 'google');
    await again.request('GET', '/v1/auth/session');
    await again.request('POST', '/v1/auth/refresh');
    expect((await again.request('GET', '/v1/me')).json.id).toBe(me.json.id);
  });

  it('never links an existing account automatically and requires verified e-mail', async () => {
    const email = uniqueEmail('existing');
    await passwordAccount(email);
    google.nextUser = { sub: `g2-${email}`, email, email_verified: true, name: 'Impostor' };
    const res = await oidcLogin(new PortalClient(t.app), 'google');
    expect(location(res).searchParams.get('error')).toBe('account_exists_link_required');
    google.nextUser = {
      sub: `g3-${email}`,
      email: uniqueEmail('unverified'),
      email_verified: false,
      name: 'X',
    };
    expect(
      location(await oidcLogin(new PortalClient(t.app), 'google')).searchParams.get('error'),
    ).toBe('external_email_unverified');
  });

  it('links a provider from account settings and unlinks it', async () => {
    const client = await passwordAccount();
    google.nextUser = {
      sub: `link-${Date.now()}`,
      email: uniqueEmail('link'),
      email_verified: true,
      name: 'Linked',
    };
    const { json } = await client.request('POST', '/v1/me/identities/google/link');
    const callback = new URL(await throughProvider(json.redirectUrl));
    const done = await client.request('GET', callback.pathname + callback.search);
    expect(location(done).pathname).toBe('/security');
    expect(location(done).searchParams.get('linked')).toBe('google');
    const items = (await client.request('GET', '/v1/me/identities')).json.items;
    expect(items).toHaveLength(1);
    expect((await client.request('DELETE', `/v1/me/identities/${items[0].id}`)).status).toBe(204);
    expect((await client.request('DELETE', `/v1/me/identities/${items[0].id}`)).status).toBe(404);
  });

  it('keeps the last sign-in method of a password-less account', async () => {
    const email = uniqueEmail('lastmethod');
    google.nextUser = { sub: `last-${email}`, email, email_verified: true, name: 'Last' };
    const client = new PortalClient(t.app);
    await oidcLogin(client, 'google');
    await client.request('GET', '/v1/auth/session');
    await client.request('POST', '/v1/auth/refresh');
    const [link] = (await client.request('GET', '/v1/me/identities')).json.items;
    expect((await client.request('DELETE', `/v1/me/identities/${link.id}`)).json.code).toBe(
      'last_sign_in_method',
    );
  });

  it('asks for the second factor after an external sign-in when MFA is enabled', async () => {
    const email = uniqueEmail('mfa-google');
    google.nextUser = { sub: `mfa-${email}`, email, email_verified: true, name: 'Mfa' };
    const client = new PortalClient(t.app);
    await oidcLogin(client, 'google');
    await client.request('GET', '/v1/auth/session');
    await client.request('POST', '/v1/auth/refresh');
    const setup = await client.request('POST', '/v1/me/mfa/totp/setup');
    const totp = new TOTP({ secret: Secret.fromBase32(setup.json.secret) });
    await client.request('POST', '/v1/me/mfa/totp/confirm', {
      code: totp.generate({ timestamp: t.clock.now().getTime() }),
    });
    const second = new PortalClient(t.app);
    const res = await oidcLogin(second, 'google', '/devices');
    const target = location(res);
    expect(target.pathname).toBe('/signin/mfa');
    expect(target.searchParams.get('methods')).toBe('totp,backup_code');
    expect(target.searchParams.get('next')).toBe('/devices');
    expect(second.cookies.has('__Host-nx_rt')).toBe(false);
  });

  it('rejects unknown providers, cancelled and replayed callbacks', async () => {
    const client = new PortalClient(t.app);
    expect((await client.request('GET', '/v1/auth/oidc/facebook/authorize')).status).toBe(404);
    expect(
      location(
        await client.request('GET', '/v1/auth/oidc/google/callback?error=access_denied&state=x'),
      ).searchParams.get('error'),
    ).toBe('external_login_canceled');
    expect(
      location(
        await client.request('GET', '/v1/auth/oidc/google/callback?code=x&state=unknown'),
      ).searchParams.get('error'),
    ).toBe('external_login_state');
    google.nextUser = {
      sub: `replay-${Date.now()}`,
      email: uniqueEmail('replay'),
      email_verified: true,
      name: 'R',
    };
    const start = await client.request('GET', '/v1/auth/oidc/google/authorize');
    const callback = new URL(await throughProvider(String(start.headers.location)));
    await client.request('GET', callback.pathname + callback.search);
    expect(
      location(await client.request('GET', callback.pathname + callback.search)).searchParams.get(
        'error',
      ),
    ).toBe('external_login_state');
    const post = await client.request('POST', '/v1/auth/oidc/google/callback', {
      code: 'x',
      state: 'nope',
    });
    expect(location(post).searchParams.get('error')).toBe('external_login_state');
  });

  it('signs in with GitHub using the verified primary e-mail', async () => {
    const client = new PortalClient(t.app);
    const start = await client.request('GET', '/v1/auth/oidc/github/authorize');
    const authorize = location(start);
    expect(authorize.origin).toBe(github.url);
    expect(authorize.searchParams.get('scope')).toBe('read:user user:email');
    const state = authorize.searchParams.get('state')!;
    const done = await client.request(
      'GET',
      `/v1/auth/oidc/github/callback?code=good-code&state=${state}`,
    );
    expect(String(done.headers.location)).toBe(`${ORIGIN}/`);
    await client.request('GET', '/v1/auth/session');
    await client.request('POST', '/v1/auth/refresh');
    expect((await client.request('GET', '/v1/me')).json).toMatchObject({
      email: 'octo@example.test',
      displayName: 'Octo Cat',
    });
  });

  it('reports GitHub failures', async () => {
    const client = new PortalClient(t.app);
    const state = () =>
      client
        .request('GET', '/v1/auth/oidc/github/authorize')
        .then((r) => location(r).searchParams.get('state')!);
    expect(
      location(
        await client.request(
          'GET',
          `/v1/auth/oidc/github/callback?code=bad&state=${await state()}`,
        ),
      ).searchParams.get('error'),
    ).toBe('external_login_failed');
    github.emails = [{ email: 'x@example.test', primary: true, verified: false }];
    expect(
      location(
        await client.request(
          'GET',
          `/v1/auth/oidc/github/callback?code=good-code&state=${await state()}`,
        ),
      ).searchParams.get('error'),
    ).toBe('external_login_failed');
    github.emails = [{ email: 'octo@example.test', primary: true, verified: true }];
  });
});

describe('organisations and single sign-on', () => {
  async function organisation(domain: string) {
    const admin = await passwordAccount(`admin@${domain}`);
    const created = await admin.request('POST', '/v1/organizations', {
      name: 'Example Corp',
      domain,
    });
    expect(created.json).toMatchObject({ domain, domainVerified: false, role: 'owner' });
    return { admin, org: created.json };
  }

  it('requires DNS proof of the domain before enabling SSO', async () => {
    const domain = `corp-${Date.now()}.test`;
    const { admin, org } = await organisation(domain);
    expect(
      (await admin.request('POST', '/v1/organizations', { name: 'Dup', domain })).json.code,
    ).toBe('domain_taken');
    expect(
      (
        await admin.request('PUT', `/v1/organizations/${org.id}/sso`, {
          protocol: 'saml',
          entryPoint: saml.entryPoint,
          idpIssuer: saml.entityId,
          idpCert: saml.certificate,
        })
      ).json.code,
    ).toBe('domain_not_verified');
    expect(
      (await admin.request('POST', `/v1/organizations/${org.id}/verify-domain`)).json.code,
    ).toBe('domain_not_verified');
    t.txtRecords.set(domain, [
      ['v=spf1 -all'],
      [org.verificationRecord.slice(0, 20), org.verificationRecord.slice(20)],
    ]);
    expect(
      (await admin.request('POST', `/v1/organizations/${org.id}/verify-domain`)).json
        .domainVerified,
    ).toBe(true);
    expect((await admin.request('GET', '/v1/organizations')).json.items).toHaveLength(1);
    const outsider = await passwordAccount();
    expect((await outsider.request('GET', `/v1/organizations/${org.id}`)).status).toBe(404);
  });

  it('signs members in with SAML 2.0, rejecting replays, forged signatures and foreign domains', async () => {
    const domain = `saml-${Date.now()}.test`;
    const { admin, org } = await organisation(domain);
    t.txtRecords.set(domain, [[org.verificationRecord]]);
    await admin.request('POST', `/v1/organizations/${org.id}/verify-domain`);
    const configured = await admin.request('PUT', `/v1/organizations/${org.id}/sso`, {
      protocol: 'saml',
      entryPoint: saml.entryPoint,
      idpIssuer: saml.entityId,
      idpCert: saml.certificate,
    });
    expect(configured.json.ssoProtocol).toBe('saml');

    const discover = await new PortalClient(t.app).request(
      'GET',
      `/v1/auth/sso/discover?email=jane@${domain}`,
    );
    expect(discover.json).toMatchObject({ sso: true, organizationId: org.id, protocol: 'saml' });
    expect(
      (await new PortalClient(t.app).request('GET', '/v1/auth/sso/discover?email=jane@gmail.test'))
        .json,
    ).toEqual({ sso: false });
    expect((await new PortalClient(t.app).request('GET', '/v1/auth/sso/discover')).json).toEqual({
      sso: false,
    });

    const browser = new PortalClient(t.app);
    const start = await browser.request('GET', `/v1/auth/sso/${org.id}/start?next=/workspaces`);
    const idpRedirect = location(start);
    expect(idpRedirect.origin + idpRedirect.pathname).toBe(saml.entryPoint);
    expect(idpRedirect.searchParams.get('SAMLRequest')).toBeTruthy();
    const relayState = idpRedirect.searchParams.get('RelayState')!;

    const metadata = await browser.request('GET', `/v1/auth/saml/${org.id}/metadata`);
    expect(metadata.headers['content-type']).toContain('application/samlmetadata+xml');
    const acs = `${ORIGIN}/v1/auth/saml/${org.id}/acs`;
    const audience = `${ORIGIN}/v1/auth/saml/${org.id}/metadata`;
    const samlResponse = saml.response({
      acs,
      audience,
      email: `jane@${domain}`,
      name: 'Jane Corp',
    });
    const done = await browser.request('POST', `/v1/auth/saml/${org.id}/acs`, {
      SAMLResponse: samlResponse,
      RelayState: relayState,
    });
    expect(String(done.headers.location)).toBe(`${ORIGIN}/workspaces`);
    await browser.request('GET', '/v1/auth/session');
    await browser.request('POST', '/v1/auth/refresh');
    expect((await browser.request('GET', '/v1/me')).json).toMatchObject({
      email: `jane@${domain}`,
      displayName: 'Jane Corp',
    });
    expect((await browser.request('GET', '/v1/organizations')).json.items[0]).toMatchObject({
      id: org.id,
      role: 'member',
    });

    const replay = await new PortalClient(t.app).request('POST', `/v1/auth/saml/${org.id}/acs`, {
      SAMLResponse: samlResponse,
    });
    expect(location(replay).searchParams.get('error')).toBe('saml_replay');
    const forged = saml.response({
      acs,
      audience,
      email: `jane@${domain}`,
      name: 'Jane',
      signingKey: TestSamlIdp.foreignKey(),
    });
    expect(
      location(
        await new PortalClient(t.app).request('POST', `/v1/auth/saml/${org.id}/acs`, {
          SAMLResponse: forged,
        }),
      ).searchParams.get('error'),
    ).toBe('saml_invalid');
    const foreign = saml.response({ acs, audience, email: 'ceo@other-company.test', name: 'CEO' });
    expect(
      location(
        await new PortalClient(t.app).request('POST', `/v1/auth/saml/${org.id}/acs`, {
          SAMLResponse: foreign,
        }),
      ).searchParams.get('error'),
    ).toBe('saml_domain_mismatch');
    const wrongAudience = saml.response({
      acs,
      audience: 'https://evil.test/sp',
      email: `jane@${domain}`,
      name: 'Jane',
    });
    expect(
      location(
        await new PortalClient(t.app).request('POST', `/v1/auth/saml/${org.id}/acs`, {
          SAMLResponse: wrongAudience,
        }),
      ).searchParams.get('error'),
    ).toBe('saml_invalid');
    const empty = await new PortalClient(t.app).request('POST', `/v1/auth/saml/${org.id}/acs`, {});
    expect(location(empty).searchParams.get('error')).toBe('saml_invalid');

    // A SAML organisation cannot be driven through the OIDC endpoints.
    const anonymous = new PortalClient(t.app);
    expect((await anonymous.request('GET', `/v1/auth/oidc/org:${org.id}/authorize`)).status).toBe(
      404,
    );
    const oidcCallback = await anonymous.request(
      'GET',
      `/v1/auth/oidc/org:${org.id}/callback?state=x&code=y`,
    );
    expect(location(oidcCallback).searchParams.get('error')).toBe('not_found');
    const unknown = await anonymous.request('GET', '/v1/auth/oidc/unknown/callback');
    expect(location(unknown).searchParams.get('error')).toBe('not_found');
  });

  it('signs members in with organisation OIDC and links existing accounts in the verified domain', async () => {
    const domain = `oidc-${Date.now()}.test`;
    const { admin, org } = await organisation(domain);
    t.txtRecords.set(domain, [[org.verificationRecord]]);
    await admin.request('POST', `/v1/organizations/${org.id}/verify-domain`);
    await admin.request('PUT', `/v1/organizations/${org.id}/sso`, {
      protocol: 'oidc',
      issuer: corpOidc.url,
      clientId: 'corp-client',
      clientSecret: 'corp-secret',
    });
    corpOidc.nextUser = {
      sub: 'corp-admin',
      email: `admin@${domain}`,
      email_verified: true,
      name: 'Admin',
    };
    const browser = new PortalClient(t.app);
    const start = await browser.request('GET', `/v1/auth/sso/${org.id}/start`);
    const callback = new URL(await throughProvider(String(start.headers.location)));
    const done = await browser.request('GET', callback.pathname + callback.search);
    expect(String(done.headers.location)).toBe(`${ORIGIN}/`);
    await browser.request('GET', '/v1/auth/session');
    await browser.request('POST', '/v1/auth/refresh');
    expect((await browser.request('GET', '/v1/me')).json.email).toBe(`admin@${domain}`);

    corpOidc.nextUser = {
      sub: 'rogue',
      email: 'victim@gmail.test',
      email_verified: true,
      name: 'Rogue',
    };
    const rogue = new PortalClient(t.app);
    const rogueStart = await rogue.request('GET', `/v1/auth/oidc/org:${org.id}/authorize`);
    const rogueCallback = new URL(await throughProvider(String(rogueStart.headers.location)));
    expect(
      location(
        await rogue.request('GET', rogueCallback.pathname + rogueCallback.search),
      ).searchParams.get('error'),
    ).toBe('sso_domain_mismatch');
    expect((await rogue.request('GET', `/v1/auth/saml/${org.id}/metadata`)).status).toBe(404);
  });

  it('accepts only relative post-login destinations', () => {
    expect(safeNext('/workspaces')).toBe('/workspaces');
    expect(safeNext('//evil.test')).toBeUndefined();
    expect(safeNext('/\\evil.test')).toBeUndefined();
    expect(safeNext('https://evil.test')).toBeUndefined();
    expect(safeNext(undefined)).toBeUndefined();
  });
});
