// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/oidc.ts
// Responsibility:   Implements oidc.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Tokens } from './session.js';
import { expiresAt } from './session.js';

/** Endpoints of the OpenID Connect provider (Nexus Home) the client needs. */
export interface DiscoveryDocument {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  revocation_endpoint?: string;
}

export interface OidcSettings {
  issuer: string;
  clientId: string;
  redirectUri: string;
  scopes: readonly string[];
  /** Name shown in the list of signed-in applications of the Nexus Home account panel. */
  deviceName?: string;
}

/** A sign-in started in the system browser and not finished yet; kept in memory by the caller. */
export interface PendingAuthorization {
  state: string;
  codeVerifier: string;
}

export class OidcError extends Error {
  constructor(
    readonly reason: 'discovery' | 'denied' | 'state' | 'exchange' | 'refresh',
    detail: string,
  ) {
    super(`${reason}: ${detail}`);
    this.name = 'OidcError';
  }
}

/** Source of randomness and SHA-256, WebCrypto in both the desktop WebView and React Native (expo-crypto polyfills it). */
export interface CryptoSource {
  randomBytes: (length: number) => Uint8Array;
  sha256: (data: Uint8Array) => Promise<Uint8Array>;
}

export const webCrypto: CryptoSource = {
  randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
  sha256: async (data) => new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource)),
};

export function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface TokenResponse {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
}

/**
 * Public OpenID Connect client of a native application: authorization code with PKCE (RFC 7636, S256)
 * and a nonce, which Nexus Home requires on every request. Browser and token requests go through the
 * injected `fetch`, so the desktop app can use the HTTP plugin of the shell (no CORS in a WebView).
 */
export class OidcClient {
  private discovered: DiscoveryDocument | null = null;

  constructor(
    private readonly settings: OidcSettings,
    private readonly fetchImpl: typeof fetch,
    private readonly cryptoSource: CryptoSource = webCrypto,
    private readonly now: () => number = Date.now,
  ) {}

  async discover(): Promise<DiscoveryDocument> {
    if (this.discovered) return this.discovered;
    let document: Partial<DiscoveryDocument>;
    try {
      const response = await this.fetchImpl(`${this.settings.issuer}/.well-known/openid-configuration`, {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) throw new OidcError('discovery', `HTTP ${response.status}`);
      document = (await response.json()) as Partial<DiscoveryDocument>;
    } catch (error) {
      if (error instanceof OidcError) throw error;
      throw new OidcError('discovery', error instanceof Error ? error.message : String(error));
    }
    if (
      typeof document.authorization_endpoint !== 'string' ||
      typeof document.token_endpoint !== 'string' ||
      document.issuer?.replace(/\/+$/, '') !== this.settings.issuer
    )
      throw new OidcError('discovery', 'the provider document does not describe this issuer');
    this.discovered = document as DiscoveryDocument;
    return this.discovered;
  }

  /** The address to open in the system browser and the secrets that finish the sign-in later. */
  async start(): Promise<{ url: string; pending: PendingAuthorization }> {
    const discovery = await this.discover();
    const codeVerifier = base64Url(this.cryptoSource.randomBytes(48));
    const challenge = base64Url(await this.cryptoSource.sha256(new TextEncoder().encode(codeVerifier)));
    const state = base64Url(this.cryptoSource.randomBytes(24));
    const nonce = base64Url(this.cryptoSource.randomBytes(24));
    const url = new URL(discovery.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: this.settings.clientId,
      redirect_uri: this.settings.redirectUri,
      scope: this.settings.scopes.join(' '),
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      ...(this.settings.deviceName ? { device_name: this.settings.deviceName } : {}),
    }).toString();
    return { url: url.toString(), pending: { state, codeVerifier } };
  }

  /** Finishes the sign-in with the address the system opened in the app after the browser redirect. */
  async complete(pending: PendingAuthorization, callbackUrl: string): Promise<Tokens> {
    const callback = URL.parse(callbackUrl);
    if (!callback) throw new OidcError('state', 'the return address is not a URL');
    const params = callback.searchParams;
    if (params.get('state') !== pending.state) throw new OidcError('state', 'the state does not match');
    const error = params.get('error');
    if (error) throw new OidcError('denied', error);
    const code = params.get('code');
    if (!code) throw new OidcError('exchange', 'the return address carries no code');
    return this.token(
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.settings.redirectUri,
        client_id: this.settings.clientId,
        code_verifier: pending.codeVerifier,
      }),
      'exchange',
    );
  }

  async refresh(refreshToken: string): Promise<Tokens> {
    return this.token(
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: this.settings.clientId,
      }),
      'refresh',
    );
  }

  /** Ends the device's session at Nexus Home (RFC 7009); Home revokes the whole token family. */
  async revoke(refreshToken: string): Promise<void> {
    const { revocation_endpoint: endpoint } = await this.discover();
    if (!endpoint) return;
    await this.fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        token: refreshToken,
        token_type_hint: 'refresh_token',
        client_id: this.settings.clientId,
      }).toString(),
    });
  }

  private async token(body: URLSearchParams, reason: 'exchange' | 'refresh'): Promise<Tokens> {
    const { token_endpoint: endpoint } = await this.discover();
    const issuedAt = this.now();
    const response = await this.fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: body.toString(),
    });
    if (!response.ok) throw new OidcError(reason, `HTTP ${response.status}`);
    const parsed = (await response.json()) as TokenResponse;
    if (typeof parsed.access_token !== 'string')
      throw new OidcError(reason, 'the response has no access token');
    return {
      accessToken: parsed.access_token,
      ...(typeof parsed.refresh_token === 'string' ? { refreshToken: parsed.refresh_token } : {}),
      expiresAt: expiresAt(issuedAt, typeof parsed.expires_in === 'number' ? parsed.expires_in : undefined),
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
