import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CaptchaService } from '../captcha/captcha.service.js';
import { Errors } from '../common/errors.js';
import type { RequestContext } from '../common/request-context.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { checkPassword, hashPassword } from '../crypto/password.js';
import { localeOf } from '../mail/templates.js';
import { MailerService } from '../mail/mailer.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { VerificationTokensService } from '../verification/verification-tokens.service.js';

export const RegistrationRequestSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((value) => value.trim()),
  password: z.string().min(1).max(256),
  displayName: z.string().trim().min(1).max(100),
  locale: z.enum(['pl-PL', 'en-US']).default('pl-PL'),
  captchaToken: z.string().max(4096).optional(),
});
export type RegistrationRequest = z.input<typeof RegistrationRequestSchema>;

export const VerifyEmailSchema = z.object({ token: z.string().min(20).max(200) });

/**
 * Self-service sign-up. The response is identical whether or not the address is already registered;
 * the owner of an existing account gets a notice instead of a second account (no account enumeration).
 */
@Injectable()
export class RegistrationService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly users: UsersRepository,
    private readonly tokens: VerificationTokensService,
    private readonly mailer: MailerService,
    private readonly captcha: CaptchaService,
    private readonly limits: RateLimitService,
    private readonly securityLog: SecurityLogService,
  ) {}

  async register(input: RegistrationRequest, context: RequestContext, deviceId: string): Promise<void> {
    const request = RegistrationRequestSchema.parse(input);
    await this.limits.consume(
      { name: 'registration:ip', points: this.config.REGISTRATIONS_PER_IP_PER_DAY, durationSeconds: 86_400 },
      context.ip,
    );
    await this.limits.consume({ name: 'registration:device', points: 3, durationSeconds: 86_400 }, deviceId);
    await this.captcha.verify(request.captchaToken, context.ip);

    const problems = checkPassword(request.password, request.email, this.config.PASSWORD_MIN_LENGTH);
    if (problems.length > 0) throw Errors.weakPassword(problems);

    const locale = localeOf(request.locale);
    const existing = await this.users.byEmail(request.email);
    if (existing) {
      // Hashing anyway keeps the response time of both branches equal.
      await hashPassword(request.password);
      await this.mailer.send(
        existing.email,
        'already-registered',
        localeOf(existing.locale),
        `${this.config.ACCOUNT_CENTER_URL}/sign-in`,
      );
      return;
    }
    const user = await this.users.create({
      email: request.email,
      display_name: request.displayName,
      password_hash: await hashPassword(request.password),
      password_changed_at: new Date(),
      status: 'pending',
      locale: request.locale,
    });
    const token = await this.tokens.issue(user.id, 'email_verification');
    await this.mailer.send(
      user.email,
      'verify-email',
      locale,
      `${this.config.ACCOUNT_CENTER_URL}/verify-email?token=${token}`,
    );
    await this.securityLog.record('registration', user.id, context);
  }

  async verifyEmail(
    input: z.input<typeof VerifyEmailSchema>,
    context: RequestContext,
  ): Promise<{ userId: string }> {
    const { token } = VerifyEmailSchema.parse(input);
    const consumed = await this.tokens.consume(token, 'email_verification');
    const user = await this.users.byId(consumed.userId);
    if (!user) throw Errors.invalidToken();
    await this.users.update(user.id, {
      email_verified_at: new Date(),
      status: user.status === 'pending' ? 'active' : user.status,
    });
    await this.securityLog.record('email_verified', user.id, context);
    return { userId: user.id };
  }
}
