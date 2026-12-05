// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/support/home.ts
// Responsibility:   Implements home.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey, type JWK } from 'jose';

export interface FakeHomeAccount {
  email: string;
  name: string;
  emailVerified: boolean;
  /** Blocked at Home (`active=false`). */
  active: boolean;
  /** Account may use Nexus One. */
  access: boolean;
}

export interface HomeRequest {
  path: string;
  authorization: string | undefined;
  application: string | null;
}

export const HOME_KEY_ID = 'home-1';
export const HOME_APP_KEY = `nxa_${'k'.repeat(43)}`;
/** Audiences of Home access tokens (`resource`); any other audience is a client of an ID token. */
const HOME_RESOURCES = ['nexus-api', 'nexus-one-sync', 'nexus-mail'];
/** `LimityPlanu` of the plan `free` in the accounts contract: no assistant, no synchronisation of files. */
const FREE_PLAN_LIMITS = {
  zadania_rownolegle: 0,
  automatyzacje: 0,
  konta: 1,
  przestrzen_mb: 0,
  skrzynki: 1,
  wersjonowanie: 0,
  synchronizacja: 0,
};

/**
 * Nexus Home as Nexus One sees it through the accounts contract: ES256 key set, access decisions
 * for a token (`/api/access/me`) and for an account with the application key. Answers carry every
 * field of the contract so the contract test can check them against `openapi.yaml`.
 */
export class FakeHome {
  issuer = '';
  jwk!: JWK;
  readonly accounts = new Map<string, FakeHomeAccount>();
  /** Access tokens Home no longer honours (signed out, revoked family). */
  readonly revokedTokens = new Set<string>();
  readonly requests: HomeRequest[] = [];
  /** Status Home answers every access question with, to simulate an outage. */
  failWith: number | undefined;
  /** Replaces the body of access answers, to simulate a Home that breaks the contract. */
  rawBody: string | undefined;
  /** Sub Home claims in access answers regardless of the account asked about. */
  answerAboutSub: string | undefined;
  private key!: CryptoKey;
  private server!: Server;

  async start(): Promise<this> {
    const { publicKey, privateKey } = await generateKeyPair('ES256', { extractable: true });
    this.key = privateKey;
    this.jwk = { ...(await exportJWK(publicKey)), kid: HOME_KEY_ID, alg: 'ES256', use: 'sig' };
    this.server = createServer((req, res) => this.handle(req, res));
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    this.issuer = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
    return this;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  addAccount(sub: string, overrides: Partial<FakeHomeAccount> = {}): FakeHomeAccount {
    const account = {
      email: `${sub}@home.test`,
      name: 'Ala',
      emailVerified: true,
      active: true,
      access: true,
      ...overrides,
    };
    this.accounts.set(sub, account);
    return account;
  }

  /** Signs like Home: access tokens carry `typ=at+jwt` (RFC 9068), ID tokens `typ=JWT`. */
  sign(
    claims: Record<string, unknown>,
    audience: string | string[],
    options: { key?: CryptoKey; issuer?: string; expiresIn?: string; typ?: string } = {},
  ): Promise<string> {
    const resource = [audience].flat().some((aud) => HOME_RESOURCES.includes(aud));
    return new SignJWT(claims)
      .setProtectedHeader({
        alg: 'ES256',
        kid: HOME_KEY_ID,
        typ: options.typ ?? (resource ? 'at+jwt' : 'JWT'),
      })
      .setIssuer(options.issuer ?? this.issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(options.expiresIn ?? '15m')
      .sign(options.key ?? this.key);
  }

  /** Access token as `/oauth/token` issues it for `resource=nexus-one-sync`. */
  syncToken(sub: string, overrides: { scope?: string; audience?: string; sid?: string } = {}) {
    return this.sign(
      {
        sub,
        client_id: 'nexus-one-desktop',
        scope: overrides.scope ?? 'nexus.sync',
        sid: overrides.sid ?? crypto.randomUUID(),
        jti: crypto.randomUUID(),
      },
      overrides.audience ?? 'nexus-one-sync',
    );
  }

  idToken(sub: string, claims: Record<string, unknown> = {}, audience = 'nexus-one-desktop') {
    const account = this.accounts.get(sub);
    return this.sign(
      {
        sub,
        azp: audience,
        sid: crypto.randomUUID(),
        auth_time: Math.floor(Date.now() / 1000),
        email: account?.email,
        email_verified: account?.emailVerified,
        name: account?.name,
        ...claims,
      },
      audience,
    );
  }

  /** The decision Home gives for a sub, in the shape of `Dostep` in the contract. */
  decision(sub: string, application: string) {
    const account = this.accounts.get(this.answerAboutSub ?? sub);
    const known = account !== undefined;
    const active = known && account.active;
    return {
      sub: this.answerAboutSub ?? sub,
      aplikacja: application,
      dostep: active && account.access,
      powod: !known ? 'konto_nieznane' : !active ? 'konto_nieaktywne' : null,
      konto_aktywne: active,
      // An active account always has a plan, `free` without a paid one: no assistant, so no `agent`
      // service; `plan` and `limity` are null only for a blocked or unknown account (accounts contract).
      plan: active ? 'free' : null,
      limity: active ? FREE_PLAN_LIMITS : null,
      nexus_active: false,
      nexus_uslugi: [],
      nexus_krotnosc_agenta: 0,
      aplikacje: active && account.access ? ['nexus', 'nexus-one', 'nexus-mail'] : [],
      grupa: null,
      email: active ? account.email : null,
      email_verified: active ? account.emailVerified : false,
      name: active ? account.name : null,
      // Acceptance of the data processing agreements at sign-up; `null` for an account without one
      // (start and moved accounts) and for an unknown account (accounts contract, `powierzenie`).
      powierzenie: null,
    };
  }

  private reply(res: ServerResponse, status: number, body: unknown, extra = {}) {
    res
      .writeHead(status, {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        ...extra,
      })
      .end(typeof body === 'string' ? body : JSON.stringify(body));
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', this.issuer);
    if (url.pathname === '/.well-known/jwks.json')
      return this.reply(res, 200, { keys: [this.jwk] }, { 'cache-control': 'public, max-age=300' });
    if (!url.pathname.startsWith('/api/access/')) return this.reply(res, 404, { detail: 'brak' });
    this.requests.push({
      path: url.pathname,
      authorization: req.headers.authorization,
      application: url.searchParams.get('aplikacja'),
    });
    if (this.failWith) return this.reply(res, this.failWith, { detail: 'awaria' });
    const bearer = (req.headers.authorization ?? '').replace(/^Bearer /i, '');
    const unauthorized = () =>
      this.reply(
        res,
        401,
        { detail: 'Token nieprawidłowy lub wygasły.' },
        {
          'www-authenticate': 'Bearer error="invalid_token"',
        },
      );
    const application = url.searchParams.get('aplikacja') ?? 'nexus-one';
    if (url.pathname === '/api/access/me') {
      if (this.revokedTokens.has(bearer)) return unauthorized();
      const claims = JSON.parse(
        Buffer.from(bearer.split('.')[1] ?? '', 'base64url').toString() || '{}',
      );
      const sub = String(claims.sub);
      const account = this.accounts.get(sub);
      if (!account?.active) return unauthorized();
      return this.reply(res, 200, this.rawBody ?? this.decision(sub, application));
    }
    if (bearer !== HOME_APP_KEY) return unauthorized();
    const sub = decodeURIComponent(url.pathname.slice('/api/access/accounts/'.length));
    return this.reply(res, 200, this.rawBody ?? this.decision(sub, application));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
