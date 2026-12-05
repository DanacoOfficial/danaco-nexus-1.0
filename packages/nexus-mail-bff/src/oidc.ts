// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/oidc.ts
// Responsibility:   Implements oidc.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import { z } from 'zod';

const MetadataSchema = z.object({
  issuer: z.url(),
  authorization_endpoint: z.url(),
  token_endpoint: z.url(),
  jwks_uri: z.url(),
  end_session_endpoint: z.url().optional(),
});
export type ProviderMetadata = z.infer<typeof MetadataSchema>;

const TokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string(),
  expires_in: z.number().int().positive(),
  refresh_token: z.string().min(1).optional(),
  id_token: z.string().min(1).optional(),
  scope: z.string().optional(),
});
export type TokenResponse = z.infer<typeof TokenResponseSchema>;

export class OidcError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'OidcError';
  }
}

/**
 * Scopes of a Nexus Mail sign-in at Nexus Home: identity, refresh, the `nexus-mail` audience and `nexus.assistant`,
 * with which the assistant service calls the Nexus assistant on the person's behalf (ADR-0073).
 */
export const HOME_SCOPE = 'openid email profile offline_access nexus.mail nexus.assistant';

/** Relying-party side of the sign-in with a Nexus Home account: discovery, authorization, tokens. */
export class OidcClient {
  private metadata: Promise<ProviderMetadata> | null = null;
  private keys: JWTVerifyGetKey | null = null;

  constructor(
    private readonly issuer: string,
    private readonly clientId: string,
    private readonly fetchImpl: typeof fetch = (input, init) => fetch(input, init),
    private readonly keySet?: (jwksUri: string) => JWTVerifyGetKey,
  ) {}

  discover(): Promise<ProviderMetadata> {
    this.metadata ??= (async () => {
      const response = await this.fetchImpl(
        `${this.issuer.replace(/\/+$/, '')}/.well-known/openid-configuration`,
      );
      if (!response.ok) throw new OidcError('discovery_failed', `Discovery answered HTTP ${response.status}`);
      const metadata = MetadataSchema.parse(await response.json());
      if (metadata.issuer !== this.issuer)
        throw new OidcError('issuer_mismatch', 'Discovery issuer differs from configuration');
      return metadata;
    })().catch((error: unknown) => {
      this.metadata = null;
      throw error;
    });
    return this.metadata;
  }

  async authorizationUrl(options: {
    redirectUri: string;
    challenge: string;
    state: string;
    nonce: string;
    scope?: string;
  }): Promise<string> {
    const metadata = await this.discover();
    const url = new URL(metadata.authorization_endpoint);
    url.search = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: options.redirectUri,
      response_type: 'code',
      scope: options.scope ?? HOME_SCOPE,
      code_challenge: options.challenge,
      code_challenge_method: 'S256',
      state: options.state,
      nonce: options.nonce,
    }).toString();
    return url.toString();
  }

  private async token(body: Record<string, string>): Promise<TokenResponse> {
    const metadata = await this.discover();
    const response = await this.fetchImpl(metadata.token_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...body, client_id: this.clientId }).toString(),
    });
    const payload = (await response.json().catch(() => ({}))) as { error?: unknown };
    if (!response.ok) {
      throw new OidcError(
        typeof payload.error === 'string' ? payload.error : 'token_error',
        `Token endpoint answered HTTP ${response.status}`,
      );
    }
    return TokenResponseSchema.parse(payload);
  }

  exchangeCode(code: string, verifier: string, redirectUri: string): Promise<TokenResponse> {
    return this.token({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    });
  }

  refresh(refreshToken: string): Promise<TokenResponse> {
    return this.token({ grant_type: 'refresh_token', refresh_token: refreshToken });
  }

  /** Validates the ID token: signature from JWKS, issuer, audience, expiry and the request nonce. */
  async verifyIdToken(idToken: string, nonce: string): Promise<{ sub: string; email: string; name: string }> {
    const metadata = await this.discover();
    this.keys ??= (this.keySet ?? ((uri: string) => createRemoteJWKSet(new URL(uri))))(metadata.jwks_uri);
    const { payload } = await jwtVerify(idToken, this.keys, {
      issuer: metadata.issuer,
      audience: this.clientId,
      algorithms: ['ES256'],
    }).catch(() => {
      throw new OidcError('invalid_id_token', 'ID token verification failed');
    });
    if (payload['nonce'] !== nonce) throw new OidcError('invalid_id_token', 'ID token nonce mismatch');
    return {
      sub: String(payload.sub),
      email: typeof payload['email'] === 'string' ? payload['email'] : '',
      name: typeof payload['name'] === 'string' ? payload['name'] : '',
    };
  }

  async logoutUrl(idTokenHint: string, postLogoutRedirectUri: string): Promise<string | null> {
    const metadata = await this.discover();
    if (!metadata.end_session_endpoint) return null;
    const url = new URL(metadata.end_session_endpoint);
    url.search = new URLSearchParams({
      id_token_hint: idTokenHint,
      post_logout_redirect_uri: postLogoutRedirectUri,
      client_id: this.clientId,
    }).toString();
    return url.toString();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
