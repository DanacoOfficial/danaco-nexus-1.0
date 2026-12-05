// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/home/home.client.ts
// Responsibility:   Implements home.client.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '@nexus/service-kit';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';

/** Application name Nexus Home knows this product by (`aplikacja` in the accounts contract). */
export const HOME_APPLICATION = 'nexus-one';
export const HOME_SYNC_AUDIENCE = 'nexus-one-sync';
export const HOME_SYNC_SCOPE = 'nexus.sync';
export const HOME_ACCESS_TOKEN_TYPE = 'at+jwt';
export const HOME_ID_TOKEN_TYPE = 'JWT';

const REQUEST_TIMEOUT_MS = 5_000;
/** Plan lookup during token verification: shorter, because the answer is not worth a wait. */
export const PLAN_REQUEST_TIMEOUT_MS = 1_500;

/** Home's answer to "who is this and may they use the application" (`Dostep` in the contract). */
const accessSchema = z.object({
  sub: z.uuid(),
  aplikacja: z.string(),
  dostep: z.boolean(),
  powod: z.enum(['konto_nieznane', 'konto_nieaktywne']).nullable(),
  konto_aktywne: z.boolean(),
  /** Plan code of the account; `null` for plans below the paid agent plans and for unknown accounts. */
  plan: z.string().nullable().optional(),
  /** Limits of the plan as 0/1 and counts (`synchronizacja`, `wersjonowanie`, …); Home may omit them. */
  limity: z.record(z.string(), z.number()).nullable().optional(),
  email: z.string().nullable(),
  email_verified: z.boolean(),
  name: z.string().nullable(),
});

export type HomeAccess = z.infer<typeof accessSchema>;

/** Home unreachable or off the contract. */
export class HomeUnavailableError extends DomainError {
  constructor(detail: string) {
    super('home_unavailable', 503, 'Nexus Home is unavailable', detail);
  }
}

/** Token not alive or wrong application key. */
export class HomeRejectedError extends DomainError {
  constructor(detail: string) {
    super('home_rejected', 401, 'Nexus Home rejected the credential', detail);
  }
}

/**
 * Talks to Nexus Home, the only place accounts live (accounts contract, `umowy/konta`): verifies
 * the ES256 tokens it issues against its JWKS and asks it whether an account may use Nexus One.
 */
@Injectable()
export class HomeClient {
  private keys: JWTVerifyGetKey | undefined;

  constructor(@Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig) {}

  get configured(): boolean {
    return this.config.DANACO_NEXUS_1_HOME_ISSUER !== undefined;
  }

  get issuer(): string {
    return this.origin(this.config.DANACO_NEXUS_1_HOME_ISSUER!);
  }

  get clientIds(): string[] {
    return this.config.DANACO_NEXUS_1_HOME_CLIENT_IDS;
  }

  private origin(url: string): string {
    return url.replace(/\/+$/, '');
  }

  private apiUrl(path: string): URL {
    return new URL(path, `${this.origin(this.config.DANACO_NEXUS_1_HOME_API_URL ?? this.issuer)}/`);
  }

  /** Verifies a Home JWT: JWKS signature, `typ` (access vs ID token), issuer, audience, expiry. */
  async verify(
    token: string,
    audience: string | string[],
    typ: typeof HOME_ACCESS_TOKEN_TYPE | typeof HOME_ID_TOKEN_TYPE,
  ): Promise<JWTPayload> {
    this.keys ??= createRemoteJWKSet(
      new URL(this.config.DANACO_NEXUS_1_HOME_JWKS_URL ?? `${this.issuer}/.well-known/jwks.json`),
      { cacheMaxAge: 300_000 },
    );
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience,
      typ,
      algorithms: ['ES256'],
      clockTolerance: 5,
    });
    return payload;
  }

  /**
   * Verifies the `logout_token` of a back-channel logout: JWKS signature (ES256), `typ=logout+jwt`,
   * issuer and an audience that is one of the clients of Nexus One. The claims (`events`, no `nonce`,
   * `jti`) are checked by the receiver.
   */
  async verifyLogoutToken(token: string): Promise<JWTPayload> {
    this.keys ??= createRemoteJWKSet(
      new URL(this.config.DANACO_NEXUS_1_HOME_JWKS_URL ?? `${this.issuer}/.well-known/jwks.json`),
      { cacheMaxAge: 300_000 },
    );
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience: this.clientIds,
      typ: 'logout+jwt',
      algorithms: ['ES256'],
      clockTolerance: 5,
      requiredClaims: ['iat', 'jti'],
    });
    return payload;
  }

  /**
   * Access decision for the owner of an access token (`GET /api/access/me`). A signed-out or
   * revoked token gets 401 here: revocation shows although the token still verifies.
   */
  accessOfToken(accessToken: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<HomeAccess> {
    const url = this.apiUrl('api/access/me');
    url.searchParams.set('aplikacja', HOME_APPLICATION);
    return this.access(url, accessToken, timeoutMs);
  }

  /** Access decision for an account known by `sub`; the application key names the application. */
  accessOfAccount(sub: string): Promise<HomeAccess> {
    const key = this.config.DANACO_NEXUS_1_HOME_APP_KEY;
    if (!key) throw new HomeUnavailableError('The Nexus Home application key is not configured');
    return this.access(this.apiUrl(`api/access/accounts/${encodeURIComponent(sub)}`), key);
  }

  private async access(
    url: URL,
    bearer: string,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<HomeAccess> {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { authorization: `Bearer ${bearer}`, accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new HomeUnavailableError('Nexus Home did not answer');
    }
    if (response.status === 401)
      throw new HomeRejectedError('Nexus Home does not accept the token');
    if (!response.ok) throw new HomeUnavailableError(`Nexus Home answered ${response.status}`);
    const parsed = accessSchema.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) throw new HomeUnavailableError('Nexus Home sent an unexpected answer');
    return parsed.data;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
