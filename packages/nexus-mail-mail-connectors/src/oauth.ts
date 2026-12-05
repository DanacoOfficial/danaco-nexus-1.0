// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/oauth.ts
// Responsibility:   Implements oauth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { ConnectorError, type CredentialUpdate, type OAuthCredentials } from './types.js';

export type OAuthProviderId = OAuthCredentials['provider'];

export interface OAuthProvider {
  id: OAuthProviderId;
  clientId: string;
  clientSecret: string | undefined;
  authorizationUrl: string;
  tokenUrl: string;
  scopes: readonly string[];
  /** Parameters added to the authorization request (offline access, consent prompt). */
  authorizationParameters: Readonly<Record<string, string>>;
}

export interface TokenSet {
  accessToken: string;
  refreshToken: string | undefined;
  expiresAt: number;
  scope: string;
  /** Address from the ID token returned by the token endpoint, when the scopes asked for it. */
  email: string | undefined;
}

/** The authorization server refused the grant: the person must sign in to the provider again. */
export class OAuthGrantError extends Error {
  constructor(readonly reason: string) {
    super(`The provider refused the grant: ${reason}`);
    this.name = 'OAuthGrantError';
  }
}

export function googleProvider(clientId: string, clientSecret: string | undefined): OAuthProvider {
  return {
    id: 'google',
    clientId,
    clientSecret,
    authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: ['openid', 'email', 'https://www.googleapis.com/auth/gmail.modify'],
    authorizationParameters: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' },
  };
}

export function microsoftProvider(
  clientId: string,
  clientSecret: string | undefined,
  tenant: string,
): OAuthProvider {
  const base = `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0`;
  return {
    id: 'microsoft',
    clientId,
    clientSecret,
    authorizationUrl: `${base}/authorize`,
    tokenUrl: `${base}/token`,
    scopes: [
      'openid',
      'email',
      'offline_access',
      'https://graph.microsoft.com/User.Read',
      'https://graph.microsoft.com/Mail.ReadWrite',
      'https://graph.microsoft.com/Mail.Send',
    ],
    authorizationParameters: { prompt: 'select_account' },
  };
}

export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(48).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

export function authorizationUrl(
  provider: OAuthProvider,
  options: { redirectUri: string; state: string; challenge: string; loginHint?: string },
): string {
  const url = new URL(provider.authorizationUrl);
  url.search = new URLSearchParams({
    client_id: provider.clientId,
    redirect_uri: options.redirectUri,
    response_type: 'code',
    scope: provider.scopes.join(' '),
    state: options.state,
    code_challenge: options.challenge,
    code_challenge_method: 'S256',
    ...provider.authorizationParameters,
    ...(options.loginHint ? { login_hint: options.loginHint } : {}),
  }).toString();
  return url.toString();
}

const TokenResponse = z.object({
  access_token: z.string().min(1),
  expires_in: z.coerce.number().int().positive().default(3600),
  refresh_token: z.string().min(1).optional(),
  scope: z.string().optional(),
  id_token: z.string().optional(),
});

function emailOf(idToken: string | undefined): string | undefined {
  const payload = idToken?.split('.')[1];
  if (!payload) return undefined;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
    const email = claims['email'] ?? claims['preferred_username'];
    return typeof email === 'string' && email.includes('@') ? email.toLowerCase() : undefined;
  } catch {
    return undefined;
  }
}

async function tokenRequest(
  provider: OAuthProvider,
  body: Record<string, string>,
  fetchImpl: typeof fetch,
  now: () => number,
  fallbackScope: string,
): Promise<TokenSet> {
  let response: Response;
  try {
    response = await fetchImpl(provider.tokenUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({
        client_id: provider.clientId,
        ...(provider.clientSecret ? { client_secret: provider.clientSecret } : {}),
        ...body,
      }).toString(),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ConnectorError('unreachable', 'The sign-in provider did not answer.');
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (payload as { error?: unknown } | null)?.error;
    if (response.status === 400 || response.status === 401) {
      throw new OAuthGrantError(typeof error === 'string' ? error : 'invalid_request');
    }
    throw new ConnectorError('unreachable', `The sign-in provider answered HTTP ${response.status}.`);
  }
  const parsed = TokenResponse.safeParse(payload);
  if (!parsed.success) throw new ConnectorError('protocol', 'The sign-in provider sent an unusable answer.');
  return {
    accessToken: parsed.data.access_token,
    refreshToken: parsed.data.refresh_token,
    expiresAt: now() + parsed.data.expires_in * 1000,
    scope: parsed.data.scope ?? fallbackScope,
    email: emailOf(parsed.data.id_token),
  };
}

export function exchangeCode(
  provider: OAuthProvider,
  grant: { code: string; redirectUri: string; verifier: string },
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<TokenSet> {
  return tokenRequest(
    provider,
    {
      grant_type: 'authorization_code',
      code: grant.code,
      redirect_uri: grant.redirectUri,
      code_verifier: grant.verifier,
    },
    fetchImpl,
    now,
    provider.scopes.join(' '),
  );
}

export function refreshTokens(
  provider: OAuthProvider,
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<TokenSet> {
  return tokenRequest(
    provider,
    { grant_type: 'refresh_token', refresh_token: refreshToken },
    fetchImpl,
    now,
    provider.scopes.join(' '),
  );
}

/** Refresh this long before the access token expires. */
export const REFRESH_MARGIN_MS = 5 * 60 * 1000;

/**
 * Hands out a valid access token for stored OAuth credentials, refreshing it ahead of expiry. A rotated
 * refresh token is reported through `persist` before the new access token is used. Concurrent callers
 * share one refresh. A refused grant surfaces as `ConnectorError('auth')`.
 */
export class OAuthTokenSource {
  private pending: Promise<string> | null = null;

  constructor(
    private readonly provider: OAuthProvider,
    private credentials: OAuthCredentials,
    private readonly persist: CredentialUpdate,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  /** `refresh` skips the cached token: the provider has just rejected it, although it had not expired. */
  accessToken(refresh = false): Promise<string> {
    const { accessToken, expiresAt } = this.credentials;
    if (!refresh && accessToken && expiresAt !== undefined && expiresAt - this.now() > REFRESH_MARGIN_MS) {
      return Promise.resolve(accessToken);
    }
    this.pending ??= this.refresh().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async refresh(): Promise<string> {
    let tokens: TokenSet;
    try {
      tokens = await refreshTokens(this.provider, this.credentials.refreshToken, this.fetchImpl, this.now);
    } catch (error) {
      if (error instanceof OAuthGrantError) {
        throw new ConnectorError('auth', 'The provider no longer accepts the saved sign-in.');
      }
      throw error;
    }
    this.credentials = {
      ...this.credentials,
      refreshToken: tokens.refreshToken ?? this.credentials.refreshToken,
      accessToken: tokens.accessToken,
      expiresAt: tokens.expiresAt,
      scope: tokens.scope,
    };
    await this.persist(this.credentials);
    return tokens.accessToken;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
