import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Errors } from '../common/errors.js';
import type { RequestContext } from '../common/request-context.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { verifyPassword } from '../crypto/password.js';
import { localeOf } from '../mail/templates.js';
import { MailerService } from '../mail/mailer.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { VerificationTokensService } from '../verification/verification-tokens.service.js';

export const EmailChangeSchema = z.object({
  newEmail: z.email().max(254),
  password: z.string().max(256).optional(),
});
export const EmailChangeConfirmSchema = z.object({ token: z.string().min(20).max(200) });

/** Changes the contact address only after the new address proved reachable; the old address is told. */
@Injectable()
export class EmailChangeService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly users: UsersRepository,
    private readonly tokens: VerificationTokensService,
    private readonly mailer: MailerService,
    private readonly securityLog: SecurityLogService,
  ) {}

  async request(
    userId: string,
    input: z.input<typeof EmailChangeSchema>,
    context: RequestContext,
  ): Promise<void> {
    const request = EmailChangeSchema.parse(input);
    const user = await this.users.byId(userId);
    if (!user) throw Errors.notFound('The account');
    if (
      user.password_hash &&
      !(request.password && (await verifyPassword(user.password_hash, request.password)))
    ) {
      throw Errors.invalidCredentials();
    }
    if (await this.users.byEmail(request.newEmail))
      throw Errors.conflict('email_taken', 'This e-mail address is already used by another account.');
    const token = await this.tokens.issue(userId, 'email_change', request.newEmail);
    await this.mailer.send(
      request.newEmail,
      'email-change',
      localeOf(user.locale),
      `${this.config.ACCOUNT_CENTER_URL}/confirm-email?token=${token}`,
    );
    await this.securityLog.record('email_change_requested', userId, context);
  }

  async confirm(input: z.input<typeof EmailChangeConfirmSchema>, context: RequestContext): Promise<void> {
    const { token } = EmailChangeConfirmSchema.parse(input);
    const consumed = await this.tokens.consume(token, 'email_change');
    const user = await this.users.byId(consumed.userId);
    if (!user || !consumed.newEmail) throw Errors.invalidToken();
    if (await this.users.byEmail(consumed.newEmail))
      throw Errors.conflict('email_taken', 'This e-mail address is already used by another account.');
    const previous = user.email;
    await this.users.update(user.id, { email: consumed.newEmail, email_verified_at: new Date() });
    await this.securityLog.record('email_changed', user.id, context);
    await this.mailer.send(previous, 'email-changed', localeOf(user.locale));
  }
}
