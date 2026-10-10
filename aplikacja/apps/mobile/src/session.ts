/**
 * The signed-in session of the mobile app. The app is a public OIDC client of Nexus Home
 * (`nexus-mail-mobile`, PKCE, RFC 8252 private-use redirect); tokens live in the platform keystore
 * (Keychain / Android Keystore via expo-secure-store), never in plain app storage.
 */

export interface Tokens {
  accessToken: string;
  refreshToken?: string;
  /** Epoch milliseconds after which the access token is no longer used. */
  expiresAt: number;
}

/** The keystore the tokens are kept in (expo-secure-store in the app, a map in tests). */
export interface SecureStore {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}

/** Exchanges a refresh token at the token endpoint (expo-auth-session in the app). */
export type Refresh = (refreshToken: string) => Promise<Tokens>;

const KEY = 'nexus-mail.tokens';
/** A token about to expire is renewed ahead of time, so a request never starts with a stale one. */
const MARGIN_MS = 60_000;

export class Session {
  constructor(
    private readonly store: SecureStore,
    private readonly refresh: Refresh,
    private readonly now: () => number = Date.now,
  ) {}

  async save(tokens: Tokens): Promise<void> {
    await this.store.setItemAsync(KEY, JSON.stringify(tokens));
  }

  /** Forgets the tokens; `revoke` also ends the device's session at Nexus Home (best effort). */
  async signOut(revoke?: (refreshToken: string) => Promise<unknown>): Promise<void> {
    const saved = await this.store.getItemAsync(KEY);
    await this.store.deleteItemAsync(KEY);
    const refreshToken = saved ? (JSON.parse(saved) as Tokens).refreshToken : undefined;
    if (revoke && refreshToken) await revoke(refreshToken).catch(() => undefined);
  }

  /**
   * A valid access token, renewed when needed; null when the user has to sign in again. `force`
   * renews even an unexpired token — after a 401 the server no longer accepts it (revoked, rotated key).
   */
  async accessToken(force = false): Promise<string | null> {
    const saved = await this.store.getItemAsync(KEY);
    if (!saved) return null;
    const tokens = JSON.parse(saved) as Tokens;
    if (!force && tokens.expiresAt - MARGIN_MS > this.now()) return tokens.accessToken;
    // A refresh token is used once (rotation): a second parallel refresh would present a spent token,
    // and Home revokes the whole family. Concurrent callers share the renewal in flight.
    if (this.renewing) return this.renewing;
    this.renewing = this.renew(tokens).finally(() => {
      this.renewing = null;
    });
    return this.renewing;
  }

  private renewing: Promise<string | null> | null = null;

  private async renew(tokens: Tokens): Promise<string | null> {
    if (!tokens.refreshToken) {
      await this.signOut();
      return null;
    }
    try {
      const renewed = await this.refresh(tokens.refreshToken);
      await this.save({ ...renewed, refreshToken: renewed.refreshToken ?? tokens.refreshToken });
      return renewed.accessToken;
    } catch {
      await this.signOut();
      return null;
    }
  }
}

/** Token lifetime as reported by the token endpoint, turned into an absolute expiry. */
export function expiresAt(issuedAt: number, expiresIn: number | undefined): number {
  return issuedAt + (expiresIn ?? 300) * 1000;
}
