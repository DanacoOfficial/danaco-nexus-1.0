import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../tokens.js';
import { SQL_POOL, type SqlPool } from './database.js';

export type DomainKind = 'system' | 'customer';
export type DkimStage = 'pending' | 'active' | 'retiring' | 'retired';
export type DkimAlgorithm = 'rsa-sha256' | 'ed25519-sha256';
export type MailboxKind = 'user' | 'shared';

export interface DomainRow {
  name: string;
  organizationId: string | null;
  kind: DomainKind;
  ownershipToken: string;
  verifiedAt: Date | null;
}

export interface DkimKeyRow {
  id: string;
  domain: string;
  selector: string;
  algorithm: DkimAlgorithm;
  stage: DkimStage;
  publicKeyPem: string;
  stageChangedAt: Date;
}

export interface ListOwnerRow {
  listId: string;
  address: string;
  domain: string;
  ownerSubject: string;
}

export interface MailboxRow {
  id: string;
  address: string;
  domain: string;
  kind: MailboxKind;
  ownerSubject: string | null;
  legalHold: boolean;
  probationUntil: Date | null;
}

export type SharedRights = 'read' | 'read-send';

export interface SharedGrantRow {
  mailboxId: string;
  memberId: string;
  rights: SharedRights;
  /** Filled when read; ignored when written. */
  memberAddress?: string;
}

export interface RetentionMailboxRow {
  id: string;
  legalHold: boolean;
  organizationId: string;
  retentionDays: number;
}

export type LimitScope = 'organization' | 'mailbox';

/** Sending limits; `null` keeps the platform default of that limit. */
export interface SendingLimits {
  dailyRecipients: number | null;
  maxMessageBytes: number | null;
  maxRecipients: number | null;
}

export const NO_LIMITS: SendingLimits = { dailyRecipients: null, maxMessageBytes: null, maxRecipients: null };

interface LimitColumns {
  daily_recipients: number | null;
  max_message_bytes: number | null;
  max_recipients: number | null;
}

/** A stored limit with the sender addresses (mailbox) or domains (organization) it applies to. */
export interface SendingLimitTarget {
  scope: LimitScope;
  id: string;
  senders: string[];
  limits: SendingLimits;
}

/** A sign-in failure, ban or abuse event reported by the mail server (ADR-0093). */
export interface SecurityEvent {
  at: Date;
  event: string;
  remoteIp: string | null;
  account: string | null;
  protocol: string | null;
  details: Record<string, unknown>;
}

/** An OpenPGP public key published for one address (ADR-0078). */
export interface WkdKeyRow {
  address: string;
  domain: string;
  hash: string;
  ownerSubject: string;
  publicKey: Buffer;
}

export interface AuditEntry {
  actor: string;
  action: string;
  target: string;
  details?: Record<string, unknown>;
}

export interface TraceEvent {
  at: Date;
  event: string;
  queueId: string | null;
  messageId: string | null;
  sender: string | null;
  recipient: string | null;
  remoteHost: string | null;
  status: string | null;
  details: Record<string, unknown>;
}

export interface TraceQuery {
  messageId?: string;
  address?: string;
  from: Date;
  to: Date;
  limit: number;
}

const asDate = (value: unknown): Date => (value instanceof Date ? value : new Date(String(value)));

/** SQL access for the control plane. Every method is a single statement, so none needs a transaction. */
@Injectable()
export class ControlPlaneStore {
  constructor(
    @Inject(SQL_POOL) private readonly db: SqlPool,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // Audit

  async audit(entry: AuditEntry): Promise<void> {
    await this.db.query(
      'INSERT INTO audit_log (at, actor, action, target, details) VALUES ($1, $2, $3, $4, $5)',
      [this.clock(), entry.actor, entry.action, entry.target, JSON.stringify(entry.details ?? {})],
    );
  }

  async auditLog(
    limit: number,
    before?: number,
  ): Promise<(AuditEntry & { id: number; at: Date; details: Record<string, unknown> })[]> {
    const { rows } = await this.db.query<{
      id: string | number;
      at: Date;
      actor: string;
      action: string;
      target: string;
      details: Record<string, unknown>;
    }>(
      `SELECT id, at, actor, action, target, details FROM audit_log
       WHERE ($1::bigint IS NULL OR id < $1) ORDER BY id DESC LIMIT $2`,
      [before ?? null, limit],
    );
    return rows.map((row) => ({ ...row, id: Number(row.id), at: asDate(row.at) }));
  }

  // Mail accounts (Nexus Home `sub`)

  /** When the person first used Nexus Mail; the first call records it. */
  async firstSeen(subject: string): Promise<Date> {
    await this.db.query(
      'INSERT INTO mail_accounts (subject, first_seen_at) VALUES ($1, $2) ON CONFLICT (subject) DO NOTHING',
      [subject, this.clock()],
    );
    const { rows } = await this.db.query<{ first_seen_at: Date }>(
      'SELECT first_seen_at FROM mail_accounts WHERE subject = $1',
      [subject],
    );
    return asDate(rows[0]?.first_seen_at);
  }

  async primaryMailboxId(subject: string): Promise<string | null> {
    const { rows } = await this.db.query<{ primary_mailbox_id: string | null }>(
      'SELECT primary_mailbox_id FROM mail_accounts WHERE subject = $1',
      [subject],
    );
    return rows[0]?.primary_mailbox_id ?? null;
  }

  async setPrimaryMailbox(subject: string, mailboxId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO mail_accounts (subject, primary_mailbox_id, first_seen_at) VALUES ($1, $2, $3)
       ON CONFLICT (subject) DO UPDATE SET primary_mailbox_id = EXCLUDED.primary_mailbox_id`,
      [subject, mailboxId, this.clock()],
    );
  }

  /**
   * Owners of mailboxes, self-service domains or groups whose account Nexus Home has not confirmed
   * since `before`, oldest check first.
   */
  async accountsToCheck(before: Date, limit: number): Promise<string[]> {
    const { rows } = await this.db.query<{ owner_subject: string; checked_at: Date | null }>(
      `SELECT DISTINCT o.owner_subject, a.checked_at FROM (
         SELECT owner_subject FROM mailboxes WHERE owner_subject IS NOT NULL
         UNION SELECT owner_subject FROM domain_owners
         UNION SELECT owner_subject FROM list_owners
         UNION SELECT owner_subject FROM external_accounts
         UNION SELECT owner_subject FROM booking_grants
         UNION SELECT owner_subject FROM wkd_keys
       ) o
       LEFT JOIN mail_accounts a ON a.subject = o.owner_subject
       WHERE a.checked_at IS NULL OR a.checked_at < $1`,
      [before],
    );
    return rows
      .sort(
        (a, b) =>
          (a.checked_at ? asDate(a.checked_at).getTime() : 0) -
          (b.checked_at ? asDate(b.checked_at).getTime() : 0),
      )
      .slice(0, limit)
      .map((row) => row.owner_subject);
  }

  async markChecked(subject: string): Promise<void> {
    await this.db.query(
      `INSERT INTO mail_accounts (subject, first_seen_at, checked_at) VALUES ($1, $2, $2)
       ON CONFLICT (subject) DO UPDATE SET checked_at = EXCLUDED.checked_at`,
      [subject, this.clock()],
    );
  }

  // Organizations

  async organizations(): Promise<{ id: string; name: string }[]> {
    const { rows } = await this.db.query<{ id: string; name: string }>(
      'SELECT id, name FROM organizations ORDER BY name, id',
    );
    return rows.map((row) => ({ id: row.id, name: row.name }));
  }

  /** Retention of an organization in days (`null` keeps mail forever); `undefined` when it is unknown. */
  async organizationRetention(id: string): Promise<number | null | undefined> {
    const { rows } = await this.db.query<{ retention_days: number | null }>(
      'SELECT retention_days FROM organizations WHERE id = $1',
      [id],
    );
    return rows[0] ? rows[0].retention_days : undefined;
  }

  /** Returns false when the organization is unknown. */
  async setOrganizationRetention(id: string, retentionDays: number | null): Promise<boolean> {
    const result = await this.db.query('UPDATE organizations SET retention_days = $2 WHERE id = $1', [
      id,
      retentionDays,
    ]);
    return Number(result.rowCount) > 0;
  }

  // Sending limits

  async sendingLimits(scope: LimitScope, scopeId: string): Promise<SendingLimits> {
    const { rows } = await this.db.query<LimitColumns>(
      `SELECT daily_recipients, max_message_bytes, max_recipients
       FROM sending_limits WHERE scope = $1 AND scope_id = $2`,
      [scope, scopeId],
    );
    return rows[0] ? ControlPlaneStore.limits(rows[0]) : { ...NO_LIMITS };
  }

  /** Stores the limits; a row without any limit would only repeat the defaults, so it is removed. */
  async setSendingLimits(scope: LimitScope, scopeId: string, limits: SendingLimits): Promise<void> {
    if (Object.values(limits).every((value) => value === null)) {
      await this.db.query('DELETE FROM sending_limits WHERE scope = $1 AND scope_id = $2', [scope, scopeId]);
      return;
    }
    await this.db.query(
      `INSERT INTO sending_limits (scope, scope_id, daily_recipients, max_message_bytes, max_recipients, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (scope, scope_id) DO UPDATE SET daily_recipients = EXCLUDED.daily_recipients,
         max_message_bytes = EXCLUDED.max_message_bytes, max_recipients = EXCLUDED.max_recipients,
         updated_at = EXCLUDED.updated_at`,
      [scope, scopeId, limits.dailyRecipients, limits.maxMessageBytes, limits.maxRecipients, this.clock()],
    );
  }

  /** Every stored limit with the sender addresses or domains it covers, mailbox limits first. */
  async sendingLimitTargets(): Promise<SendingLimitTarget[]> {
    const mailboxes = await this.db.query<LimitColumns & { address: string }>(
      `SELECT m.address, l.daily_recipients, l.max_message_bytes, l.max_recipients
       FROM sending_limits l JOIN mailboxes m ON m.id = l.scope_id
       WHERE l.scope = 'mailbox' ORDER BY m.address`,
      [],
    );
    const organizations = await this.db.query<LimitColumns & { organization_id: string; domain: string }>(
      `SELECT l.scope_id AS organization_id, d.name AS domain, l.daily_recipients, l.max_message_bytes,
         l.max_recipients
       FROM sending_limits l JOIN domains d ON d.organization_id::text = l.scope_id
       WHERE l.scope = 'organization' ORDER BY l.scope_id, d.name`,
      [],
    );
    const grouped = new Map<string, SendingLimitTarget>();
    for (const row of organizations.rows) {
      const found = grouped.get(row.organization_id);
      if (found) found.senders.push(row.domain);
      else
        grouped.set(row.organization_id, {
          scope: 'organization',
          id: row.organization_id,
          senders: [row.domain],
          limits: ControlPlaneStore.limits(row),
        });
    }
    return [
      ...mailboxes.rows.map((row): SendingLimitTarget => ({
        scope: 'mailbox',
        id: row.address,
        senders: [row.address],
        limits: ControlPlaneStore.limits(row),
      })),
      ...grouped.values(),
    ];
  }

  private static limits(row: LimitColumns): SendingLimits {
    return {
      dailyRecipients: row.daily_recipients,
      maxMessageBytes: row.max_message_bytes,
      maxRecipients: row.max_recipients,
    };
  }

  /** Whether any mailbox is under legal hold. */
  async hasLegalHold(): Promise<boolean> {
    const { rows } = await this.db.query(
      'SELECT 1 AS held FROM mailboxes WHERE legal_hold = true LIMIT 1',
      [],
    );
    return rows.length > 0;
  }

  /** Mailboxes in the domains of organizations that have a retention period. */
  async retentionMailboxes(): Promise<RetentionMailboxRow[]> {
    const { rows } = await this.db.query<{
      id: string;
      legal_hold: boolean;
      organization_id: string;
      retention_days: number;
    }>(
      `SELECT m.id, m.legal_hold, o.id AS organization_id, o.retention_days
       FROM mailboxes m
       JOIN domains d ON d.name = m.domain
       JOIN organizations o ON o.id = d.organization_id
       WHERE o.retention_days IS NOT NULL
       ORDER BY m.id`,
      [],
    );
    return rows.map((row) => ({
      id: row.id,
      legalHold: row.legal_hold,
      organizationId: row.organization_id,
      retentionDays: row.retention_days,
    }));
  }

  // Domains

  async insertDomain(domain: DomainRow): Promise<void> {
    await this.db.query(
      'INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES ($1, $2, $3, $4, $5)',
      [domain.name, domain.organizationId, domain.kind, domain.ownershipToken, domain.verifiedAt],
    );
  }

  private async selectDomains(where: string, values: readonly unknown[]): Promise<DomainRow[]> {
    const { rows } = await this.db.query<{
      name: string;
      organization_id: string | null;
      kind: DomainKind;
      ownership_token: string;
      verified_at: Date | null;
    }>(
      `SELECT name, organization_id, kind, ownership_token, verified_at FROM domains ${where} ORDER BY name`,
      values,
    );
    return rows.map((row) => ({
      name: row.name,
      organizationId: row.organization_id,
      kind: row.kind,
      ownershipToken: row.ownership_token,
      verifiedAt: row.verified_at === null ? null : asDate(row.verified_at),
    }));
  }

  async domain(name: string): Promise<DomainRow | null> {
    return (await this.selectDomains('WHERE name = $1', [name]))[0] ?? null;
  }

  async domains(): Promise<DomainRow[]> {
    return this.selectDomains('', []);
  }

  async markDomainVerified(name: string, at: Date): Promise<void> {
    await this.db.query('UPDATE domains SET verified_at = $2 WHERE name = $1', [name, at]);
  }

  async deleteDomain(name: string): Promise<void> {
    await this.db.query('DELETE FROM domains WHERE name = $1', [name]);
  }

  // DKIM

  async insertDkimKey(key: Omit<DkimKeyRow, 'stageChangedAt'>): Promise<void> {
    await this.db.query(
      'INSERT INTO dkim_keys (id, domain, selector, algorithm, stage, public_key_pem) VALUES ($1, $2, $3, $4, $5, $6)',
      [key.id, key.domain, key.selector, key.algorithm, key.stage, key.publicKeyPem],
    );
  }

  async dkimKeys(domain: string): Promise<DkimKeyRow[]> {
    const { rows } = await this.db.query<{
      id: string;
      domain: string;
      selector: string;
      algorithm: DkimAlgorithm;
      stage: DkimStage;
      public_key_pem: string;
      stage_changed_at: Date;
    }>(
      `SELECT id, domain, selector, algorithm, stage, public_key_pem, stage_changed_at
       FROM dkim_keys WHERE domain = $1 ORDER BY created_at, selector`,
      [domain],
    );
    return rows.map((row) => ({
      id: row.id,
      domain: row.domain,
      selector: row.selector,
      algorithm: row.algorithm,
      stage: row.stage,
      publicKeyPem: row.public_key_pem,
      stageChangedAt: asDate(row.stage_changed_at),
    }));
  }

  async setDkimStage(id: string, stage: DkimStage, at: Date): Promise<void> {
    await this.db.query('UPDATE dkim_keys SET stage = $2, stage_changed_at = $3 WHERE id = $1', [
      id,
      stage,
      at,
    ]);
  }

  async deleteDkimKey(id: string): Promise<void> {
    await this.db.query('DELETE FROM dkim_keys WHERE id = $1', [id]);
  }

  // Custom domains owned by people

  async insertDomainOwner(domain: string, ownerSubject: string): Promise<void> {
    await this.db.query('INSERT INTO domain_owners (domain, owner_subject) VALUES ($1, $2)', [
      domain,
      ownerSubject,
    ]);
  }

  async domainsOwnedBy(ownerSubject: string): Promise<string[]> {
    const result = await this.db.query<{ domain: string }>(
      'SELECT domain FROM domain_owners WHERE owner_subject = $1 ORDER BY domain',
      [ownerSubject],
    );
    return result.rows.map((row) => row.domain);
  }

  async deleteDomainOwner(domain: string): Promise<void> {
    await this.db.query('DELETE FROM domain_owners WHERE domain = $1', [domain]);
  }

  // Consent to answer for a booking page (ADR-0076)

  async insertBookingGrant(ownerSubject: string): Promise<void> {
    await this.db.query(
      'INSERT INTO booking_grants (owner_subject, granted_at) VALUES ($1, $2) ON CONFLICT (owner_subject) DO NOTHING',
      [ownerSubject, this.clock()],
    );
  }

  async hasBookingGrant(ownerSubject: string): Promise<boolean> {
    const { rows } = await this.db.query('SELECT 1 FROM booking_grants WHERE owner_subject = $1', [
      ownerSubject,
    ]);
    return rows.length > 0;
  }

  async deleteBookingGrant(ownerSubject: string): Promise<void> {
    await this.db.query('DELETE FROM booking_grants WHERE owner_subject = $1', [ownerSubject]);
  }

  // OpenPGP public keys for Web Key Directory (ADR-0078)

  async upsertWkdKey(key: WkdKeyRow): Promise<void> {
    await this.db.query(
      `INSERT INTO wkd_keys (address, domain, hash, owner_subject, public_key, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (address) DO UPDATE SET public_key = EXCLUDED.public_key, updated_at = EXCLUDED.updated_at`,
      [key.address, key.domain, key.hash, key.ownerSubject, key.publicKey, this.clock()],
    );
  }

  async deleteWkdKey(address: string, ownerSubject: string): Promise<boolean> {
    const result = await this.db.query(
      'DELETE FROM wkd_keys WHERE address = $1 AND owner_subject = $2 RETURNING address',
      [address, ownerSubject],
    );
    return result.rows.length > 0;
  }

  async deleteWkdKeyOfAddress(address: string): Promise<void> {
    await this.db.query('DELETE FROM wkd_keys WHERE address = $1', [address]);
  }

  async deleteWkdKeysOf(ownerSubject: string): Promise<void> {
    await this.db.query('DELETE FROM wkd_keys WHERE owner_subject = $1', [ownerSubject]);
  }

  async wkdKeysOf(ownerSubject: string): Promise<{ address: string; updatedAt: Date }[]> {
    const { rows } = await this.db.query<{ address: string; updated_at: unknown }>(
      'SELECT address, updated_at FROM wkd_keys WHERE owner_subject = $1 ORDER BY address',
      [ownerSubject],
    );
    return rows.map((row) => ({ address: row.address, updatedAt: asDate(row.updated_at) }));
  }

  /** The key published under `hash` in the directory of a domain, or null. */
  async wkdKey(domain: string, hash: string): Promise<Buffer | null> {
    const { rows } = await this.db.query<{ public_key: Buffer }>(
      'SELECT public_key FROM wkd_keys WHERE domain = $1 AND hash = $2',
      [domain, hash],
    );
    return rows[0]?.public_key ?? null;
  }

  // Groups owned by people (self-service lists)

  async insertListOwner(owner: ListOwnerRow): Promise<void> {
    await this.db.query(
      'INSERT INTO list_owners (list_id, address, domain, owner_subject) VALUES ($1, $2, $3, $4)',
      [owner.listId, owner.address, owner.domain, owner.ownerSubject],
    );
  }

  async listsOwnedBy(ownerSubject: string): Promise<ListOwnerRow[]> {
    const result = await this.db.query<{
      list_id: string;
      address: string;
      domain: string;
      owner_subject: string;
    }>(
      'SELECT list_id, address, domain, owner_subject FROM list_owners WHERE owner_subject = $1 ORDER BY address',
      [ownerSubject],
    );
    return result.rows.map((row) => ({
      listId: row.list_id,
      address: row.address,
      domain: row.domain,
      ownerSubject: row.owner_subject,
    }));
  }

  async deleteListOwner(listId: string): Promise<void> {
    await this.db.query('DELETE FROM list_owners WHERE list_id = $1', [listId]);
  }

  // Mailboxes

  async insertMailbox(mailbox: MailboxRow): Promise<void> {
    await this.db.query(
      `INSERT INTO mailboxes (id, address, domain, kind, owner_subject, legal_hold, probation_until)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        mailbox.id,
        mailbox.address,
        mailbox.domain,
        mailbox.kind,
        mailbox.ownerSubject,
        mailbox.legalHold,
        mailbox.probationUntil,
      ],
    );
  }

  private static mailboxRow(row: {
    id: string;
    address: string;
    domain: string;
    kind: MailboxKind;
    owner_subject: string | null;
    legal_hold: boolean;
    probation_until: Date | null;
  }): MailboxRow {
    return {
      id: row.id,
      address: row.address,
      domain: row.domain,
      kind: row.kind,
      ownerSubject: row.owner_subject,
      legalHold: row.legal_hold,
      probationUntil: row.probation_until === null ? null : asDate(row.probation_until),
    };
  }

  async mailbox(id: string): Promise<MailboxRow | null> {
    const { rows } = await this.db.query<Parameters<typeof ControlPlaneStore.mailboxRow>[0]>(
      'SELECT id, address, domain, kind, owner_subject, legal_hold, probation_until FROM mailboxes WHERE id = $1',
      [id],
    );
    return rows[0] ? ControlPlaneStore.mailboxRow(rows[0]) : null;
  }

  /** Mailboxes in the domains of an organization, ordered by address. */
  async organizationMailboxes(organizationId: string): Promise<MailboxRow[]> {
    const { rows } = await this.db.query<Parameters<typeof ControlPlaneStore.mailboxRow>[0]>(
      `SELECT m.id, m.address, m.domain, m.kind, m.owner_subject, m.legal_hold, m.probation_until
       FROM mailboxes m JOIN domains d ON d.name = m.domain
       WHERE d.organization_id = $1 ORDER BY m.address`,
      [organizationId],
    );
    return rows.map((row) => ControlPlaneStore.mailboxRow(row));
  }

  async mailboxesOf(ownerSubject: string): Promise<MailboxRow[]> {
    const { rows } = await this.db.query<Parameters<typeof ControlPlaneStore.mailboxRow>[0]>(
      `SELECT id, address, domain, kind, owner_subject, legal_hold, probation_until
       FROM mailboxes WHERE owner_subject = $1 ORDER BY address`,
      [ownerSubject],
    );
    return rows.map((row) => ControlPlaneStore.mailboxRow(row));
  }

  /** Identifiers of every personal mailbox, for jobs that go through all of them. */
  async userMailboxIds(): Promise<string[]> {
    const { rows } = await this.db.query<{ id: string }>(
      "SELECT id FROM mailboxes WHERE kind = 'user' ORDER BY id",
      [],
    );
    return rows.map((row) => row.id);
  }

  async countMailboxes(domain: string): Promise<number> {
    const { rows } = await this.db.query<{ count: string | number }>(
      'SELECT count(*) AS count FROM mailboxes WHERE domain = $1',
      [domain],
    );
    return rows.reduce((total, row) => total + Number(row.count), 0);
  }

  async setLegalHold(id: string, legalHold: boolean): Promise<void> {
    await this.db.query('UPDATE mailboxes SET legal_hold = $2 WHERE id = $1', [id, legalHold]);
  }

  /** Mailboxes whose probation ended; the caller removes them from the throttle list. */
  async endedProbations(now: Date): Promise<MailboxRow[]> {
    const { rows } = await this.db.query<Parameters<typeof ControlPlaneStore.mailboxRow>[0]>(
      `SELECT id, address, domain, kind, owner_subject, legal_hold, probation_until
       FROM mailboxes WHERE probation_until IS NOT NULL AND probation_until <= $1`,
      [now],
    );
    return rows.map((row) => ControlPlaneStore.mailboxRow(row));
  }

  async clearProbation(id: string): Promise<void> {
    await this.db.query('UPDATE mailboxes SET probation_until = NULL WHERE id = $1', [id]);
  }

  async deleteMailbox(id: string): Promise<void> {
    await this.db.query('DELETE FROM sending_limits WHERE scope = $1 AND scope_id = $2', ['mailbox', id]);
    await this.db.query('DELETE FROM mailboxes WHERE id = $1', [id]);
  }

  // Shared mailbox grants

  async upsertSharedGrant(grant: SharedGrantRow): Promise<void> {
    await this.db.query(
      `INSERT INTO shared_mailbox_grants (mailbox_id, member_id, rights, granted_at) VALUES ($1, $2, $3, $4)
       ON CONFLICT (mailbox_id, member_id) DO UPDATE SET rights = EXCLUDED.rights, granted_at = EXCLUDED.granted_at`,
      [grant.mailboxId, grant.memberId, grant.rights, this.clock()],
    );
  }

  /** Returns false when there was no such grant. */
  async deleteSharedGrant(mailboxId: string, memberId: string): Promise<boolean> {
    const result = await this.db.query(
      'DELETE FROM shared_mailbox_grants WHERE mailbox_id = $1 AND member_id = $2',
      [mailboxId, memberId],
    );
    return Number(result.rowCount) > 0;
  }

  /** Grants on the shared mailboxes in the domains of an organization, with the member's address. */
  async organizationSharedGrants(organizationId: string): Promise<SharedGrantRow[]> {
    const { rows } = await this.db.query<{
      mailbox_id: string;
      member_id: string;
      rights: SharedRights;
      address: string;
    }>(
      `SELECT g.mailbox_id, g.member_id, g.rights, m.address
       FROM shared_mailbox_grants g
       JOIN mailboxes s ON s.id = g.mailbox_id
       JOIN domains d ON d.name = s.domain
       JOIN mailboxes m ON m.id = g.member_id
       WHERE d.organization_id = $1 ORDER BY m.address`,
      [organizationId],
    );
    return rows.map((row) => ({
      mailboxId: row.mailbox_id,
      memberId: row.member_id,
      rights: row.rights,
      memberAddress: row.address,
    }));
  }

  // Address reservation

  async releaseAddress(address: string, reusableAfter: Date): Promise<void> {
    await this.db.query(
      `INSERT INTO released_addresses (address, reusable_after) VALUES ($1, $2)
       ON CONFLICT (address) DO UPDATE SET reusable_after = EXCLUDED.reusable_after`,
      [address, reusableAfter],
    );
  }

  /** True when the address belongs to a mailbox or is still inside its post-deletion grace period. */
  async isAddressTaken(address: string, now: Date): Promise<boolean> {
    const { rows } = await this.db.query<{ taken: number | string }>(
      `SELECT (SELECT count(*) FROM mailboxes WHERE address = $1)
            + (SELECT count(*) FROM released_addresses WHERE address = $1 AND reusable_after > $2) AS taken`,
      [address, now],
    );
    return rows.some((row) => Number(row.taken) > 0);
  }

  // Message trace

  async insertTrace(events: readonly TraceEvent[]): Promise<void> {
    for (const event of events) {
      await this.db.query(
        `INSERT INTO message_trace (at, event, queue_id, message_id, sender, recipient, remote_host, status, details)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          event.at,
          event.event,
          event.queueId,
          event.messageId,
          event.sender,
          event.recipient,
          event.remoteHost,
          event.status,
          JSON.stringify(event.details),
        ],
      );
    }
  }

  async trace(query: TraceQuery): Promise<TraceEvent[]> {
    const { rows } = await this.db.query<{
      at: Date;
      event: string;
      queue_id: string | null;
      message_id: string | null;
      sender: string | null;
      recipient: string | null;
      remote_host: string | null;
      status: string | null;
      details: Record<string, unknown>;
    }>(
      `SELECT at, event, queue_id, message_id, sender, recipient, remote_host, status, details
       FROM message_trace
       WHERE at >= $1 AND at < $2
         AND ($3::text IS NULL OR message_id = $3)
         AND ($4::text IS NULL OR sender = $4 OR recipient = $4)
       ORDER BY at DESC, id DESC LIMIT $5`,
      [query.from, query.to, query.messageId ?? null, query.address ?? null, query.limit],
    );
    return rows.map((row) => ({
      at: asDate(row.at),
      event: row.event,
      queueId: row.queue_id,
      messageId: row.message_id,
      sender: row.sender,
      recipient: row.recipient,
      remoteHost: row.remote_host,
      status: row.status,
      details: row.details,
    }));
  }

  async purgeTrace(olderThan: Date): Promise<number> {
    const result = await this.db.query('DELETE FROM message_trace WHERE at < $1', [olderThan]);
    const events = await this.db.query('DELETE FROM security_events WHERE at < $1', [olderThan]);
    return Number(result.rowCount) + Number(events.rowCount);
  }

  // Security log (ADR-0093)

  async insertSecurityEvents(events: readonly SecurityEvent[]): Promise<void> {
    for (const event of events) {
      await this.db.query(
        `INSERT INTO security_events (at, event, remote_ip, account, protocol, details)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [event.at, event.event, event.remoteIp, event.account, event.protocol, JSON.stringify(event.details)],
      );
    }
  }

  async securityEvents(query: { from: Date; to: Date; limit: number; remoteIp?: string }): Promise<SecurityEvent[]> {
    const { rows } = await this.db.query<{
      at: Date;
      event: string;
      remote_ip: string | null;
      account: string | null;
      protocol: string | null;
      details: Record<string, unknown>;
    }>(
      `SELECT at, event, remote_ip, account, protocol, details FROM security_events
       WHERE at >= $1 AND at < $2 AND ($3::text IS NULL OR remote_ip = $3)
       ORDER BY at DESC, id DESC LIMIT $4`,
      [query.from, query.to, query.remoteIp ?? null, query.limit],
    );
    return rows.map((row) => ({
      at: asDate(row.at),
      event: row.event,
      remoteIp: row.remote_ip,
      account: row.account,
      protocol: row.protocol,
      details: row.details,
    }));
  }
}
