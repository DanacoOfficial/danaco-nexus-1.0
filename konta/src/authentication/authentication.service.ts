import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { DomainError, Errors } from '../common/errors.js';
import type { RequestContext } from '../common/request-context.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { verifyAgainstDummy, verifyPassword } from '../crypto/password.js';
import { DATABASE } from '../database/database.js';
import type { Database, User } from '../database/schema.js';
import { BackupCodesService } from '../mfa/backup-codes.service.js';
import { TotpService } from '../mfa/totp.service.js';
import { WebauthnService } from '../mfa/webauthn.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';

export interface SecondFactorState {
  /** A second factor must be presented before a session is issued. */
  required: boolean;
  /** The organization requires MFA but the user has not enrolled a factor yet. */
  enrollmentRequired: boolean;
  methods: ('totp' | 'passkey' | 'backup_code')[];
}

export type SecondFactorMethod = 'totp' | 'backup_code';

/**
 * Primary and second-factor authentication. Failures are counted per account and per client address;
 * the account locks for a configured time after too many failures, and the response for an unknown
 * address is indistinguishable from a wrong password (same message, same Argon2 work).
 */
@Injectable()
export class AuthenticationService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    private readonly users: UsersRepository,
    private readonly totp: TotpService,
    private readonly backupCodes: BackupCodesService,
    private readonly webauthn: WebauthnService,
    private readonly limits: RateLimitService,
    private readonly securityLog: SecurityLogService,
  ) {}

  async authenticatePassword(
    email: string,
    password: string,
    context: RequestContext,
    now = new Date(),
  ): Promise<User> {
    await this.limits.consume({ name: 'login:ip', points: 50, durationSeconds: 900 }, context.ip);
    const user = await this.users.byEmail(email);
    if (!user?.password_hash) {
      await verifyAgainstDummy(password);
      await this.securityLog.record('login_failure', null, context, { reason: 'unknown_account' });
      throw Errors.invalidCredentials();
    }
    if (user.locked_until && user.locked_until > now) {
      throw Errors.accountLocked(Math.ceil((user.locked_until.getTime() - now.getTime()) / 1000));
    }
    if (!(await verifyPassword(user.password_hash, password))) {
      const failures = await this.users.recordFailure(user.id);
      await this.securityLog.record('login_failure', user.id, context, {
        reason: 'wrong_password',
        failures,
      });
      if (failures >= this.config.LOGIN_MAX_FAILURES) {
        const lockedUntil = new Date(now.getTime() + this.config.LOGIN_LOCKOUT_MINUTES * 60_000);
        await this.users.update(user.id, { locked_until: lockedUntil, failed_login_count: 0 });
        await this.securityLog.record('account_locked', user.id, context, {
          until: lockedUntil.toISOString(),
        });
      }
      throw Errors.invalidCredentials();
    }
    return this.admit(user, context);
  }

  /** Checks the account status after any successful primary authentication (password, passkey, federation). */
  async admit(user: User, context: RequestContext): Promise<User> {
    if (user.status === 'disabled')
      throw new DomainError('account_disabled', 403, 'The account is disabled.');
    if (user.status === 'pending') {
      throw new DomainError('email_not_verified', 403, 'Confirm your e-mail address before signing in.');
    }
    let admitted = user;
    if (user.status === 'deletion_scheduled') {
      admitted = await this.users.update(user.id, { status: 'active', deletion_scheduled_for: null });
      await this.securityLog.record('deletion_cancelled', user.id, context);
    }
    if (admitted.failed_login_count > 0 || admitted.locked_until) {
      admitted = await this.users.update(user.id, { failed_login_count: 0, locked_until: null });
    }
    return admitted;
  }

  async secondFactorState(user: User): Promise<SecondFactorState> {
    const [totp, passkeys, backupCodes] = await Promise.all([
      this.totp.isEnabled(user.id),
      this.webauthn.count(user.id),
      this.backupCodes.remaining(user.id),
    ]);
    const methods: SecondFactorState['methods'] = [];
    if (totp) methods.push('totp');
    if (passkeys > 0) methods.push('passkey');
    if (backupCodes > 0 && methods.length > 0) methods.push('backup_code');
    const organizationRequires = user.organization_id
      ? ((
          await this.db
            .selectFrom('organizations')
            .select('mfa_required')
            .where('id', '=', user.organization_id)
            .executeTakeFirst()
        )?.mfa_required ?? false)
      : false;
    return {
      required: methods.length > 0 || organizationRequires,
      enrollmentRequired: organizationRequires && methods.length === 0,
      methods,
    };
  }

  async verifySecondFactor(
    user: User,
    method: SecondFactorMethod,
    value: string,
    context: RequestContext,
  ): Promise<void> {
    await this.limits.consume({ name: 'mfa:user', points: 10, durationSeconds: 900 }, user.id);
    const valid =
      method === 'totp'
        ? await this.totp.verify(user.id, value.trim())
        : await this.backupCodes.consume(user.id, value);
    if (!valid) {
      await this.securityLog.record('mfa_failure', user.id, context, { method });
      throw Errors.invalidSecondFactor();
    }
    if (method === 'backup_code') {
      await this.securityLog.record('backup_code_used', user.id, context, {
        remaining: await this.backupCodes.remaining(user.id),
      });
    }
  }
}
