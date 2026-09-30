import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Errors } from '../common/errors.js';
import type { RequestContext } from '../common/request-context.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { checkPassword, hashPassword, verifyPassword } from '../crypto/password.js';
import { localeOf } from '../mail/templates.js';
import { MailerService } from '../mail/mailer.service.js';
import { SessionRevocationService } from '../oidc/session-revocation.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { VerificationTokensService } from '../verification/verification-tokens.service.js';

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(1).max(256),
});
export const ResetRequestSchema = z.object({
  email: z.email().max(254),
  captchaToken: z.string().max(4096).optional(),
});
export const ResetCompleteSchema = z.object({
  token: z.string().min(20).max(200),
  newPassword: z.string().min(1).max(256),
});

@Injectable()
export class PasswordService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly users: UsersRepository,
    private readonly tokens: VerificationTokensService,
    private readonly mailer: MailerService,
    private readonly limits: RateLimitService,
    private readonly securityLog: SecurityLogService,
    private readonly sessions: SessionRevocationService,
  ) {}

  private async minimumLength(organizationId: string | null): Promise<number> {
    const organizationPolicy = await this.users.organizationPasswordMinLength(organizationId);
    return Math.max(this.config.PASSWORD_MIN_LENGTH, organizationPolicy ?? 0);
  }

  async change(
    userId: string,
    input: z.input<typeof ChangePasswordSchema>,
    context: RequestContext,
    keepSessionUid: string | null,
  ): Promise<void> {
    const request = ChangePasswordSchema.parse(input);
    const user = await this.users.byId(userId);
    if (!user?.password_hash) throw Errors.notFound('The account');
    await this.limits.consume({ name: 'password-change:user', points: 10, durationSeconds: 3600 }, userId);
    if (!(await verifyPassword(user.password_hash, request.currentPassword)))
      throw Errors.invalidCredentials();
    const problems = checkPassword(
      request.newPassword,
      user.email,
      await this.minimumLength(user.organization_id),
    );
    if (problems.length > 0) throw Errors.weakPassword(problems);
    await this.users.update(userId, {
      password_hash: await hashPassword(request.newPassword),
      password_changed_at: new Date(),
    });
    await this.sessions.revokeAllForUser(userId, keepSessionUid);
    await this.securityLog.record('password_changed', userId, context);
    await this.mailer.send(user.email, 'password-changed', localeOf(user.locale));
  }

  /**
   * Always succeeds from the caller's point of view. A registered address receives a reset link; an
   * unregistered one receives a notice, so the response never tells whether an account exists.
   */
  async requestReset(input: z.input<typeof ResetRequestSchema>, context: RequestContext): Promise<void> {
    const request = ResetRequestSchema.parse(input);
    await this.limits.consume({ name: 'password-reset:ip', points: 10, durationSeconds: 3600 }, context.ip);
    await this.limits.consume(
      { name: 'password-reset:email', points: 3, durationSeconds: 3600 },
      request.email.toLowerCase(),
    );
    const user = await this.users.byEmail(request.email);
    if (!user || user.status === 'disabled') {
      await this.mailer.send(request.email, 'password-reset-unknown', 'pl');
      return;
    }
    const token = await this.tokens.issue(user.id, 'password_reset');
    await this.mailer.send(
      user.email,
      'password-reset',
      localeOf(user.locale),
      `${this.config.ACCOUNT_CENTER_URL}/reset-password?token=${token}`,
    );
    await this.securityLog.record('password_reset_requested', user.id, context);
  }

  async completeReset(input: z.input<typeof ResetCompleteSchema>, context: RequestContext): Promise<void> {
    const request = ResetCompleteSchema.parse(input);
    // A rejected password must not burn the link, so the token is only read until the password passes.
    const pending = await this.tokens.peek(request.token, 'password_reset');
    const user = await this.users.byId(pending.userId);
    if (!user) throw Errors.invalidToken();
    const problems = checkPassword(
      request.newPassword,
      user.email,
      await this.minimumLength(user.organization_id),
    );
    if (problems.length > 0) throw Errors.weakPassword(problems);
    await this.tokens.consume(request.token, 'password_reset');
    await this.users.update(user.id, {
      password_hash: await hashPassword(request.newPassword),
      password_changed_at: new Date(),
      failed_login_count: 0,
      locked_until: null,
      // A reset link proves control of the mailbox, which also verifies a pending address.
      email_verified_at: user.email_verified_at ?? new Date(),
      status: user.status === 'pending' ? 'active' : user.status,
    });
    await this.sessions.revokeAllForUser(user.id, null);
    await this.securityLog.record('password_reset_completed', user.id, context);
    await this.mailer.send(user.email, 'password-changed', localeOf(user.locale));
  }
}
