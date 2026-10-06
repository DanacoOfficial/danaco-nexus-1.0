import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  type Principal,
} from '@nexus/service-kit';
import { and, asc, eq, gt, lte } from 'drizzle-orm';
import type { Logger } from 'pino';
import { AccountsService, toProfile } from '../accounts/accounts.service.js';
import { AuditService } from '../audit/audit.service.js';
import { verifyPassword } from '../auth/password.js';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import {
  accounts,
  auditEvents,
  dataExports,
  devices,
  externalIdentities,
  organizationMembers,
  organizations,
  sessions,
  subscriptions,
  syncEntities,
  totpCredentials,
  webauthnCredentials,
} from '../database/schema.js';
import { ServiceClient } from '../internal/service-client.js';
import { MailService } from '../mail/mail.service.js';
import { TokensService } from '../tokens/tokens.service.js';

export const DELETION_GRACE_DAYS = 14;
export const EXPORT_RETENTION_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
export const PRIVACY_LOGGER = Symbol('PRIVACY_LOGGER');

/** GDPR: data portability (Art. 20) and erasure with a grace period (Art. 17). */
@Injectable()
export class PrivacyService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    @Inject(PRIVACY_LOGGER) private readonly logger: Logger,
    private readonly accounts: AccountsService,
    private readonly tokens: TokensService,
    private readonly services: ServiceClient,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  /** Everything Account stores about the person, in a machine-readable document. */
  async buildExport(accountId: string) {
    const account = await this.accounts.findById(accountId);
    const [
      identities,
      deviceRows,
      sessionRows,
      passkeys,
      totp,
      subscription,
      audit,
      orgs,
      syncRows,
    ] = await Promise.all([
      this.db
        .select({
          provider: externalIdentities.provider,
          email: externalIdentities.email,
          createdAt: externalIdentities.createdAt,
        })
        .from(externalIdentities)
        .where(eq(externalIdentities.accountId, accountId)),
      this.db
        .select({
          name: devices.name,
          platform: devices.platform,
          clientVersion: devices.clientVersion,
          createdAt: devices.createdAt,
          lastSeenAt: devices.lastSeenAt,
          revokedAt: devices.revokedAt,
        })
        .from(devices)
        .where(eq(devices.accountId, accountId)),
      this.db
        .select({
          clientId: sessions.clientId,
          ip: sessions.ip,
          userAgent: sessions.userAgent,
          createdAt: sessions.createdAt,
          lastUsedAt: sessions.lastUsedAt,
          revokedAt: sessions.revokedAt,
        })
        .from(sessions)
        .where(eq(sessions.accountId, accountId)),
      this.db
        .select({
          name: webauthnCredentials.name,
          createdAt: webauthnCredentials.createdAt,
          lastUsedAt: webauthnCredentials.lastUsedAt,
        })
        .from(webauthnCredentials)
        .where(eq(webauthnCredentials.accountId, accountId)),
      this.db
        .select({ confirmedAt: totpCredentials.confirmedAt })
        .from(totpCredentials)
        .where(eq(totpCredentials.accountId, accountId)),
      this.db
        .select({
          plan: subscriptions.plan,
          status: subscriptions.status,
          currentPeriodEnd: subscriptions.currentPeriodEnd,
        })
        .from(subscriptions)
        .where(eq(subscriptions.accountId, accountId)),
      this.db
        .select({
          type: auditEvents.type,
          ip: auditEvents.ip,
          userAgent: auditEvents.userAgent,
          details: auditEvents.details,
          createdAt: auditEvents.createdAt,
        })
        .from(auditEvents)
        .where(eq(auditEvents.accountId, accountId))
        .orderBy(asc(auditEvents.id)),
      this.db
        .select({
          name: organizations.name,
          domain: organizations.domain,
          role: organizationMembers.role,
        })
        .from(organizationMembers)
        .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
        .where(eq(organizationMembers.accountId, accountId)),
      this.db
        .select({
          dataType: syncEntities.dataType,
          idString: syncEntities.idString,
          version: syncEntities.version,
          mtime: syncEntities.mtime,
          deleted: syncEntities.deleted,
          specifics: syncEntities.specifics,
        })
        .from(syncEntities)
        .where(eq(syncEntities.accountId, accountId)),
    ]);
    return {
      format: 'nexus-account-export/1',
      generatedAt: this.clock.now().toISOString(),
      profile: toProfile(account),
      externalIdentities: identities,
      devices: deviceRows,
      sessions: sessionRows,
      passkeys,
      twoFactor: { totpEnabled: Boolean(totp[0]?.confirmedAt) },
      subscription: subscription[0] ?? null,
      organizations: orgs,
      auditLog: audit,
      // Sync entities are exported as stored; sensitive types are ciphertext only the browser can open.
      sync: syncRows.map((row) => ({
        dataType: row.dataType,
        id: row.idString,
        version: row.version.toString(),
        modified: new Date(Number(row.mtime)).toISOString(),
        deleted: row.deleted,
        specificsBase64: row.specifics.toString('base64'),
      })),
      otherServices: {
        cloud: `${this.config.CLOUD_PUBLIC_URL}/v1/me/export`,
        assistant: 'GET /v1/assistant/conversations (Nexus assistant API)',
      },
    };
  }

  async requestExport(accountId: string, meta: RequestMeta) {
    const id = uuidv7();
    const content = await this.buildExport(accountId);
    const expiresAt = new Date(this.clock.now().getTime() + EXPORT_RETENTION_DAYS * DAY);
    await this.db
      .insert(dataExports)
      .values({ id, accountId, status: 'ready', content, expiresAt });
    await this.audit.record('data_export_requested', accountId, meta, { exportId: id });
    return { id, status: 'ready' as const, expiresAt: expiresAt.toISOString() };
  }

  async getExport(accountId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(dataExports)
      .where(
        and(
          eq(dataExports.id, id),
          eq(dataExports.accountId, accountId),
          gt(dataExports.expiresAt, this.clock.now()),
        ),
      );
    if (!row) throw new NotFoundError('Export');
    return row.content;
  }

  /**
   * Schedules erasure after a grace period. Re-authentication is required: the current password,
   * or — for accounts without one — a session signed in with a second factor or passkey.
   */
  async scheduleDeletion(principal: Principal, password: string | undefined, meta: RequestMeta) {
    const account = await this.accounts.findById(principal.accountId);
    if (account.status === 'pending_deletion')
      throw new ConflictError('deletion_already_scheduled');
    if (account.passwordHash) {
      if (!(await verifyPassword(account.passwordHash, password ?? '')))
        throw new UnauthorizedError('invalid_credentials', 'Password is incorrect');
    } else if (!principal.amr.some((m) => ['otp', 'hwk', 'fed'].includes(m))) {
      throw new ForbiddenError('step_up_required');
    }
    const scheduledAt = new Date(this.clock.now().getTime() + DELETION_GRACE_DAYS * DAY);
    await this.db
      .update(accounts)
      .set({
        status: 'pending_deletion',
        deletionScheduledAt: scheduledAt,
        updatedAt: this.clock.now(),
      })
      .where(eq(accounts.id, account.id));
    await this.tokens.revokeAllSessions(account.id, principal.sessionId);
    await this.audit.record('deletion_scheduled', account.id, meta, {
      scheduledAt: scheduledAt.toISOString(),
    });
    await this.mail.send(account.email, 'deletion_scheduled', account.locale, {
      name: account.displayName,
      date: scheduledAt.toISOString().slice(0, 10),
      link: `${this.config.PORTAL_ORIGIN}/privacy`,
    });
    return { status: 'pending_deletion' as const, deletionScheduledAt: scheduledAt.toISOString() };
  }

  async cancelDeletion(accountId: string, meta: RequestMeta) {
    const account = await this.accounts.findById(accountId);
    if (account.status !== 'pending_deletion') throw new ConflictError('deletion_not_scheduled');
    await this.db
      .update(accounts)
      .set({ status: 'active', deletionScheduledAt: null, updatedAt: this.clock.now() })
      .where(eq(accounts.id, accountId));
    await this.audit.record('deletion_canceled', accountId, meta);
    return { status: 'active' as const };
  }

  /**
   * Erases accounts whose grace period ended. Cloud and assistant data go first; the account row
   * (and by cascade sessions, keys, sync data, audit events) is removed only after both confirm,
   * so a failed downstream call is retried by the next run instead of leaving orphaned data.
   */
  async purgeDue(): Promise<{ purged: number; failed: number }> {
    const due = await this.db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.status, 'pending_deletion'),
          lte(accounts.deletionScheduledAt, this.clock.now()),
        ),
      );
    let purged = 0;
    let failed = 0;
    for (const { id } of due) {
      try {
        for (const audience of ['cloud', 'assistant'] as const) {
          const response = await this.services.request(
            audience,
            'DELETE',
            `/v1/internal/accounts/${id}`,
            id,
          );
          if (!response.ok && response.status !== 404)
            throw new Error(`${audience} answered ${response.status}`);
        }
        await this.tokens.revokeAllSessions(id);
        await this.db.delete(accounts).where(eq(accounts.id, id));
        purged += 1;
      } catch (error) {
        failed += 1;
        this.logger.error({ err: error, accountId: id }, 'account purge failed; will retry');
      }
    }
    return { purged, failed };
  }
}
