import { ForbiddenError, JwtVerifier, UnauthorizedError, type Principal } from '@nexus/service-kit';
import { decodeJwt, errors as joseErrors } from 'jose';
import { HOME_SYNC_AUDIENCE, HOME_SYNC_SCOPE, type HomeClient } from '../home/home.client.js';
import type { HomeLinks } from '../home/home-links.js';
import { SYNC_SCOPE } from './sync.controller.js';

/**
 * Sync accepts the tokens it issued itself (Chromium's Gaia flow) and, next to them, the access
 * tokens of Nexus Home meant for it (`aud=nexus-one-sync`, scope `nexus.sync`), verified against
 * Home's JWKS. A Home token names the person by `sub`; the local account behind it is the one
 * linked at the first sign-in. Revocation at Home shows when the token expires or is refreshed.
 */
export class HomeAwareJwtVerifier extends JwtVerifier {
  constructor(
    options: ConstructorParameters<typeof JwtVerifier>[0], // bramka: bez-mutacji — index into a type, not a value
    private readonly home: HomeClient,
    private readonly links: HomeLinks,
  ) {
    super(options);
  }

  override async verify(token: string): Promise<Principal> {
    if (!this.home.configured || this.issuerOf(token) !== this.home.issuer)
      return super.verify(token);
    let payload;
    try {
      payload = await this.home.verify(token, HOME_SYNC_AUDIENCE);
    } catch (error) {
      const expired = error instanceof joseErrors.JWTExpired;
      throw new UnauthorizedError(
        expired ? 'token_expired' : 'invalid_token',
        expired ? 'Access token expired' : 'Access token is not valid',
      );
    }
    const accountId = await this.links.accountOf(String(payload.sub));
    if (!accountId)
      throw new ForbiddenError(
        'account_not_linked',
        'Sign in to Nexus One with this Nexus Home account first',
      );
    const scopes = typeof payload.scope === 'string' ? payload.scope.split(' ') : [];
    return {
      accountId,
      sessionId: String(payload.sid ?? ''),
      scopes: scopes.includes(HOME_SYNC_SCOPE) ? [SYNC_SCOPE] : [],
      amr: ['ext'],
      plan: 'free',
    };
  }

  private issuerOf(token: string): string | undefined {
    try {
      return decodeJwt(token).iss?.replace(/\/+$/, '');
    } catch {
      return undefined;
    }
  }
}
