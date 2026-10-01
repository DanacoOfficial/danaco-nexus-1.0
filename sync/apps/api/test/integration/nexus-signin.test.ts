import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { decodeJwt, exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TOKEN_EXCHANGE_GRANT } from '../../src/oauth/oauth.service';
import { PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

const SYNC_SCOPE = 'https://www.googleapis.com/auth/chromesync';
const ACCESS_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token';
const ID_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:id_token';

/** Danaco Nexus as seen by Nexus One Account: an ES256 key set at /.well-known/jwks.json. */
let issuer: string;
let jwksServer: Server;
let nexusKey: CryptoKey;
let t: TestApp;
let unconfigured: TestApp;
let explicitKeys: TestApp;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('ES256', { extractable: true });
  nexusKey = privateKey;
  const jwk = { ...(await exportJWK(publicKey)), kid: 'nexus-1', alg: 'ES256', use: 'sig' };
  jwksServer = createServer((req, res) => {
    if (req.url === '/.well-known/jwks.json')
      res
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify({ keys: [jwk] }));
    else res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => jwksServer.listen(0, '127.0.0.1', resolve));
  issuer = `http://127.0.0.1:${(jwksServer.address() as AddressInfo).port}`;
  t = await startApp({ NEXUS_ISSUER: issuer });
  unconfigured = await startApp();
  explicitKeys = await startApp({
    NEXUS_ISSUER: `${issuer}/`,
    NEXUS_JWKS_URL: `${issuer}/.well-known/jwks.json`,
  });
});
afterAll(async () => {
  await t.close();
  await unconfigured.close();
  await explicitKeys.close();
  await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
});

interface NexusUser {
  sub: string;
  email: string;
  verified?: boolean;
}

function sign(claims: Record<string, unknown>, audience: string, key = nexusKey) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'ES256', kid: 'nexus-1' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key);
}

async function nexusTokens(user: NexusUser, overrides: { scope?: string; audience?: string } = {}) {
  return {
    access: await sign(
      { sub: user.sub, scope: overrides.scope ?? 'nexus.sync' },
      overrides.audience ?? 'nexus-one-sync',
    ),
    id: await sign(
      { sub: user.sub, email: user.email, email_verified: user.verified ?? true, name: 'Ala' },
      'nexus-one-desktop',
    ),
  };
}

async function exchange(
  app: TestApp,
  tokens: { access: string; id: string },
  extra: Record<string, string> = {},
) {
  const res = await app.app.inject({
    method: 'POST',
    url: '/oauth2/v4/token',
    payload: new URLSearchParams({
      grant_type: TOKEN_EXCHANGE_GRANT,
      client_id: 'nexus-browser',
      subject_token: tokens.access,
      subject_token_type: ACCESS_TOKEN_TYPE,
      actor_token: tokens.id,
      actor_token_type: ID_TOKEN_TYPE,
      ...extra,
    }).toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    remoteAddress: '10.9.9.8',
  });
  return { status: res.statusCode, json: res.json() };
}

describe('sign-in with the Danaco Nexus account (ADR-0045)', () => {
  it('reads the key set from NEXUS_JWKS_URL and names accounts without a name by e-mail', async () => {
    const sub = crypto.randomUUID();
    const email = uniqueEmail('noname');
    const tokens = {
      access: await sign({ sub, scope: 'openid nexus.sync' }, 'nexus-one-sync'),
      // The Android browser signs in as its own Nexus client.
      id: await sign({ sub, email, email_verified: true }, 'nexus-one-android'),
    };
    const exchanged = await exchange(explicitKeys, tokens);
    expect(exchanged.status).toBe(200);
    expect(decodeJwt(exchanged.json.id_token)).toMatchObject({ email, name: email });
    // Without an e-mail claim nothing can be created.
    const unnamed = crypto.randomUUID();
    const anonymous = await exchange(explicitKeys, {
      access: await sign({ sub: unnamed, scope: 'nexus.sync' }, 'nexus-one-sync'),
      id: await sign({ sub: unnamed, email_verified: true }, 'nexus-one-desktop'),
    });
    expect(anonymous.status).toBe(400);
    const nameless = crypto.randomUUID();
    expect(
      (
        await exchange(explicitKeys, {
          access: await sign({ sub: nameless }, 'nexus-one-sync'),
          id: await sign({ sub: nameless }, 'nexus-one-desktop'),
        })
      ).json.error,
    ).toBe('invalid_scope');
  });

  it('trades a Nexus Sync token for a browser session of the linked account', async () => {
    const user = { sub: crypto.randomUUID(), email: uniqueEmail('nexus') };
    const first = await exchange(t, await nexusTokens(user), { device_name: 'Laptop' });
    expect(first.status).toBe(200);
    expect(first.json).toMatchObject({
      token_type: 'Bearer',
      scope: `openid email profile ${SYNC_SCOPE}`,
    });
    expect(first.json.refresh_token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const identity = decodeJwt(first.json.id_token);
    expect(identity).toMatchObject({ email: user.email, aud: 'nexus-browser' });

    // Chromium's Sync engine refreshes with the session like after a portal sign-in.
    const sync = await t.app.inject({
      method: 'POST',
      url: '/oauth2/v4/token',
      payload: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: 'nexus-browser',
        refresh_token: first.json.refresh_token,
        scope: SYNC_SCOPE,
      }).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(sync.statusCode).toBe(200);
    expect(decodeJwt(sync.json().access_token).sub).toBe(identity.sub);

    // The same Nexus account maps to the same Nexus One account, even after an e-mail change.
    const again = await exchange(t, await nexusTokens({ ...user, email: uniqueEmail('changed') }));
    expect(decodeJwt(again.json.id_token).sub).toBe(identity.sub);
  });

  it('links an existing account with the verified Nexus e-mail', async () => {
    const email = uniqueEmail('existing');
    const client = new PortalClient(t.app);
    await client.request('POST', '/v1/auth/register', {
      email,
      password: 'correct horse battery staple',
      displayName: 'Existing',
      locale: 'en',
    });
    await client.request('POST', '/v1/auth/verify-email', { token: t.mailbox.token(email) });
    const login = await client.request('POST', '/v1/auth/login', {
      email,
      password: 'correct horse battery staple',
    });
    const exchanged = await exchange(t, await nexusTokens({ sub: crypto.randomUUID(), email }));
    expect(decodeJwt(exchanged.json.id_token).sub).toBe(login.json.accountId);
  });

  it('refuses tokens that do not prove the Nexus account for Sync', async () => {
    const user = { sub: crypto.randomUUID(), email: uniqueEmail('refused') };
    const good = await nexusTokens(user);
    expect(await exchange(t, await nexusTokens(user, { audience: 'nexus-api' }))).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    expect(await exchange(t, await nexusTokens(user, { scope: 'nexus.assistant' }))).toMatchObject({
      status: 400,
      json: { error: 'invalid_scope' },
    });
    const other = await nexusTokens({ sub: crypto.randomUUID(), email: user.email });
    expect(await exchange(t, { access: good.access, id: other.id })).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    const { privateKey: forged } = await generateKeyPair('ES256');
    expect(
      await exchange(t, {
        access: await sign({ sub: user.sub, scope: 'nexus.sync' }, 'nexus-one-sync', forged),
        id: good.id,
      }),
    ).toMatchObject({ status: 400, json: { error: 'invalid_grant' } });
    expect(await exchange(t, good, { client_id: 'other' })).toMatchObject({
      status: 401,
      json: { error: 'invalid_client' },
    });
    // An unconfirmed Nexus address cannot take over an existing account with that address.
    const taken = await exchange(
      t,
      await nexusTokens({ ...user, sub: crypto.randomUUID(), verified: false }),
    );
    expect(taken.status).toBe(200);
    const claimed = decodeJwt(taken.json.id_token).email as string;
    expect(
      (
        await exchange(
          t,
          await nexusTokens({ sub: crypto.randomUUID(), email: claimed, verified: false }),
        )
      ).status,
    ).toBe(400);
    expect(await exchange(unconfigured, good)).toMatchObject({
      status: 400,
      json: { error: 'unsupported_grant_type' },
    });
  });
});
