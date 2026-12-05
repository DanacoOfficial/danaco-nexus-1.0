// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/oauth/oauth.service.ts
// Responsibility:   Implements oauth.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { DomainError, JwtVerifier, UnauthorizedError } from '@nexus/service-kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { JWTPayload } from 'jose';
import { AccountsService, type AccountRow } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { devices, sessions } from '../database/schema.js';
import { HomeIdentityService } from '../home/home-identity.service.js';
import { HomeLinks } from '../home/home-links.js';
import {
  HOME_ACCESS_TOKEN_TYPE,
  HOME_ID_TOKEN_TYPE,
  HOME_SYNC_AUDIENCE,
  HOME_SYNC_SCOPE,
  HomeClient,
  HomeRejectedError,
  HomeUnavailableError,
} from '../home/home.client.js';
import { SigningKeysService } from '../keys/signing-keys.service.js';
import { SCOPE_AUDIENCES, TokensService, type Audience } from '../tokens/tokens.service.js';

/** RFC 8693 token exchange; the browser trades its Nexus Home token for a Sync session. */
export const TOKEN_EXCHANGE_GRANT = 'urn:ietf:params:oauth:grant-type:token-exchange';
/** Scopes of a session created from a Home token: Chromium's identity and Sync. */
const HOME_SESSION_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/chromesync',
];
export const USERINFO_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

/**
 * Gaia account capabilities answered as true (components/signin account_capabilities_list.h): a
 * Nexus account is an adult consumer account; every other capability (Google-only features,
 * parental controls, enterprise policies) is false.
 */
export const TRUE_ACCOUNT_CAPABILITIES = new Set([
  'accountcapabilities/haytqlldmfya', // can have the e-mail address displayed
  'accountcapabilities/gi2tklldmfya', // history Sync opt-ins without minor-mode restrictions
  'accountcapabilities/ge4tenznmnqxa', // can make the search engine choice
]);

/** OAuth 2.0 error (RFC 6749 §5.2); the Gaia token fetcher in Chromium parses this shape. */
export class OAuthError extends DomainError {
  constructor(
    readonly error:
      | 'invalid_request'
      | 'invalid_client'
      | 'invalid_grant'
      | 'unsupported_grant_type'
      | 'invalid_scope'
      | 'invalid_token'
      | 'access_denied'
      | 'temporarily_unavailable',
    description: string,
    status = 400,
  ) {
    super(error, status, description, description);
  }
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
    private readonly home: HomeClient,
    private readonly homeIdentities: HomeIdentityService,
    private readonly homeLinks: HomeLinks,
  ) {}

  private async verifyHome(
    token: string,
    audience: string | string[],
    typ: typeof HOME_ACCESS_TOKEN_TYPE | typeof HOME_ID_TOKEN_TYPE,
  ): Promise<JWTPayload> {
    try {
      return await this.home.verify(token, audience, typ);
    } catch {
      throw new OAuthError('invalid_grant', 'The Nexus Home token is not valid');
    }
  }

  /** Home's decision as an OAuth error: unreachable is retryable, anything else is a refusal. */
  private async homeDecision<T>(ask: () => Promise<T>): Promise<T> {
    try {
      return await ask();
    } catch (error) {
      if (error instanceof HomeUnavailableError)
        throw new OAuthError('temporarily_unavailable', 'Nexus Home is not reachable', 503);
      if (error instanceof HomeRejectedError)
        throw new OAuthError('invalid_grant', 'Nexus Home no longer accepts this sign-in');
      throw error;
    }
  }

  /**
   * Signs the browser in with its Nexus Home account (ADR-0045): the access token for
   * nexus-one-sync proves the account, the ID token of the same sign-in names it, and Home is
   * asked whether the account may use Nexus One. The Home `sub` links the Nexus One account;
   * Chromium gets a refresh token of its own Sync session.
   */
  async exchangeHomeToken(
    input: {
      clientId: string;
      subjectToken: string;
      idToken: string;
      deviceName?: string | undefined;
    },
    meta: RequestMeta,
  ): Promise<TokenResponse> {
    if (!this.home.configured)
      throw new OAuthError('unsupported_grant_type', 'Nexus Home sign-in is not configured');
    if (input.clientId !== this.config.BROWSER_CLIENT_ID)
      throw new OAuthError('invalid_client', 'Unknown client', 401);
    const access = await this.verifyHome(
      input.subjectToken,
      HOME_SYNC_AUDIENCE,
      HOME_ACCESS_TOKEN_TYPE,
    );
    const scopes = typeof access.scope === 'string' ? access.scope.split(' ') : [];
    if (!scopes.includes(HOME_SYNC_SCOPE))
      throw new OAuthError('invalid_scope', 'The Nexus Home token does not allow Sync');
    const identity = await this.verifyHome(input.idToken, this.home.clientIds, HOME_ID_TOKEN_TYPE);
    if (!access.sub || identity.sub !== access.sub)
      throw new OAuthError('invalid_grant', 'The tokens belong to different accounts');
    if (typeof identity.email !== 'string' || !identity.email.includes('@'))
      throw new OAuthError('invalid_grant', 'The Nexus Home ID token has no e-mail address');
    const decision = await this.homeDecision(() => this.home.accessOfToken(input.subjectToken));
    if (decision.sub !== access.sub)
      throw new OAuthError('invalid_grant', 'Nexus Home answered about another account');
    if (!decision.dostep)
      throw new OAuthError('access_denied', 'This account has no access to Nexus One', 403);
    const account = await this.homeIdentities.resolveAccount(
      {
        subject: access.sub,
        email: identity.email,
        emailVerified: identity.email_verified === true,
        name: typeof identity.name === 'string' ? identity.name : identity.email,
      },
      meta,
    );
    return this.startBrowserSession(
      account,
      input.clientId,
      HOME_SESSION_SCOPES,
      ['ext'],
      input.deviceName ?? 'Nexus One',
      'unknown',
      meta,
    );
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

  private async startBrowserSession(
    account: AccountRow,
    clientId: string,
    scopes: string[],
    amr: string[],
    deviceName: string,
    platform: string,
    meta: RequestMeta,
  ): Promise<TokenResponse> {
    const deviceId = uuidv7();
    await this.db
      .insert(devices)
      .values({ id: deviceId, accountId: account.id, name: deviceName, platform });
    const { sessionId, refreshToken } = await this.tokens.createSession(
      account.id,
      clientId,
      amr,
      meta,
      deviceId,
    );
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(
      account.id,
      sessionId,
      'account',
      scopes,
      amr,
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
      id_token: await this.idToken(account, clientId),
    };
  }

  /** Access token for the requested scopes; the refresh token is not rotated (ADR-0019). */
  async refresh(
    input: { clientId: string; refreshToken: string; scope?: string | undefined },
    meta: RequestMeta,
  ): Promise<TokenResponse> {
    let exchanged;
    try {
      exchanged = await this.tokens.exchangeRefreshToken(input.refreshToken, meta);
    } catch {
      throw new OAuthError('invalid_grant', 'Token has been expired or revoked.');
    }
    if (exchanged.clientId !== input.clientId)
      throw new OAuthError('invalid_grant', 'Token was issued to another client');
    if (this.home.configured)
      await this.requireHomeAccess(exchanged.accountId, exchanged.sessionId);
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

  /**
   * A session lives only while Home says the person may use Nexus One; Home is asked on every
   * refresh because a signature cannot show a revocation. No access, or no link to Home, signs the
   * session out for good (access tokens via the deny-list). An unreachable Home keeps the session.
   */
  private async requireHomeAccess(accountId: string, sessionId: string): Promise<void> {
    const sub = await this.homeLinks.subjectOf(accountId);
    const decision = sub
      ? await this.homeDecision(() => this.home.accessOfAccount(sub))
      : undefined;
    if (!decision?.dostep) {
      await this.tokens.revokeSession(sessionId);
      throw new OAuthError(
        'invalid_grant',
        sub ? 'This account has no access to Nexus One' : 'Sign in with your Nexus Home account',
      );
    }
    await this.homeIdentities.followHomeProfile(accountId, decision);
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
      // Chromium registers accounts with a hosted domain for cloud policy at Google's device
      // management server; Nexus has none, so every account is unmanaged (ADR-0028: business
      // profiles use platform policies).
      hd: 'NO_HOSTED_DOMAIN',
    };
  }

  /** Gaia `accountcapabilities:batchGet` (Chromium's AccountCapabilitiesFetcherGaia). */
  async accountCapabilities(accessToken: string, names: string[]) {
    await this.verifier.verify(accessToken).catch(() => {
      throw new OAuthError('invalid_token', 'Invalid access token', 401);
    });
    return {
      accountCapabilities: names.map((name) => ({
        name,
        booleanValue: TRUE_ACCOUNT_CAPABILITIES.has(name),
      })),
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
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
