// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/native-auth.ts
// Responsibility:   Implements native-auth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { OidcClient, PendingAuthorization } from './oidc.js';
import { registrationUrl } from '@nexus-mail/domain';
import type { Session, Tokens } from './session.js';

export type AuthState = 'unknown' | 'signed-out' | 'waiting' | 'signed-in';

export interface AuthDependencies {
  oidc: Pick<OidcClient, 'start' | 'complete' | 'refresh' | 'revoke'>;
  session: Session;
  /** Opens an address in the system browser; apps that open it themselves (`signInThroughBrowser`) leave it out. */
  openBrowser?: (url: string) => Promise<void>;
}

/**
 * Signing in of a native app: PKCE in the system browser, the code comes back through the
 * `pl.danaco-core.nexus-mail://` address the system hands to the running app. Tokens live in the key
 * store only; the access token is held in memory while it is valid.
 */
export class NativeAuth {
  private pending: PendingAuthorization | null = null;
  private current: AuthState = 'unknown';
  private readonly listeners = new Set<(state: AuthState) => void>();

  constructor(private readonly deps: AuthDependencies) {}

  get state(): AuthState {
    return this.current;
  }

  subscribe(listener: (state: AuthState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private set(state: AuthState): void {
    this.current = state;
    for (const listener of this.listeners) listener(state);
  }

  /** Decides between the sign-in screen and the mailbox from what the key store holds. */
  async restore(): Promise<AuthState> {
    const token = await this.accessToken();
    this.set(token ? 'signed-in' : 'signed-out');
    return this.current;
  }

  /**
   * Starts a sign-in and returns the address to open in the browser. With `register` the address is the registration
   * page of Nexus Home, which continues to the same sign-in once the account exists (decision 34).
   */
  async prepare(options: { register?: boolean } = {}): Promise<string> {
    const { url, pending } = await this.deps.oidc.start();
    this.pending = pending;
    this.set('waiting');
    return options.register ? registrationUrl(url) : url;
  }

  async begin(options: { register?: boolean } = {}): Promise<void> {
    const open = this.deps.openBrowser;
    if (!open) throw new Error('this app opens the browser itself');
    await open(await this.prepare(options));
  }

  /** Abandons a sign-in the person does not want to finish. */
  cancel(): void {
    this.pending = null;
    if (this.current === 'waiting') this.set('signed-out');
  }

  /** The browser redirect arrived. Returns without effect when no sign-in is waiting (stale or foreign link). */
  async handleCallback(url: string): Promise<void> {
    const pending = this.pending;
    if (!pending) return;
    this.pending = null;
    let tokens: Tokens;
    try {
      tokens = await this.deps.oidc.complete(pending, url);
    } catch (error) {
      this.set('signed-out');
      throw error;
    }
    await this.deps.session.save(tokens);
    this.set('signed-in');
  }

  accessToken(force = false): Promise<string | null> {
    return this.deps.session.accessToken(force);
  }

  async signOut(): Promise<void> {
    await this.deps.session.signOut((refreshToken) => this.deps.oidc.revoke(refreshToken));
    this.set('signed-out');
  }

  /** A token the server refused and could not be renewed ends the session. */
  expire(): void {
    if (this.current === 'signed-in') this.set('signed-out');
  }
}

/** What a system browser session returns: the redirect address on success. */
export type BrowserResult =
  { type: 'success'; url: string } | { type: 'cancel' | 'dismiss' | 'locked' | 'opened' };

/**
 * Signing in where the app is told how the browser session ended (mobile: an in-app authentication session
 * that returns the redirect address directly). A dismissed session returns to the sign-in screen.
 */
export async function signInThroughBrowser(
  auth: Pick<NativeAuth, 'prepare' | 'handleCallback' | 'cancel'>,
  browse: (url: string) => Promise<BrowserResult>,
  options: { register?: boolean } = {},
): Promise<void> {
  const url = await auth.prepare(options);
  const result = await browse(url);
  if (result.type === 'success') await auth.handleCallback(result.url);
  else auth.cancel();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
