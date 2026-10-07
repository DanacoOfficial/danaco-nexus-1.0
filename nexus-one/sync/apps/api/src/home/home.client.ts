import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '@nexus/service-kit';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';

/** Application name Nexus Home knows this product by (`aplikacja` in the accounts contract). */
export const HOME_APPLICATION = 'nexus-one';
/** Audience of Home access tokens meant for the Sync server. */
export const HOME_SYNC_AUDIENCE = 'nexus-one-sync';
/** Scope of a Home access token that allows Sync. */
export const HOME_SYNC_SCOPE = 'nexus.sync';

const REQUEST_TIMEOUT_MS = 5_000;

/** Home's answer to "who is this and may they use the application" (`Dostep` in the contract). */
const accessSchema = z.object({
  sub: z.uuid(),
  aplikacja: z.string(),
  dostep: z.boolean(),
  powod: z.enum(['konto_nieznane', 'konto_nieaktywne']).nullable(),
  konto_aktywne: z.boolean(),
  email: z.string().nullable(),
  email_verified: z.boolean(),
  name: z.string().nullable(),
});

export type HomeAccess = z.infer<typeof accessSchema>;

/** Home answered with something other than the contract, or could not be reached. */
export class HomeUnavailableError extends DomainError {
  constructor(detail: string) {
    super('home_unavailable', 503, 'Nexus Home is unavailable', detail);
  }
}

/** Home refused the credential (token not alive, wrong application key). */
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
    return this.config.NEXUS_HOME_ISSUER !== undefined;
  }

  get issuer(): string {
    return this.origin(this.config.NEXUS_HOME_ISSUER!);
  }

  get clientIds(): string[] {
    return this.config.NEXUS_HOME_CLIENT_IDS;
  }

  private origin(url: string): string {
    return url.replace(/\/+$/, '');
  }

  private apiUrl(path: string): URL {
    return new URL(path, `${this.origin(this.config.NEXUS_HOME_API_URL ?? this.issuer)}/`);
  }

  /** Verifies a JWT issued by Home (signature from its JWKS, issuer, audience, expiry). */
  async verify(token: string, audience: string | string[]): Promise<JWTPayload> {
    this.keys ??= createRemoteJWKSet(
      new URL(this.config.NEXUS_HOME_JWKS_URL ?? `${this.issuer}/.well-known/jwks.json`),
      { cacheMaxAge: 300_000 },
    );
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience,
      algorithms: ['ES256'],
      clockTolerance: 5,
    });
    return payload;
  }

  /**
   * Access decision for the owner of an access token (`GET /api/dostep/ja`). A token that was
   * signed out, belongs to a revoked family or to a blocked account gets 401 here, which is how
   * revocation becomes visible although the token itself still verifies.
   */
  accessOfToken(accessToken: string): Promise<HomeAccess> {
    const url = this.apiUrl('api/dostep/ja');
    url.searchParams.set('aplikacja', HOME_APPLICATION);
    return this.access(url, accessToken);
  }

  /** Access decision for an account known by `sub`; the application key names the application. */
  accessOfAccount(sub: string): Promise<HomeAccess> {
    const key = this.config.NEXUS_HOME_APP_KEY;
    if (!key) throw new HomeUnavailableError('The Nexus Home application key is not configured');
    return this.access(this.apiUrl(`api/dostep/konta/${encodeURIComponent(sub)}`), key);
  }

  private async access(url: URL, bearer: string): Promise<HomeAccess> {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { authorization: `Bearer ${bearer}`, accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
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
