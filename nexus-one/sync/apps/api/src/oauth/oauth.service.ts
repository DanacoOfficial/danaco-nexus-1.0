import { Inject, Injectable } from '@nestjs/common';
import {
  DomainError,
  JwtVerifier,
  randomToken,
  sha256,
  UnauthorizedError,
} from '@nexus/service-kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { AccountsService, type AccountRow } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { authorizationCodes, devices, sessions } from '../database/schema.js';
import { SigningKeysService } from '../keys/signing-keys.service.js';
import { SCOPE_AUDIENCES, TokensService, type Audience } from '../tokens/tokens.service.js';

export const AUTHORIZATION_CODE_TTL_MS = 60_000;
export const USERINFO_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

/** OAuth 2.0 error (RFC 6749 §5.2); the Gaia token fetcher in Chromium parses this shape. */
export class OAuthError extends DomainError {
  constructor(
    readonly error:
      | 'invalid_request'
      | 'invalid_client'
      | 'invalid_grant'
      | 'unsupported_grant_type'
      | 'invalid_scope'
      | 'invalid_token',
    description: string,
    status = 400,
  ) {
    super(error, status, description, description);
  }
}

export interface AuthorizeRequest {
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  deviceName?: string | undefined;
  platform?: string | undefined;
}

export interface TokenResponse {
  access_token: string;
  expires_in: number;
  token_type: 'Bearer';
  scope: string;
  id_token?: string;
  refresh_token?: string;
}

/**
 * Authorization server for the Nexus One Browser (public client, PKCE S256, ADR-0019).
 * Endpoints mirror the Gaia OAuth2 contract so Chromium's IdentityManager and Sync engine work
 * unmodified against Nexus Account.
 */
@Injectable()
export class OAuthService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly tokens: TokensService,
    private readonly keys: SigningKeysService,
    private readonly accounts: AccountsService,
    private readonly audit: AuditService,
    private readonly verifier: JwtVerifier,
    private readonly clock: Clock,
  ) {}

  get browserRedirectUri(): string {
    return `${this.config.PUBLIC_ORIGIN}/browser-signin/complete`;
  }

  validateAuthorizeRequest(request: AuthorizeRequest): void {
    if (request.clientId !== this.config.BROWSER_CLIENT_ID)
      throw new OAuthError('invalid_client', 'Unknown client');
    if (request.redirectUri !== this.browserRedirectUri)
      throw new OAuthError('invalid_request', 'redirect_uri is not registered for this client');
    if (
      request.codeChallengeMethod !== 'S256' ||
      !/^[A-Za-z0-9_-]{43}$/.test(request.codeChallenge)
    ) {
      throw new OAuthError('invalid_request', 'PKCE with S256 is required');
    }
  }

  /** Issues a single-use authorization code for an account that completed sign-in. */
  async issueCode(
    accountId: string,
    request: AuthorizeRequest,
    amr: string[],
    meta: RequestMeta,
  ): Promise<string> {
    this.validateAuthorizeRequest(request);
    const code = randomToken();
    await this.db.insert(authorizationCodes).values({
      codeHash: sha256(code),
      accountId,
      clientId: request.clientId,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      scope: [
        request.scope,
        request.deviceName ? `device:${request.deviceName}` : '',
        request.platform ? `platform:${request.platform}` : '',
      ]
        .filter(Boolean)
        .join(' '),
      amr,
      expiresAt: new Date(this.clock.now().getTime() + AUTHORIZATION_CODE_TTL_MS),
    });
    await this.audit.record('browser_signin', accountId, meta, { stage: 'code_issued' });
    return code;
  }

  private audiences(scopes: string[]): Audience[] {
    const mapped = [
      ...new Set(
        scopes.map((scope) => SCOPE_AUDIENCES[scope]).filter((a): a is Audience => a !== undefined),
      ),
    ];
    return mapped.length > 0 ? mapped : ['account'];
  }

  private async idToken(account: AccountRow, clientId: string): Promise<string> {
    return this.keys.sign(
      {
        sub: account.id,
        email: account.email,
        email_verified: account.emailVerifiedAt !== null,
        name: account.displayName,
      },
      this.tokens.issuer,
      clientId,
      3600,
    );
  }

  async exchangeCode(
    input: { clientId: string; code: string; codeVerifier: string; redirectUri: string },
    meta: RequestMeta,
  ): Promise<TokenResponse> {
    if (input.clientId !== this.config.BROWSER_CLIENT_ID)
      throw new OAuthError('invalid_client', 'Unknown client', 401);
    const now = this.clock.now();
    const [row] = await this.db
      .delete(authorizationCodes)
      .where(
        and(
          eq(authorizationCodes.codeHash, sha256(input.code)),
          gt(authorizationCodes.expiresAt, now),
        ),
      )
      .returning();
    if (!row || row.clientId !== input.clientId || row.redirectUri !== input.redirectUri)
      throw new OAuthError('invalid_grant', 'Invalid authorization code');
    const challenge = createHash('sha256').update(input.codeVerifier).digest('base64url');
    if (challenge !== row.codeChallenge)
      throw new OAuthError('invalid_grant', 'PKCE verification failed');
    const account = await this.accounts.findById(row.accountId);
    const parts = row.scope.split(' ');
    const deviceName = parts.find((p) => p.startsWith('device:'))?.slice(7) ?? 'Nexus One';
    const platform = parts.find((p) => p.startsWith('platform:'))?.slice(9) ?? 'unknown';
    const scopes = parts.filter((p) => !p.includes(':') || p.startsWith('https:'));
    const deviceId = uuidv7();
    await this.db
      .insert(devices)
      .values({ id: deviceId, accountId: account.id, name: deviceName, platform });
    const { sessionId, refreshToken } = await this.tokens.createSession(
      account.id,
      input.clientId,
      row.amr,
      meta,
      deviceId,
    );
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(
      account.id,
      sessionId,
      'account',
      scopes,
      row.amr,
    );
    await this.audit.record('browser_signin', account.id, meta, {
      stage: 'tokens_issued',
      deviceId,
    });
    return {
      access_token: accessToken,
      expires_in: expiresIn,
      token_type: 'Bearer',
      scope: scopes.join(' '),
      refresh_token: refreshToken,
      id_token: await this.idToken(account, input.clientId),
    };
  }

  /** Access token for the requested scopes; the refresh token is not rotated (ADR-0019). */
  async refresh(
    input: { clientId: string; refreshToken: string; scope?: string | undefined },
    meta: RequestMeta,
  ): Promise<TokenResponse> {
    let exchanged;
    try {
      exchanged = await this.tokens.exchangeRefreshToken(input.refreshToken, false, meta);
    } catch {
      throw new OAuthError('invalid_grant', 'Token has been expired or revoked.');
    }
    if (exchanged.clientId !== input.clientId)
      throw new OAuthError('invalid_grant', 'Token was issued to another client');
    const scopes = (input.scope ?? 'openid').split(' ').filter(Boolean);
    const audiences = this.audiences(scopes);
    // One token per request; Chromium requests one scope set per consumer (sync, userinfo, ...).
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(
      exchanged.accountId,
      exchanged.sessionId,
      audiences[0]!,
      scopes,
      exchanged.amr,
    );
    const deviceId = await this.sessionDevice(exchanged.sessionId);
    if (deviceId)
      await this.db
        .update(devices)
        .set({ lastSeenAt: this.clock.now() })
        .where(eq(devices.id, deviceId));
    const account = await this.accounts.findById(exchanged.accountId);
    return {
      access_token: accessToken,
      expires_in: expiresIn,
      token_type: 'Bearer',
      scope: scopes.join(' '),
      id_token: await this.idToken(account, input.clientId),
    };
  }

  private async sessionDevice(sessionId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ deviceId: sessions.deviceId })
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
    return row?.deviceId ?? null;
  }

  async revoke(token: string): Promise<void> {
    await this.tokens.revokeRefreshToken(token);
  }

  /** Gaia-compatible user info (fields parsed by components/signin account_info_util.cc). */
  async userInfo(accessToken: string) {
    const principal = await this.verifier.verify(accessToken).catch(() => {
      throw new OAuthError('invalid_token', 'Invalid access token', 401);
    });
    const account = await this.accounts.findById(principal.accountId);
    return {
      id: account.id,
      sub: account.id,
      email: account.email,
      verified_email: account.emailVerifiedAt !== null,
      name: account.displayName,
      given_name: account.displayName.split(' ')[0],
      locale: account.locale,
      picture: `${this.config.PUBLIC_ORIGIN}/v1/avatars/${account.id}`,
      // Chromium registers accounts with a hosted domain for cloud policy at Google's device
      // management server; Nexus has none, so every account is unmanaged (ADR-0028: business
      // profiles use platform policies).
      hd: 'NO_HOSTED_DOMAIN',
    };
  }

  async tokenInfo(accessToken: string) {
    const principal = await this.verifier.verify(accessToken).catch(() => {
      throw new UnauthorizedError('invalid_token', 'Invalid access token');
    });
    const account = await this.accounts.findById(principal.accountId);
    return {
      issued_to: this.config.BROWSER_CLIENT_ID,
      audience: this.config.BROWSER_CLIENT_ID,
      user_id: account.id,
      scope: principal.scopes.join(' '),
      email: account.email,
      verified_email: account.emailVerifiedAt !== null,
    };
  }

  /** Account behind a portal session cookie, if the session is still valid. */
  async accountForPortalSession(
    refreshToken: string | undefined,
    meta: RequestMeta,
  ): Promise<{ accountId: string; amr: string[] } | undefined> {
    if (!refreshToken) return undefined;
    try {
      const session = await this.tokens.exchangeRefreshToken(refreshToken, false, meta);
      return { accountId: session.accountId, amr: session.amr };
    } catch {
      return undefined;
    }
  }
}
