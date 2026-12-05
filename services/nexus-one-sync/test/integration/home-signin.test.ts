// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/home-signin.test.ts
// Responsibility:   Implements home-signin.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { decodeJwt, generateKeyPair } from 'jose';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountsService } from '../../src/accounts/accounts.service';
import { DATABASE, type Database } from '../../src/database/db';
import { accounts } from '../../src/database/schema';
import { HomeLinks } from '../../src/home/home-links';
import { HomeClient } from '../../src/home/home.client';
import { TOKEN_EXCHANGE_GRANT } from '../../src/oauth/oauth.service';
import { TokensService } from '../../src/tokens/tokens.service';
import { startApp, uniqueEmail, type TestApp } from '../support/app';
import { FakeHome, HOME_APP_KEY } from '../support/home';

const SYNC_SCOPE = 'https://www.googleapis.com/auth/chromesync';
const ACCESS_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token';
const ID_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:id_token';
const META = { ip: '10.0.0.1', userAgent: 'NexusOne/154' };

let home: FakeHome;
let t: TestApp;
let unconfigured: TestApp;
let explicitKeys: TestApp;
let db: Database;

beforeAll(async () => {
  home = await new FakeHome().start();
  t = await startApp({ DANACO_NEXUS_1_HOME_ISSUER: home.issuer, DANACO_NEXUS_1_HOME_APP_KEY: HOME_APP_KEY });
  db = t.app.get<Database>(DATABASE);
  unconfigured = await startApp();
  explicitKeys = await startApp({
    DANACO_NEXUS_1_HOME_ISSUER: `${home.issuer}/`,
    DANACO_NEXUS_1_HOME_JWKS_URL: `${home.issuer}/.well-known/jwks.json`,
    DANACO_NEXUS_1_HOME_API_URL: `${home.issuer}/`,
    DANACO_NEXUS_1_HOME_APP_KEY: HOME_APP_KEY,
  });
});
afterAll(async () => {
  await t.close();
  await unconfigured.close();
  await explicitKeys.close();
  await home.stop();
});
beforeEach(() => {
  home.failWith = undefined;
  home.rawBody = undefined;
  home.answerAboutSub = undefined;
});

async function homeUser(overrides: Parameters<FakeHome['addAccount']>[1] = {}) {
  const sub = crypto.randomUUID();
  home.addAccount(sub, { email: uniqueEmail('home'), ...overrides });
  return { sub, tokens: { access: await home.syncToken(sub), id: await home.idToken(sub) } };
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

async function refresh(app: TestApp, refreshToken: string) {
  const res = await app.app.inject({
    method: 'POST',
    url: '/oauth2/v4/token',
    payload: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: 'nexus-browser',
      refresh_token: refreshToken,
      scope: SYNC_SCOPE,
    }).toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  });
  return { status: res.statusCode, json: res.json() };
}

describe('sign-in with the Nexus Home account', () => {
  it('reads the key set and API from explicit addresses and names accounts without a name by e-mail', async () => {
    const { sub } = await homeUser();
    const email = uniqueEmail('noname');
    const tokens = {
      access: await home.sign(
        { sub, scope: 'openid nexus.sync', sid: crypto.randomUUID() },
        'nexus-one-sync',
      ),
      // The Android browser signs in as its own Home client.
      id: await home.sign({ sub, email, email_verified: true }, 'nexus-one-android'),
    };
    const exchanged = await exchange(explicitKeys, tokens);
    expect(exchanged.status).toBe(200);
    expect(decodeJwt(exchanged.json.id_token)).toMatchObject({ email, name: email });
    // Without an e-mail claim nothing can be created.
    const unnamed = crypto.randomUUID();
    home.addAccount(unnamed);
    const anonymous = await exchange(explicitKeys, {
      access: await home.syncToken(unnamed),
      id: await home.sign({ sub: unnamed, email_verified: true }, 'nexus-one-desktop'),
    });
    expect(anonymous.status).toBe(400);
    const nameless = crypto.randomUUID();
    expect(
      (
        await exchange(explicitKeys, {
          access: await home.sign({ sub: nameless }, 'nexus-one-sync'),
          id: await home.sign({ sub: nameless }, 'nexus-one-desktop'),
        })
      ).json.error,
    ).toBe('invalid_scope');
  });

  it('trades a Home Sync token for a browser session of an account that carries the Home sub', async () => {
    const user = await homeUser();
    const first = await exchange(t, user.tokens, { device_name: 'Laptop' });
    expect(first.status).toBe(200);
    expect(first.json).toMatchObject({
      token_type: 'Bearer',
      scope: `openid email profile ${SYNC_SCOPE}`,
    });
    expect(first.json.refresh_token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const identity = decodeJwt(first.json.id_token);
    expect(identity).toMatchObject({
      email: home.accounts.get(user.sub)!.email,
      aud: 'nexus-browser',
    });
    // A new account is filed under the Home sub, so browser data is tied to it.
    expect(identity.sub).toBe(user.sub);

    // Home was asked with the user's own token, for this application.
    expect(home.requests.at(-1)).toMatchObject({
      path: '/api/access/me',
      authorization: `Bearer ${user.tokens.access}`,
      application: 'nexus-one',
    });

    // Chromium's Sync engine refreshes with the session; Home is asked with the application key.
    const sync = await refresh(t, first.json.refresh_token);
    expect(sync.status).toBe(200);
    expect(decodeJwt(sync.json.access_token).sub).toBe(identity.sub);
    expect(home.requests.at(-1)).toMatchObject({
      path: `/api/access/accounts/${user.sub}`,
      authorization: `Bearer ${HOME_APP_KEY}`,
      application: null,
    });

    // The same Home account maps to the same account, even after an e-mail change at Home.
    const changed = uniqueEmail('changed');
    const again = await exchange(t, {
      access: await home.syncToken(user.sub),
      id: await home.idToken(user.sub, { email: changed }),
    });
    expect(decodeJwt(again.json.id_token).sub).toBe(identity.sub);
  });

  it('links an existing account that has the verified Home e-mail', async () => {
    const email = uniqueEmail('existing');
    const existing = await t.app
      .get(AccountsService)
      .createExternal({ email, displayName: 'Existing', locale: 'en' }, META, 'test');
    const user = await homeUser({ email });
    const exchanged = await exchange(t, user.tokens);
    expect(decodeJwt(exchanged.json.id_token).sub).toBe(existing.id);
    expect(await t.app.get(HomeLinks).accountOf(user.sub)).toBe(existing.id);
    expect(await t.app.get(HomeLinks).subjectOf(existing.id)).toBe(user.sub);
  });

  it('never attaches a local account that another Home account already owns', async () => {
    const email = uniqueEmail('moved');
    const first = await homeUser({ email });
    const owned = await exchange(t, first.tokens);
    expect(owned.status).toBe(200);
    // The address now belongs to another Home account (changed or reassigned at Home) before the
    // local account followed the change: the second person must not get the first one's data.
    const second = await homeUser({ email });
    const refused = await exchange(t, second.tokens);
    expect(refused).toMatchObject({ status: 400 });
    expect(await t.app.get(HomeLinks).accountOf(second.sub)).toBeUndefined();
    expect(await t.app.get(HomeLinks).subjectOf(decodeJwt(owned.json.id_token).sub!)).toBe(
      first.sub,
    );
  });

  it('refuses tokens that do not prove the Home account for Sync', async () => {
    const user = await homeUser();
    const good = user.tokens;
    const badAudience = await home.syncToken(user.sub, { audience: 'nexus-api' });
    expect(await exchange(t, { access: badAudience, id: good.id })).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    const badScope = await home.syncToken(user.sub, { scope: 'nexus.assistant' });
    expect(await exchange(t, { access: badScope, id: good.id })).toMatchObject({
      status: 400,
      json: { error: 'invalid_scope' },
    });
    const other = await homeUser({ email: home.accounts.get(user.sub)!.email });
    expect(await exchange(t, { access: good.access, id: other.tokens.id })).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    const { privateKey: forged } = await generateKeyPair('ES256');
    expect(
      await exchange(t, {
        access: await home.sign(
          { sub: user.sub, scope: 'nexus.sync', sid: crypto.randomUUID() },
          'nexus-one-sync',
          { key: forged },
        ),
        id: good.id,
      }),
    ).toMatchObject({ status: 400, json: { error: 'invalid_grant' } });
    expect(
      await exchange(t, {
        access: await home.sign({ sub: user.sub, scope: 'nexus.sync' }, 'nexus-one-sync', {
          issuer: 'https://elsewhere.example',
        }),
        id: good.id,
      }),
    ).toMatchObject({ status: 400, json: { error: 'invalid_grant' } });
    // The `typ` header tells an access token from an ID token (RFC 9068), whatever the claims say.
    const untypedAccess = await home.sign(
      { sub: user.sub, scope: 'nexus.sync', sid: crypto.randomUUID() },
      'nexus-one-sync',
      { typ: 'JWT' },
    );
    expect(await exchange(t, { access: untypedAccess, id: good.id })).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    const accessTypedId = await home.sign(
      { sub: user.sub, email: home.accounts.get(user.sub)!.email, email_verified: true },
      'nexus-one-desktop',
      { typ: 'at+jwt' },
    );
    expect(await exchange(t, { access: good.access, id: accessTypedId })).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    expect(await exchange(t, good, { client_id: 'other' })).toMatchObject({
      status: 401,
      json: { error: 'invalid_client' },
    });
    // An unconfirmed Home address cannot take over an existing account with that address.
    const taken = await exchange(
      t,
      (await homeUser({ email: home.accounts.get(user.sub)!.email, emailVerified: false })).tokens,
    );
    expect(taken.status).toBe(200);
    const claimed = decodeJwt(taken.json.id_token).email as string;
    expect(
      (await exchange(t, (await homeUser({ email: claimed, emailVerified: false })).tokens)).status,
    ).toBe(400);
    expect(await exchange(unconfigured, good)).toMatchObject({
      status: 400,
      json: { error: 'unsupported_grant_type' },
    });
  });

  it('asks Home whether the account may use Nexus One and stops when Home says no', async () => {
    const denied = await homeUser({ access: false });
    expect(await exchange(t, denied.tokens)).toMatchObject({
      status: 403,
      json: { error: 'access_denied' },
    });
    // Signed out at Home: the token still verifies but Home no longer honours it.
    const signedOut = await homeUser();
    home.revokedTokens.add(signedOut.tokens.access);
    expect(await exchange(t, signedOut.tokens)).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    // Home claims to answer about another person.
    const confused = await homeUser();
    home.answerAboutSub = crypto.randomUUID();
    home.addAccount(home.answerAboutSub);
    expect(await exchange(t, confused.tokens)).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
  });

  it('does not hide a failure of its own behind an OAuth error', async () => {
    const user = await homeUser();
    const spy = vi
      .spyOn(HomeClient.prototype, 'accessOfToken')
      .mockRejectedValueOnce(new Error('bug'));
    try {
      expect((await exchange(t, user.tokens)).status).toBe(500);
    } finally {
      spy.mockRestore();
    }
    expect(await t.app.get(HomeLinks).accountOf(user.sub)).toBeUndefined();
  });

  it('answers 503 and creates nothing while Home is down or breaks the contract', async () => {
    const user = await homeUser();
    home.failWith = 500;
    expect(await exchange(t, user.tokens)).toMatchObject({
      status: 503,
      json: { error: 'temporarily_unavailable' },
    });
    home.failWith = undefined;
    home.rawBody = '{"sub":"nie-uuid"}';
    expect((await exchange(t, user.tokens)).status).toBe(503);
    home.rawBody = 'to nie jest JSON';
    expect((await exchange(t, user.tokens)).status).toBe(503);
    expect(await t.app.get(HomeLinks).accountOf(user.sub)).toBeUndefined();
    // Nothing listens at the API address.
    const nobody = await startApp({
      DANACO_NEXUS_1_HOME_ISSUER: home.issuer,
      DANACO_NEXUS_1_HOME_JWKS_URL: `${home.issuer}/.well-known/jwks.json`,
      DANACO_NEXUS_1_HOME_API_URL: 'http://127.0.0.1:9',
    });
    try {
      expect((await exchange(nobody, user.tokens)).status).toBe(503);
    } finally {
      await nobody.close();
    }
  });
});

describe('refreshing a session that lives on a Home account', () => {
  async function tokensOf(sub: string) {
    return { access: await home.syncToken(sub), id: await home.idToken(sub) };
  }

  async function signedIn() {
    const user = await homeUser();
    const exchanged = await exchange(t, user.tokens);
    return { ...user, refreshToken: exchanged.json.refresh_token as string };
  }

  it('signs the session out for blocked, removed and unknown accounts and for lost access', async () => {
    const blocked = await signedIn();
    home.accounts.get(blocked.sub)!.active = false;
    expect(await refresh(t, blocked.refreshToken)).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    const noAccess = await signedIn();
    home.accounts.get(noAccess.sub)!.access = false;
    expect((await refresh(t, noAccess.refreshToken)).json.error).toBe('invalid_grant');
    const removed = await signedIn();
    home.accounts.delete(removed.sub);
    expect((await refresh(t, removed.refreshToken)).json.error).toBe('invalid_grant');
    // The session is gone for good: access restored at Home needs a new sign-in.
    home.accounts.get(noAccess.sub)!.access = true;
    expect((await refresh(t, noAccess.refreshToken)).json.error_description).toBe(
      'Token has been expired or revoked.',
    );
    expect((await exchange(t, await tokensOf(noAccess.sub))).status).toBe(200);
  });

  it('signs out a session of an account never linked to Home', async () => {
    const legacy = await t.app
      .get(AccountsService)
      .createExternal(
        { email: uniqueEmail('legacy'), displayName: 'Legacy', locale: 'en' },
        META,
        'test',
      );
    const session = await startLegacySession(legacy.id);
    expect(await refresh(t, session)).toMatchObject({
      status: 400,
      json: { error: 'invalid_grant' },
    });
    // Without Home configured nothing changes for such a session.
    expect(
      (await refresh(unconfigured, await startLegacySession(legacy.id, unconfigured))).status,
    ).toBe(200);
  });

  async function startLegacySession(accountId: string, app: TestApp = t) {
    const { refreshToken } = await app.app
      .get(TokensService)
      .createSession(accountId, 'nexus-browser', ['ext'], META);
    return refreshToken;
  }

  it('answers 503 while Home is down and keeps the session for later', async () => {
    const user = await signedIn();
    home.failWith = 502;
    expect(await refresh(t, user.refreshToken)).toMatchObject({
      status: 503,
      json: { error: 'temporarily_unavailable' },
    });
    home.failWith = undefined;
    expect((await refresh(t, user.refreshToken)).status).toBe(200);
  });

  it('fails clearly when the application key is missing', async () => {
    const keyless = await startApp({ DANACO_NEXUS_1_HOME_ISSUER: home.issuer });
    try {
      const user = await homeUser();
      const exchanged = await exchange(keyless, user.tokens);
      expect(exchanged.status).toBe(200);
      expect(await refresh(keyless, exchanged.json.refresh_token)).toMatchObject({
        status: 503,
        json: { error: 'temporarily_unavailable' },
      });
    } finally {
      await keyless.close();
    }
  });

  it('takes the name and e-mail from Home, but not an address another account holds', async () => {
    const user = await signedIn();
    const id = (await t.app.get(HomeLinks).accountOf(user.sub))!;
    const account = home.accounts.get(user.sub)!;
    account.name = 'Nowe Imię';
    const newEmail = uniqueEmail('renamed').toUpperCase();
    account.email = newEmail;
    expect((await refresh(t, user.refreshToken)).status).toBe(200);
    const [row] = await db.select().from(accounts).where(eq(accounts.id, id));
    expect(row).toMatchObject({ displayName: 'Nowe Imię', email: newEmail.toLowerCase() });

    const holder = await t.app
      .get(AccountsService)
      .createExternal(
        { email: uniqueEmail('holder'), displayName: 'Holder', locale: 'en' },
        META,
        'test',
      );
    account.email = holder.email;
    expect((await refresh(t, user.refreshToken)).status).toBe(200);
    const [kept] = await db.select().from(accounts).where(eq(accounts.id, id));
    expect(kept!.email).toBe(newEmail.toLowerCase());
    // Nothing to change: no write, no error.
    account.email = kept!.email;
    expect((await refresh(t, user.refreshToken)).status).toBe(200);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
