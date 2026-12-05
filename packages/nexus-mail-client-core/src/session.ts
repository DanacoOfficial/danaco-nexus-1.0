// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/session.ts
// Responsibility:   Implements session.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Signed-in session: Nexus Home OIDC tokens in the platform keystore. */

import { JmapNetworkError } from '@nexus-mail/jmap-client';

export interface Tokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

/** expo-secure-store in the app, a map in tests. */
export interface SecureStore {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}

export type Refresh = (refreshToken: string) => Promise<Tokens>;

const KEY = 'nexus-mail.tokens';
const MARGIN_MS = 60_000;

/** Runs a renewal alone across windows sharing the store (Web Locks on desktop). */
export type Exclusive = <T>(work: () => Promise<T>) => Promise<T>;

const unlocked: Exclusive = (work) => work();

export class Session {
  private renewing: Promise<string | null> | null = null;
  /** Last token handed out: the one a forced renewal replaces. */
  private issued: string | null = null;

  constructor(
    private readonly store: SecureStore,
    private readonly refresh: Refresh,
    private readonly now: () => number = Date.now,
    private readonly exclusively: Exclusive = unlocked,
  ) {}

  async save(tokens: Tokens): Promise<void> {
    await this.store.setItemAsync(KEY, JSON.stringify(tokens));
  }

  /** `revoke` also ends the device session at Nexus Home. */
  async signOut(revoke?: (refreshToken: string) => Promise<unknown>): Promise<void> {
    const saved = await this.store.getItemAsync(KEY);
    await this.store.deleteItemAsync(KEY);
    this.issued = null;
    const refreshToken = saved ? (JSON.parse(saved) as Tokens).refreshToken : undefined;
    if (revoke && refreshToken) await revoke(refreshToken).catch(() => undefined);
  }

  private isValid(tokens: Tokens): boolean {
    return tokens.expiresAt - MARGIN_MS > this.now();
  }

  private issue(token: string): string {
    this.issued = token;
    return token;
  }

  /** Null: sign in again. `force` renews an unexpired token after a 401. */
  async accessToken(force = false): Promise<string | null> {
    const saved = await this.store.getItemAsync(KEY);
    if (!saved) return null;
    const tokens = JSON.parse(saved) as Tokens;
    if (!force && this.isValid(tokens)) return this.issue(tokens.accessToken);
    // A refresh token is used once (rotation): callers share the renewal in flight.
    if (this.renewing) return this.renewing;
    const rejected = this.issued;
    this.renewing = this.exclusively(() => this.renewOnce(rejected, force)).finally(() => {
      this.renewing = null;
    });
    return this.renewing;
  }

  /** Under the lock: another window may have renewed the tokens meanwhile. */
  private async renewOnce(rejected: string | null, force: boolean): Promise<string | null> {
    const saved = await this.store.getItemAsync(KEY);
    if (!saved) return null;
    const tokens = JSON.parse(saved) as Tokens;
    const renewedElsewhere = force ? rejected !== null && tokens.accessToken !== rejected : true;
    if (renewedElsewhere && this.isValid(tokens)) return this.issue(tokens.accessToken);
    return this.renew(tokens);
  }

  private async renew(tokens: Tokens): Promise<string | null> {
    if (!tokens.refreshToken) {
      await this.signOut();
      return null;
    }
    try {
      const renewed = await this.refresh(tokens.refreshToken);
      await this.save({ ...renewed, refreshToken: renewed.refreshToken ?? tokens.refreshToken });
      return this.issue(renewed.accessToken);
    } catch (error) {
      // Offline the session stays and is renewed later.
      if (error instanceof TypeError) throw new JmapNetworkError(error);
      await this.signOut();
      return null;
    }
  }
}

/** Lifetime from the token endpoint as an absolute expiry. */
export function expiresAt(issuedAt: number, expiresIn: number | undefined): number {
  return issuedAt + (expiresIn ?? 300) * 1000;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
