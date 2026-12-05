// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/home.test.ts
// Responsibility:   Implements home.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createLocalJWKSet, exportJWK, generateKeyPair, type JWK, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { HomeUnavailableError, homeAccounts, homeTokenVerifier } from './home.js';
import { toProblem } from './problem.js';
import { HOME_ISSUER, testConfig } from './test-support/harness.js';

async function setup() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  const verify = homeTokenVerifier(testConfig(), createLocalJWKSet({ keys: [jwk] }));
  const sign = (
    claims: Record<string, unknown>,
    options: { audience?: string | string[]; issuer?: string; typ?: string; subject?: string | null } = {},
  ) => {
    const jwt = new SignJWT({ scope: 'openid nexus.mail', client_id: 'nexus-mail-web', ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: options.typ ?? 'at+jwt' })
      .setIssuer(options.issuer ?? HOME_ISSUER)
      .setAudience(options.audience ?? 'nexus-mail')
      .setIssuedAt()
      .setExpirationTime('2m');
    if (options.subject !== null) jwt.setSubject(options.subject ?? 'konto-1');
    return jwt.sign(privateKey);
  };
  return { verify, sign };
}

describe('Nexus Home access tokens', () => {
  it('returns the account, client and scopes of a token for Nexus Mail', async () => {
    const { verify, sign } = await setup();
    expect(await verify(await sign({}))).toEqual({
      subject: 'konto-1',
      clientId: 'nexus-mail-web',
      scopes: ['openid', 'nexus.mail'],
      // The session of Home (`sid`) the token belongs to, for the back-channel logout; this token names none.
      sessionId: null,
    });
    expect(await verify(await sign({ client_id: 'nexus-mail-mobile' }))).toMatchObject({
      clientId: 'nexus-mail-mobile',
    });
  });

  it('accepts the token Home issues to the webmail: audiences of both resources, the assistant scope and sid', async () => {
    const { verify, sign } = await setup();
    // HOME_SCOPE of the webmail asks for nexus.mail and nexus.assistant, so Home names both audiences, the Nexus API
    // first, and states the refresh family as `sid`, the same value its back-channel logout tokens carry.
    const token = await sign(
      { scope: 'openid email profile offline_access nexus.mail nexus.assistant', sid: 'rodzina-1' },
      { audience: ['nexus-api', 'nexus-mail'] },
    );
    expect(await verify(token)).toEqual({
      subject: 'konto-1',
      clientId: 'nexus-mail-web',
      scopes: ['openid', 'email', 'profile', 'offline_access', 'nexus.mail', 'nexus.assistant'],
      sessionId: 'rodzina-1',
    });
    expect(await verify(await sign({}, { audience: ['nexus-api', 'nexus-one-sync'] }))).toBeNull();
  });

  it('refuses tokens of other applications, audiences, issuers, types and without the scope', async () => {
    const { verify, sign } = await setup();
    expect(await verify(await sign({ client_id: 'nexus-one-desktop' }))).toBeNull();
    expect(await verify(await sign({ client_id: 7 }))).toBeNull();
    expect(await verify(await sign({ scope: 'openid nexus.sync' }))).toBeNull();
    expect(await verify(await sign({ scope: ['nexus.mail'] }))).toBeNull();
    expect(await verify(await sign({}, { audience: 'nexus-api' }))).toBeNull();
    expect(await verify(await sign({}, { issuer: 'https://evil.example' }))).toBeNull();
    expect(await verify(await sign({}, { typ: 'JWT' }))).toBeNull();
    expect(await verify(await sign({}, { subject: null }))).toBeNull();
    expect(await verify('a.b.c')).toBeNull();
  });

  it('refuses a token without an expiry', async () => {
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
    const verify = homeTokenVerifier(testConfig(), createLocalJWKSet({ keys: [jwk] }));
    const unexpiring = await new SignJWT({ scope: 'nexus.mail', client_id: 'nexus-mail-web' })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
      .setIssuer(HOME_ISSUER)
      .setAudience('nexus-mail')
      .setSubject('konto-1')
      .sign(privateKey);
    expect(await verify(unexpiring)).toBeNull();
  });

  it('accepts the issuer with a trailing slash and builds a remote key set by default', async () => {
    const { sign } = await setup();
    const verify = homeTokenVerifier(testConfig({ HOME_ISSUER: `${HOME_ISSUER}/` }));
    expect(typeof verify).toBe('function');
    expect(await verify(await sign({}, { issuer: 'https://evil.example' }))).toBeNull();
  });
});

describe('Nexus Home access decisions', () => {
  // Answer shaped as `Dostep` of the account contract (plans of 07.10.2026): a `free` account has no
  // assistant plan, yet every active account has access to Nexus Mail.
  const decision = {
    sub: 'konto-1',
    aplikacja: 'nexus-mail',
    dostep: true,
    powod: null,
    konto_aktywne: true,
    plan: null,
    nexus_active: false,
    nexus_uslugi: [],
    nexus_krotnosc_agenta: 0,
    aplikacje: ['nexus', 'nexus-one', 'nexus-mail'],
    grupa: null,
    email: 'ewa@example.com',
    email_verified: true,
    name: 'Ewa',
  };

  function home(status: number, body: unknown = decision) {
    const calls: { url: string; authorization: string | null }[] = [];
    const fetchImpl = ((url: string, init?: RequestInit) => {
      calls.push({ url, authorization: new Headers(init?.headers).get('authorization') });
      return Promise.resolve(Response.json(body, { status }));
    }) as typeof fetch;
    return { calls, accounts: homeAccounts(testConfig({ HOME_ISSUER: `${HOME_ISSUER}/` }), fetchImpl) };
  }

  it('asks with the person token for Nexus Mail and maps the answer', async () => {
    const { calls, accounts } = home(200);
    expect(await accounts.byToken('person-token')).toEqual({
      subject: 'konto-1',
      access: true,
      reason: null,
      email: 'ewa@example.com',
      name: 'Ewa',
    });
    expect(calls).toEqual([
      { url: `${HOME_ISSUER}/api/access/me?aplikacja=nexus-mail`, authorization: 'Bearer person-token' },
    ]);
  });

  it('decides on access alone, whatever the plan and services of the account', async () => {
    const ultra = {
      ...decision,
      plan: 'ultra',
      nexus_active: true,
      nexus_uslugi: ['agent'],
      nexus_krotnosc_agenta: 20,
    };
    expect(await home(200, ultra).accounts.byToken('t')).toEqual(await home(200).accounts.byToken('t'));
  });

  it('treats 401 as an ended session and other errors as Home being unavailable', async () => {
    expect(await home(401).accounts.byToken('t')).toBeNull();
    await expect(home(503).accounts.byToken('t')).rejects.toBeInstanceOf(HomeUnavailableError);
    await expect(home(200, { sub: 1 }).accounts.byToken('t')).rejects.toBeInstanceOf(HomeUnavailableError);
    const unreachable = homeAccounts(testConfig(), () => Promise.reject(new TypeError('fetch failed')));
    await expect(unreachable.byToken('t')).rejects.toMatchObject({ name: 'HomeUnavailableError', status: 0 });
    const garbled = homeAccounts(testConfig(), () => Promise.resolve(new Response('<html>')));
    await expect(garbled.bySubject('x')).rejects.toBeInstanceOf(HomeUnavailableError);
  });

  it('reports Home being unavailable as 502, not as an error of the request', () => {
    expect(toProblem(new HomeUnavailableError(0), '/v1/me/mail-token')).toMatchObject({
      status: 502,
      type: 'https://docs.danaco-nexus.pl/nexus-mail/problems/home-unavailable',
    });
  });

  it('asks about an account with the application key', async () => {
    const deleted = { ...decision, dostep: false, powod: 'konto_nieznane', email: null, name: null };
    const { calls, accounts } = home(200, deleted);
    expect(await accounts.bySubject('konto/1')).toMatchObject({ access: false, reason: 'konto_nieznane' });
    expect(calls[0]).toEqual({
      url: `${HOME_ISSUER}/api/access/accounts/account%2F1`,
      authorization: `Bearer nxa_${'k'.repeat(43)}`,
    });
    await expect(home(401).accounts.bySubject('x')).rejects.toMatchObject({ status: 401 });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
