import { open, randomToken, seal, sessionKey } from './crypto.js';
import type { OidcClient, TokenResponse } from './oidc.js';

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
  createdAt: number;
}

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
  private readonly refreshing = new Map<string, Promise<void>>();

  constructor(
    private readonly kv: KeyValue,
    private readonly key: Buffer,
    private readonly ttlSeconds: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** Lifetime of a session in seconds (also the cookie's Max-Age). */
  get ttl(): number {
    return this.ttlSeconds;
  }

  async create(data: SessionData): Promise<string> {
    const id = randomToken();
    await this.save(id, data);
    return id;
  }

  private async save(id: string, data: SessionData): Promise<void> {
    const storageKey = sessionKey(id);
    await this.kv.set(storageKey, seal(this.key, JSON.stringify(data), storageKey), 'EX', this.ttlSeconds);
  }

  async get(id: string | undefined): Promise<SessionData | null> {
    if (!id) return null;
    const storageKey = sessionKey(id);
    const sealed = await this.kv.get(storageKey);
    if (!sealed) return null;
    try {
      return JSON.parse(open(this.key, sealed, storageKey)) as SessionData;
    } catch {
      // A record encrypted with a retired key or tampered with is treated as signed out.
      await this.kv.del(storageKey);
      return null;
    }
  }

  async destroy(id: string): Promise<void> {
    await this.kv.del(sessionKey(id));
  }

  static accessFrom(tokens: TokenResponse, now: number): AccessToken {
    return { token: tokens.access_token, expiresAt: now + tokens.expires_in * 1000 };
  }

  /**
   * A valid access token for a resource, refreshed with the (rotating) refresh token when needed.
   * Refreshes of one session run one after another in this process, each reading the latest
   * session first: a second use of a rotated refresh token would be treated as token theft and end
   * the session. (Instances behind a load balancer share sessions through sticky routing.)
   */
  async accessToken(id: string, resource: string, oidc: OidcClient): Promise<string> {
    const session = await this.get(id);
    if (!session) throw new SessionExpiredError();
    const current = session.access[resource];
    if (current && this.fresh(current)) return current.token;
    const previous = this.refreshing.get(id) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(async () => {
        const latest = await this.get(id);
        if (!latest) throw new SessionExpiredError();
        const token = latest.access[resource];
        return token && this.fresh(token) ? token : this.refresh(id, latest, resource, oidc);
      });
    const settled = next.then(
      () => undefined,
      () => undefined,
    );
    this.refreshing.set(id, settled);
    void settled.then(() => {
      if (this.refreshing.get(id) === settled) this.refreshing.delete(id);
    });
    return (await next).token;
  }

  private fresh(token: AccessToken): boolean {
    return token.expiresAt - REFRESH_MARGIN_MS > this.now();
  }

  private async refresh(
    id: string,
    session: SessionData,
    resource: string,
    oidc: OidcClient,
  ): Promise<AccessToken> {
    if (!session.refreshToken) {
      await this.destroy(id);
      throw new SessionExpiredError();
    }
    let tokens: TokenResponse;
    try {
      tokens = await oidc.refresh(session.refreshToken, resource);
    } catch {
      await this.destroy(id);
      throw new SessionExpiredError();
    }
    const access = SessionStore.accessFrom(tokens, this.now());
    await this.save(id, {
      ...session,
      refreshToken: tokens.refresh_token ?? session.refreshToken,
      access: { ...session.access, [resource]: access },
    });
    return access;
  }
}
