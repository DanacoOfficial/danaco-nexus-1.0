import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import { Errors } from '../common/errors.js';
import type { RequestContext } from '../common/request-context.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { verifyPassword } from '../crypto/password.js';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';
import { localeOf } from '../mail/templates.js';
import { MailerService } from '../mail/mailer.service.js';
import { SessionRevocationService } from '../oidc/session-revocation.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { LifecycleNotifier } from './lifecycle-notifier.service.js';

export const DeletionRequestSchema = z.object({ password: z.string().max(256).optional() });

/** GDPR rights of access and portability (export) and erasure (deletion after a grace period). */
@Injectable()
export class PrivacyService {
  private readonly logger = new Logger('Privacy');

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    private readonly users: UsersRepository,
    private readonly securityLog: SecurityLogService,
    private readonly revocation: SessionRevocationService,
    private readonly mailer: MailerService,
    private readonly lifecycle: LifecycleNotifier,
  ) {}

  async export(userId: string, context: RequestContext): Promise<Record<string, unknown>> {
    const user = await this.users.byId(userId);
    if (!user) throw Errors.notFound('The account');
    const [organization, devices, passkeys, totp, backupCodes, identities, events] = await Promise.all([
      user.organization_id
        ? this.db
            .selectFrom('organizations')
            .select(['id', 'name', 'slug'])
            .where('id', '=', user.organization_id)
            .executeTakeFirst()
        : undefined,
      this.db
        .selectFrom('devices')
        .select([
          'user_agent',
          'ip_address',
          'authentication_methods',
          'created_at',
          'last_seen_at',
          'revoked_at',
        ])
        .where('user_id', '=', userId)
        .execute(),
      this.db
        .selectFrom('webauthn_credentials')
        .select(['name', 'device_type', 'backed_up', 'created_at', 'last_used_at'])
        .where('user_id', '=', userId)
        .execute(),
      this.db
        .selectFrom('totp_credentials')
        .select(['confirmed_at'])
        .where('user_id', '=', userId)
        .executeTakeFirst(),
      this.db
        .selectFrom('backup_codes')
        .select(['created_at', 'used_at'])
        .where('user_id', '=', userId)
        .execute(),
      this.db
        .selectFrom('federated_identities')
        .innerJoin('federation_providers', 'federation_providers.id', 'federated_identities.provider_id')
        .select(['federation_providers.name', 'federated_identities.created_at'])
        .where('user_id', '=', userId)
        .execute(),
      this.securityLog.forUser(userId, 500),
    ]);
    await this.securityLog.record('data_exported', userId, context);
    return {
      generatedAt: new Date().toISOString(),
      profile: {
        id: user.id,
        email: user.email,
        emailVerifiedAt: user.email_verified_at,
        displayName: user.display_name,
        locale: user.locale,
        timeZone: user.time_zone,
        status: user.status,
        roles: user.roles,
        createdAt: user.created_at,
        passwordChangedAt: user.password_changed_at,
      },
      organization: organization ?? null,
      secondFactors: { totpConfirmedAt: totp?.confirmed_at ?? null, backupCodes, passkeys },
      federatedIdentities: identities,
      devices,
      securityEvents: events,
    };
  }

  async scheduleDeletion(
    userId: string,
    input: z.input<typeof DeletionRequestSchema>,
    context: RequestContext,
    now = new Date(),
  ): Promise<Date> {
    const request = DeletionRequestSchema.parse(input);
    const user = await this.users.byId(userId);
    if (!user) throw Errors.notFound('The account');
    if (
      user.password_hash &&
      !(request.password && (await verifyPassword(user.password_hash, request.password)))
    ) {
      throw Errors.invalidCredentials();
    }
    const when = new Date(now.getTime() + this.config.ACCOUNT_DELETION_GRACE_DAYS * 86_400_000);
    await this.users.update(userId, { status: 'deletion_scheduled', deletion_scheduled_for: when });
    await this.revocation.revokeAllForUser(userId, null);
    await this.securityLog.record('deletion_scheduled', userId, context, { at: when.toISOString() });
    await this.mailer.send(user.email, 'deletion-scheduled', localeOf(user.locale));
    return when;
  }

  /** Deletes accounts whose grace period ended; an account stays until the control plane removed its mailboxes. */
  async processDueDeletions(now = new Date()): Promise<{ deleted: number; failed: number }> {
    let deleted = 0;
    let failed = 0;
    for (const user of await this.users.dueForDeletion(now)) {
      try {
        await this.lifecycle.accountDeleted(user.id);
        await this.revocation.revokeAllForUser(user.id, null);
        await this.users.delete(user.id);
        await this.securityLog.record('account_deleted', null, null, { userId: user.id });
        deleted += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(
          { userId: user.id, error: error instanceof Error ? error.message : String(error) },
          'account deletion postponed',
        );
      }
    }
    return { deleted, failed };
  }
}
