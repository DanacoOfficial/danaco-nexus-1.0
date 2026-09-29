import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  NotFoundError,
  randomToken,
  sha256,
  UnauthorizedError,
  ValidationError,
} from '@nexus/service-kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { accounts, emailTokens, subscriptions } from '../database/schema.js';
import { MailService } from '../mail/mail.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import { hashPassword, passwordContextProblem, verifyPassword } from '../auth/password.js';

const HOUR = 60 * 60 * 1000;
export const EMAIL_VERIFICATION_TTL_MS = 24 * HOUR;
export const PASSWORD_RESET_TTL_MS = HOUR;

export type AccountRow = typeof accounts.$inferSelect;

export interface PublicProfile {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  locale: string;
  avatarFileId: string | null;
  hasPassword: boolean;
  status: string;
  deletionScheduledAt: string | null;
  createdAt: string;
}

export function toProfile(row: AccountRow): PublicProfile {
  return {
    id: row.id,
    email: row.email,
    emailVerified: row.emailVerifiedAt !== null,
    displayName: row.displayName,
    locale: row.locale,
    avatarFileId: row.avatarFileId,
    hasPassword: row.passwordHash !== null,
    status: row.status,
    deletionScheduledAt: row.deletionScheduledAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class AccountsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly tokens: TokensService,
    private readonly clock: Clock,
  ) {}

  async findById(id: string): Promise<AccountRow> {
    const [row] = await this.db.select().from(accounts).where(eq(accounts.id, id));
    if (!row) throw new NotFoundError('Account');
    return row;
  }

  async findByEmail(email: string): Promise<AccountRow | undefined> {
    const [row] = await this.db.select().from(accounts).where(eq(accounts.email, email));
    return row;
  }

  /**
   * Creates an account with a password. Registration of an existing address returns the same
   * response as a new one and sends no second account — the response never reveals whether
   * an e-mail is registered.
   */
  async register(
    input: { email: string; password: string; displayName: string; locale: string },
    meta: RequestMeta,
  ): Promise<void> {
    const problem = passwordContextProblem(input.password, input.email, input.displayName);
    if (problem) throw new ValidationError([{ pointer: '/password', detail: problem }]);
    if (await this.findByEmail(input.email)) return;
    const id = uuidv7();
    const passwordHash = await hashPassword(input.password);
    await this.db.transaction(async (tx) => {
      await tx
        .insert(accounts)
        .values({
          id,
          email: input.email,
          passwordHash,
          displayName: input.displayName,
          locale: input.locale,
          homeRegion: this.config.NEXUS_REGION,
        });
      await tx.insert(subscriptions).values({ accountId: id });
    });
    await this.audit.record('account_registered', id, meta, { method: 'password' });
    await this.sendVerification(id, input.email, input.displayName, input.locale);
  }

  /** Account created by an external identity provider (OIDC, SAML); no password. */
  async createExternal(
    input: { email: string; displayName: string; locale: string; emailVerified: boolean },
    meta: RequestMeta,
    method: string,
  ): Promise<AccountRow> {
    const id = uuidv7();
    const now = this.clock.now();
    await this.db.transaction(async (tx) => {
      await tx
        .insert(accounts)
        .values({
          id,
          email: input.email,
          displayName: input.displayName,
          locale: input.locale,
          homeRegion: this.config.NEXUS_REGION,
          emailVerifiedAt: input.emailVerified ? now : null,
        });
      await tx.insert(subscriptions).values({ accountId: id });
    });
    await this.audit.record('account_registered', id, meta, { method });
    return this.findById(id);
  }

  async sendVerification(
    accountId: string,
    email: string,
    name: string,
    locale: string,
  ): Promise<void> {
    const token = await this.createEmailToken(accountId, 'verify_email', EMAIL_VERIFICATION_TTL_MS);
    await this.mail.send(email, 'verify_email', locale, {
      name,
      link: `${this.config.PORTAL_ORIGIN}/verify-email?token=${token}`,
    });
  }

  private async createEmailToken(
    accountId: string,
    purpose: 'verify_email' | 'reset_password',
    ttlMs: number,
  ): Promise<string> {
    const token = randomToken();
    const now = this.clock.now().getTime();
    await this.db
      .insert(emailTokens)
      .values({
        id: uuidv7(now),
        accountId,
        tokenHash: sha256(token),
        purpose,
        expiresAt: new Date(now + ttlMs),
      });
    return token;
  }

  /** Consumes a single-use e-mail token atomically; returns the account it belongs to. */
  private async consumeEmailToken(
    token: string,
    purpose: 'verify_email' | 'reset_password',
  ): Promise<string> {
    const now = this.clock.now();
    const [row] = await this.db
      .update(emailTokens)
      .set({ consumedAt: now })
      .where(
        and(
          eq(emailTokens.tokenHash, sha256(token)),
          eq(emailTokens.purpose, purpose),
          isNull(emailTokens.consumedAt),
          gt(emailTokens.expiresAt, now),
        ),
      )
      .returning({ accountId: emailTokens.accountId });
    if (!row) throw new UnauthorizedError('invalid_token', 'The link is invalid or has expired');
    return row.accountId;
  }

  async verifyEmail(token: string, meta: RequestMeta): Promise<void> {
    const accountId = await this.consumeEmailToken(token, 'verify_email');
    await this.db
      .update(accounts)
      .set({ emailVerifiedAt: this.clock.now(), updatedAt: this.clock.now() })
      .where(eq(accounts.id, accountId));
    await this.audit.record('email_verified', accountId, meta);
  }

  async resendVerification(accountId: string): Promise<void> {
    const account = await this.findById(accountId);
    if (account.emailVerifiedAt) throw new ConflictError('email_already_verified');
    await this.sendVerification(account.id, account.email, account.displayName, account.locale);
  }

  /** Always succeeds from the caller's point of view (no account enumeration). */
  async requestPasswordReset(email: string, meta: RequestMeta): Promise<void> {
    const account = await this.findByEmail(email);
    if (!account || account.status === 'pending_deletion') return;
    const token = await this.createEmailToken(account.id, 'reset_password', PASSWORD_RESET_TTL_MS);
    await this.mail.send(account.email, 'reset_password', account.locale, {
      name: account.displayName,
      link: `${this.config.PORTAL_ORIGIN}/reset-password?token=${token}`,
    });
    await this.audit.record('password_reset_requested', account.id, meta);
  }

  /** Sets a new password from a reset link and signs out every session. */
  async resetPassword(token: string, password: string, meta: RequestMeta): Promise<void> {
    const accountId = await this.consumeEmailToken(token, 'reset_password');
    const account = await this.findById(accountId);
    const problem = passwordContextProblem(password, account.email, account.displayName);
    if (problem) throw new ValidationError([{ pointer: '/password', detail: problem }]);
    await this.db
      .update(accounts)
      .set({
        passwordHash: await hashPassword(password),
        failedLoginCount: 0,
        lockedUntil: null,
        status: account.status === 'locked' ? 'active' : account.status,
        updatedAt: this.clock.now(),
      })
      .where(eq(accounts.id, accountId));
    await this.tokens.revokeAllSessions(accountId);
    await this.audit.record('password_reset', accountId, meta);
  }

  async changePassword(
    accountId: string,
    sessionId: string,
    currentPassword: string | undefined,
    newPassword: string,
    meta: RequestMeta,
  ): Promise<void> {
    const account = await this.findById(accountId);
    if (
      account.passwordHash &&
      !(await verifyPassword(account.passwordHash, currentPassword ?? ''))
    ) {
      throw new UnauthorizedError('invalid_credentials', 'Current password is incorrect');
    }
    const problem = passwordContextProblem(newPassword, account.email, account.displayName);
    if (problem) throw new ValidationError([{ pointer: '/newPassword', detail: problem }]);
    await this.db
      .update(accounts)
      .set({ passwordHash: await hashPassword(newPassword), updatedAt: this.clock.now() })
      .where(eq(accounts.id, accountId));
    await this.tokens.revokeAllSessions(accountId, sessionId);
    await this.audit.record('password_changed', accountId, meta);
  }

  async updateProfile(
    accountId: string,
    patch: { displayName?: string | undefined; locale?: string | undefined },
  ): Promise<PublicProfile> {
    const values = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    await this.db
      .update(accounts)
      .set({ ...values, updatedAt: this.clock.now() })
      .where(eq(accounts.id, accountId));
    return toProfile(await this.findById(accountId));
  }

  async setAvatar(accountId: string, fileId: string | null): Promise<void> {
    await this.db
      .update(accounts)
      .set({ avatarFileId: fileId, updatedAt: this.clock.now() })
      .where(eq(accounts.id, accountId));
  }
}
