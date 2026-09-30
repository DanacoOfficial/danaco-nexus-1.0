import { Inject, Injectable } from '@nestjs/common';
import { DomainError, UnauthorizedError } from '@nexus/service-kit';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';
import { eq, sql } from 'drizzle-orm';
import { AccountsService, type AccountRow } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import type { RequestMeta } from '../common/request-meta.js';
import { DATABASE, type Database } from '../database/db.js';
import { accounts } from '../database/schema.js';
import { TotpService } from '../mfa/totp.service.js';
import { PasskeysService } from '../passkeys/passkeys.service.js';
import { TokensService, type Audience } from '../tokens/tokens.service.js';
import { MfaChallengeStore } from './mfa-challenge.store.js';
import { verifyPassword } from './password.js';

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;
export const PORTAL_CLIENT_ID = 'nexus-portal';
export const PORTAL_SCOPES = ['nexus.account', 'nexus.cloud', 'nexus.assistant', 'nexus.sync'];

export type MfaMethod = 'totp' | 'backup_code' | 'passkey';

export interface EstablishedSession {
  kind: 'session';
  accountId: string;
  sessionId: string;
  refreshToken: string;
  accessToken: string;
  expiresIn: number;
  amr: string[];
}

export interface PendingMfa {
  kind: 'mfa';
  challengeId: string;
  methods: MfaMethod[];
}

export type LoginOutcome = EstablishedSession | PendingMfa;

/**
 * Sign-in orchestration: first factor (password, passkey, external identity), optional second
 * factor, then a session with a refresh token and an access token for the Account audience.
 */
@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly accounts: AccountsService,
    private readonly tokens: TokensService,
    private readonly totp: TotpService,
    private readonly passkeys: PasskeysService,
    private readonly challenges: MfaChallengeStore,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async mfaMethods(accountId: string): Promise<MfaMethod[]> {
    const methods: MfaMethod[] = [];
    if (await this.totp.isEnabled(accountId)) methods.push('totp', 'backup_code');
    if ((await this.passkeys.count(accountId)) > 0) methods.push('passkey');
    return methods;
  }

  private assertUsable(account: AccountRow): void {
    const now = this.clock.now();
    if (account.lockedUntil && account.lockedUntil > now) {
      throw new DomainError(
        'account_locked',
        423,
        'Account temporarily locked',
        'Too many failed sign-in attempts',
        { retryAfter: account.lockedUntil.toISOString() },
      );
    }
  }

  async passwordLogin(
    email: string,
    password: string,
    meta: RequestMeta,
    clientId = PORTAL_CLIENT_ID,
  ): Promise<LoginOutcome> {
    const account = await this.accounts.findByEmail(email);
    if (account) this.assertUsable(account);
    const valid = await verifyPassword(account?.passwordHash ?? null, password);
    if (!account || !valid) {
      if (account) await this.registerFailure(account, meta);
      throw new UnauthorizedError('invalid_credentials', 'E-mail or password is incorrect');
    }
    await this.db
      .update(accounts)
      .set({ failedLoginCount: 0, lockedUntil: null })
      .where(eq(accounts.id, account.id));
    return this.afterFirstFactor(account, ['pwd'], meta, clientId);
  }

  private async registerFailure(account: AccountRow, meta: RequestMeta): Promise<void> {
    const [row] = await this.db
      .update(accounts)
      .set({ failedLoginCount: sql`${accounts.failedLoginCount} + 1` })
      .where(eq(accounts.id, account.id))
      .returning({ failed: accounts.failedLoginCount });
    await this.audit.record('login_failed', account.id, meta, { reason: 'password' });
    if (row && row.failed >= MAX_FAILED_LOGINS) {
      await this.db
        .update(accounts)
        .set({
          lockedUntil: new Date(this.clock.now().getTime() + LOCKOUT_MS),
          failedLoginCount: 0,
        })
        .where(eq(accounts.id, account.id));
      await this.audit.record('account_locked', account.id, meta, { minutes: LOCKOUT_MS / 60000 });
    }
  }

  /** Continues after a first factor: either a second-factor challenge or a session. */
  async afterFirstFactor(
    account: AccountRow,
    amr: string[],
    meta: RequestMeta,
    clientId: string,
    authorizeRequest?: string,
  ): Promise<LoginOutcome> {
    this.assertUsable(account);
    const methods = await this.mfaMethods(account.id);
    // A user-verified passkey is already multi-factor (possession + PIN/biometric).
    if (methods.length > 0 && !amr.includes('hwk')) {
      const challengeId = await this.challenges.create({
        accountId: account.id,
        clientId,
        amr,
        ...(authorizeRequest ? { authorizeRequest } : {}),
      });
      return { kind: 'mfa', challengeId, methods };
    }
    return this.establish(account.id, amr, meta, clientId);
  }

  async establish(
    accountId: string,
    amr: string[],
    meta: RequestMeta,
    clientId: string,
    audience: Audience = 'account',
    scopes = PORTAL_SCOPES,
  ): Promise<EstablishedSession> {
    const { sessionId, refreshToken } = await this.tokens.createSession(
      accountId,
      clientId,
      amr,
      meta,
    );
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(
      accountId,
      sessionId,
      audience,
      scopes,
      amr,
    );
    await this.audit.record('login_succeeded', accountId, meta, { amr, clientId });
    return { kind: 'session', accountId, sessionId, refreshToken, accessToken, expiresIn, amr };
  }

  async completeMfaWithCode(
    challengeId: string,
    method: 'totp' | 'backup_code',
    code: string,
    meta: RequestMeta,
  ): Promise<EstablishedSession & { authorizeRequest?: string }> {
    const challenge = await this.challenges.get(challengeId);
    const ok =
      method === 'totp'
        ? await this.totp.verify(challenge.accountId, code)
        : await this.totp.useBackupCode(challenge.accountId, code, meta);
    if (!ok) {
      await this.challenges.fail(challengeId, challenge);
      await this.audit.record('mfa_challenge_failed', challenge.accountId, meta, { method });
      throw new UnauthorizedError('invalid_mfa_code', 'The code is not valid');
    }
    await this.challenges.consume(challengeId);
    const session = await this.establish(
      challenge.accountId,
      [...challenge.amr, method === 'totp' ? 'otp' : 'rec'],
      meta,
      challenge.clientId,
    );
    return {
      ...session,
      ...(challenge.authorizeRequest ? { authorizeRequest: challenge.authorizeRequest } : {}),
    };
  }

  async mfaPasskeyOptions(challengeId: string) {
    const challenge = await this.challenges.get(challengeId);
    return this.passkeys.authenticationOptions(challenge.accountId);
  }

  async completeMfaWithPasskey(
    challengeId: string,
    handle: string,
    response: AuthenticationResponseJSON,
    meta: RequestMeta,
  ): Promise<EstablishedSession & { authorizeRequest?: string }> {
    const challenge = await this.challenges.get(challengeId);
    try {
      const result = await this.passkeys.authenticate(handle, response);
      // The WebAuthn handle is supplied by the client: a handle from the usernameless sign-in
      // options carries no account, so the asserting credential must belong to this challenge's
      // account — otherwise someone who knows the password could finish with their own passkey.
      if (result.accountId !== challenge.accountId)
        throw new UnauthorizedError('webauthn_unknown_credential', 'Unknown passkey');
    } catch (error) {
      await this.challenges.fail(challengeId, challenge);
      await this.audit.record('mfa_challenge_failed', challenge.accountId, meta, {
        method: 'passkey',
      });
      throw error;
    }
    await this.challenges.consume(challengeId);
    const session = await this.establish(
      challenge.accountId,
      [...challenge.amr, 'hwk'],
      meta,
      challenge.clientId,
    );
    return {
      ...session,
      ...(challenge.authorizeRequest ? { authorizeRequest: challenge.authorizeRequest } : {}),
    };
  }

  /** Usernameless sign-in with a discoverable passkey. */
  async passkeyLogin(
    handle: string,
    response: AuthenticationResponseJSON,
    meta: RequestMeta,
    clientId = PORTAL_CLIENT_ID,
  ): Promise<LoginOutcome> {
    const { accountId, userVerified } = await this.passkeys.authenticate(handle, response);
    const account = await this.accounts.findById(accountId);
    return this.afterFirstFactor(account, userVerified ? ['hwk', 'user'] : ['swk'], meta, clientId);
  }

  async refresh(
    refreshToken: string,
    meta: RequestMeta,
  ): Promise<{ accessToken: string; expiresIn: number; refreshToken: string; accountId: string }> {
    const exchanged = await this.tokens.exchangeRefreshToken(refreshToken, true, meta);
    const { accessToken, expiresIn } = await this.tokens.issueAccessToken(
      exchanged.accountId,
      exchanged.sessionId,
      'account',
      PORTAL_SCOPES,
      exchanged.amr,
    );
    return {
      accessToken,
      expiresIn,
      refreshToken: exchanged.refreshToken!,
      accountId: exchanged.accountId,
    };
  }
}
