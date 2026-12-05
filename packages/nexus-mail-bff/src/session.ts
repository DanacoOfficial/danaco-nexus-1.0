// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/session.ts
// Responsibility:   Implements session.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { open, randomToken, seal, sessionKey } from './crypto.js';
import type { MailGrant, MailTokenExchange } from './mail-token.js';
import { type OidcClient, OidcError, type TokenResponse } from './oidc.js';

/** OAuth refusals (RFC 6749 §5.2) that end a session. */
const GRANT_REFUSALS = new Set(['invalid_grant', 'invalid_client', 'unauthorized_client', 'invalid_request']);

/** Minimal key-value contract; Valkey in production (`ioredis`), a map in tests. */
export interface KeyValue {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'EX', seconds: number): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

export interface AccessToken {
  token: string;
  expiresAt: number;
}

export interface SessionData {
  subject: string;
  email: string;
  name: string;
  idToken: string;
  refreshToken: string | null;
  access: Record<string, AccessToken>;
  mailbox?: string;
  createdAt: number;
}

/** Keys of `SessionData.access`: the Nexus Home access token and the mail-server token. */
export const HOME_TOKEN = 'home';
export const MAIL_TOKEN = 'mail';

/** Refresh an access token this long before it expires, so a request never carries a stale one. */
export const REFRESH_MARGIN_MS = 30_000;

export class SessionExpiredError extends Error {
  constructor() {
    super('The sign-in session has expired');
    this.name = 'SessionExpiredError';
  }
}

/**
 * Server-side sessions of the BFF (ADR-0021). The cookie holds only a random id; tokens stay in
 * Valkey, encrypted with the session key and bound to the (hashed) id.
 */
export class SessionStore {
  private readonly queues = new Map<string, Promise<void>>();

  constructor(
    private readonly kv: KeyValue,
    private readonly key: Buffer,
    private readonly ttlSeconds: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  get ttl(): number {
    return this.ttlSeconds;
  }

  async create(data: SessionData): Promise<string> {
    const id = randomToken();
    await this.save(id, data);
    return id;
  }

  /** Seconds left of the lifetime counted from sign-in. */
  private remainingSeconds(data: SessionData): number {
    return this.ttlSeconds - Math.floor((this.now() - data.createdAt) / 1000);
  }

  private async save(id: string, data: SessionData): Promise<void> {
    const storageKey = sessionKey(id);
    const remaining = this.remainingSeconds(data);
    if (remaining <= 0) {
      await this.kv.del(storageKey);
      throw new SessionExpiredError();
    }
    await this.kv.set(storageKey, seal(this.key, JSON.stringify(data), storageKey), 'EX', remaining);
  }

  async get(id: string | undefined): Promise<SessionData | null> {
    if (!id) return null;
    const storageKey = sessionKey(id);
    const sealed = await this.kv.get(storageKey);
    if (!sealed) return null;
    let data: SessionData;
    try {
      data = JSON.parse(open(this.key, sealed, storageKey)) as SessionData;
    } catch {
      // A record encrypted with a retired key or tampered with is treated as signed out.
      await this.kv.del(storageKey);
      return null;
    }
    if (this.remainingSeconds(data) <= 0) {
      await this.kv.del(storageKey);
      return null;
    }
    return data;
  }

  async destroy(id: string): Promise<void> {
    await this.kv.del(sessionKey(id));
  }

  static accessFrom(tokens: TokenResponse, now: number): AccessToken {
    return { token: tokens.access_token, expiresAt: now + tokens.expires_in * 1000 };
  }

  /**
   * Runs changes of one session one after another in this process, each on the latest record: a second
   * use of a rotated refresh token would be treated as token theft, and a write of an older record
   * would bring a used refresh token back. (Instances share sessions through sticky routing.)
   */
  private serial<T>(id: string, task: (latest: SessionData) => Promise<T>): Promise<T> {
    const next = (this.queues.get(id) ?? Promise.resolve())
      .catch(() => undefined)
      .then(async () => {
        const latest = await this.get(id);
        if (!latest) throw new SessionExpiredError();
        return task(latest);
      });
    const settled = next.then(
      () => undefined,
      () => undefined,
    );
    this.queues.set(id, settled);
    void settled.then(() => {
      if (this.queues.get(id) === settled) this.queues.delete(id);
    });
    return next;
  }

  /** A valid Nexus Home access token, refreshed with the (rotating) refresh token when needed. */
  async accessToken(id: string, oidc: OidcClient): Promise<string> {
    const session = await this.get(id);
    if (!session) throw new SessionExpiredError();
    const current = session.access[HOME_TOKEN];
    if (current && this.fresh(current)) return current.token;
    const renewed = await this.serial(id, (latest) => {
      const token = latest.access[HOME_TOKEN];
      return token && this.fresh(token) ? Promise.resolve(token) : this.refresh(id, latest, oidc);
    });
    return renewed.token;
  }

  /**
   * A valid token of the mail server and the sign-in mailbox it names, exchanged for the Home token
   * when needed (ADR-0031). A person without a mailbox gets `NoMailboxError` from the exchange.
   */
  async mailToken(
    id: string,
    oidc: OidcClient,
    exchange: MailTokenExchange,
  ): Promise<{ token: string; mailbox: string }> {
    const session = await this.get(id);
    if (!session) throw new SessionExpiredError();
    const current = session.access[MAIL_TOKEN];
    if (current && session.mailbox && this.fresh(current))
      return { token: current.token, mailbox: session.mailbox };
    const grant: MailGrant = await exchange(await this.accessToken(id, oidc));
    await this.serial(id, (latest) =>
      this.save(id, {
        ...latest,
        mailbox: grant.address,
        access: { ...latest.access, [MAIL_TOKEN]: { token: grant.token, expiresAt: grant.expiresAt } },
      }),
    );
    return { token: grant.token, mailbox: grant.address };
  }

  private fresh(token: AccessToken): boolean {
    return token.expiresAt - REFRESH_MARGIN_MS > this.now();
  }

  private async refresh(id: string, session: SessionData, oidc: OidcClient): Promise<AccessToken> {
    if (!session.refreshToken) {
      await this.destroy(id);
      throw new SessionExpiredError();
    }
    let tokens: TokenResponse;
    try {
      tokens = await oidc.refresh(session.refreshToken);
    } catch (error) {
      if (!(error instanceof OidcError) || !GRANT_REFUSALS.has(error.code)) throw error;
      await this.destroy(id);
      throw new SessionExpiredError();
    }
    const access = SessionStore.accessFrom(tokens, this.now());
    await this.save(id, {
      ...session,
      refreshToken: tokens.refresh_token ?? session.refreshToken,
      access: { ...session.access, [HOME_TOKEN]: access },
    });
    return access;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
