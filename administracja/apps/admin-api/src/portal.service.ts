import { randomUUID } from 'node:crypto';
import { type Actor, authorize, authorizeGrant, type Operation, type Role } from '@nexus-mail/rbac';
import { type AuditRecord, type AuditStore, type RoleAssignment, type RoleStore } from './stores.js';
import type {
  ControlPlaneClient,
  DmarcSummary,
  Domain,
  DomainDns,
  DomainVerification,
  HomeClient,
  Mailbox,
  MailingList,
  Member,
  Monitoring,
  Organization,
  QuarantineListing,
  QueueEntry,
  ReportRange,
  SecurityEvent,
  SendingLimits,
  ServiceAuditEntry,
  ServiceState,
  SharedMailbox,
  SharedRights,
  TlsSummary,
  TraceEvent,
  TraceQuery,
  UserProfile,
} from './upstream.js';
import { UpstreamError } from './upstream.js';

/** A refused portal operation; the controller turns it into an RFC 9457 problem. */
export class PortalDenied extends Error {
  constructor(readonly reason: string) {
    super(`denied: ${reason}`);
    this.name = 'PortalDenied';
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;
const NO_LIMITS: SendingLimits = { dailyRecipients: null, maxMessageBytes: null, maxRecipients: null };
export const DEFAULT_PAGE = 100;
const HOME_CONCURRENCY = 10;

/** The target of the request conflicts with the state of the account or domain it names (HTTP 409). */
export class PortalConflict extends Error {
  constructor(readonly reason: string) {
    super(`conflict: ${reason}`);
    this.name = 'PortalConflict';
  }
}

export interface OrganizationOverview {
  domains: { total: number; verified: number } | null;
  /** Users of the organization; `disabled` counts accounts Nexus Home locked or no longer knows. */
  users: { total: number; disabled: number } | null;
  retention: { retentionDays: number | null } | null;
  /** Refused portal operations about the organization in the last 24 hours. */
  deniedLast24h: number;
  services: { controlPlane: ServiceState; home: ServiceState };
}

/** A user of an organization: the Nexus Home account and its mailboxes in the organization's domains. */
export type OrganizationUser = UserProfile & { mailboxes: { id: string; address: string }[] };

export class PortalNotFound extends Error {
  constructor() {
    super('not found');
    this.name = 'PortalNotFound';
  }
}

/**
 * Operations of the administration portal (ADR-0025, ADR-0031). Every method resolves the target
 * organization from the target itself, decides with the role matrix, records the decision and only then
 * calls the control plane. Accounts are Nexus Home accounts; their sign-in rules and locks live there.
 */
export class PortalService {
  constructor(
    private readonly roles: RoleStore,
    private readonly audit: AuditStore,
    private readonly controlPlane: ControlPlaneClient,
    private readonly home: HomeClient,
    private readonly platformOwners: readonly string[] = [],
  ) {}

  private async guard(
    subject: string,
    operation: Operation,
    organizationId: string | null,
    target: string | null,
  ): Promise<Actor> {
    const actor = await this.roles.actorFor(subject, organizationId);
    if (!actor) {
      await this.audit.record({
        actor: subject,
        role: null,
        operation,
        organizationId,
        target,
        outcome: 'denied',
        reason: 'no-role',
      });
      throw new PortalDenied('no-role');
    }
    const decision = authorize(actor, operation, organizationId);
    if (!decision.allowed) {
      await this.audit.record({
        actor: subject,
        role: actor.role,
        operation,
        organizationId,
        target,
        outcome: 'denied',
        reason: decision.reason,
      });
      throw new PortalDenied(decision.reason);
    }
    await this.audit.record({
      actor: subject,
      role: actor.role,
      operation,
      organizationId,
      target,
      outcome: 'allowed',
    });
    return actor;
  }

  /** The caller's roles; a Nexus Home account listed in PLATFORM_OWNERS becomes platform owner first. */
  async me(subject: string): Promise<RoleAssignment[]> {
    const roles = await this.roles.rolesOf(subject);
    if (roles.length > 0 || !this.platformOwners.includes(subject)) return roles;
    await this.roles.bootstrapPlatformOwner(subject);
    return this.roles.rolesOf(subject);
  }

  /** Organizations the caller may pick: every one for platform roles, otherwise those of their roles. */
  async organizations(subject: string): Promise<Organization[]> {
    const roles = await this.roles.rolesOf(subject);
    if (roles.length === 0) return [];
    const all = await this.controlPlane.organizations();
    if (roles.some((entry) => entry.organizationId === null)) return all;
    return all.filter((organization) => roles.some((entry) => entry.organizationId === organization.id));
  }

  /** A new organization; only platform owners manage organizations. */
  async createOrganization(subject: string, name: string): Promise<Organization> {
    await this.guard(subject, 'admins.manage', null, name);
    const organization = { id: randomUUID(), name };
    await this.controlPlane.upsertOrganization(organization.id, organization.name);
    return organization;
  }

  private async requireOrganization(organizationId: string): Promise<Organization> {
    const organization = (await this.controlPlane.organizations()).find(
      (entry) => entry.id === organizationId,
    );
    if (!organization) throw new PortalNotFound();
    return organization;
  }

  async admins(subject: string, organizationId: string): Promise<RoleAssignment[]> {
    await this.guard(subject, 'users.read', organizationId, null);
    return this.roles.members(organizationId);
  }

  async grant(subject: string, organizationId: string, target: string, role: Role): Promise<void> {
    await this.changeRole(subject, organizationId, target, role, () =>
      this.roles.grant({ subject: target, organizationId, role }, subject),
    );
  }

  /** Removing a role is limited like granting it: nobody removes a role above their own. */
  async revoke(subject: string, organizationId: string, target: string): Promise<void> {
    const current = (await this.roles.members(organizationId)).find((entry) => entry.subject === target);
    if (!current) throw new PortalNotFound();
    await this.changeRole(subject, organizationId, target, current.role, async () => {
      await this.roles.revoke(target, organizationId);
    });
  }

  private async changeRole(
    subject: string,
    organizationId: string | null,
    target: string,
    role: Role,
    apply: () => Promise<void>,
  ): Promise<void> {
    const actor = await this.roles.actorFor(subject, organizationId);
    const decision = actor
      ? authorizeGrant(actor, { subject: target, organizationId }, role)
      : ({ allowed: false, reason: 'no-role' } as const);
    await this.audit.record({
      actor: subject,
      role: actor?.role ?? null,
      operation: 'admins.manage',
      organizationId,
      target,
      outcome: decision.allowed ? 'allowed' : 'denied',
      ...(decision.allowed ? {} : { reason: decision.reason }),
    });
    if (!decision.allowed) throw new PortalDenied(decision.reason);
    await apply();
  }

  async auditLog(subject: string, organizationId: string, limit: number): Promise<AuditRecord[]> {
    await this.guard(subject, 'audit.read', organizationId, null);
    return this.audit.list(organizationId, limit);
  }

  async domains(subject: string, organizationId: string): Promise<Domain[]> {
    await this.guard(subject, 'domains.read', organizationId, null);
    return (await this.controlPlane.domains()).filter((domain) => domain.organizationId === organizationId);
  }

  async addDomain(subject: string, organizationId: string, name: string): Promise<Domain> {
    await this.guard(subject, 'domains.write', organizationId, name);
    await this.requireOrganization(organizationId);
    return this.controlPlane.createDomain(name, organizationId);
  }

  /** Users of the organization matching `query` in their name, e-mail or mailbox addresses. */
  async users(
    subject: string,
    organizationId: string,
    query: string,
    page: { limit: number; offset: number } = { limit: DEFAULT_PAGE, offset: 0 },
  ): Promise<OrganizationUser[]> {
    await this.guard(subject, 'users.read', organizationId, null);
    const needle = query.trim().toLowerCase();
    const members = await this.controlPlane.members(organizationId);
    // Without a search the page is cut first, so Home is asked only about the people shown.
    if (needle === '') return this.profiles(members.slice(page.offset, page.offset + page.limit));
    const users = await this.profiles(members);
    return users
      .filter((user) =>
        [user.email, user.displayName, ...user.mailboxes.map((mailbox) => mailbox.address)].some((value) =>
          value?.toLowerCase().includes(needle),
        ),
      )
      .slice(page.offset, page.offset + page.limit);
  }

  private async organizationUsers(organizationId: string): Promise<OrganizationUser[]> {
    return this.profiles(await this.controlPlane.members(organizationId));
  }

  /** Home profiles of the members, asked a few at a time so a large organization does not flood Home. */
  private async profiles(members: Member[]): Promise<OrganizationUser[]> {
    const users: OrganizationUser[] = [];
    for (let start = 0; start < members.length; start += HOME_CONCURRENCY) {
      users.push(
        ...(await Promise.all(
          members.slice(start, start + HOME_CONCURRENCY).map(async (member) => ({
            ...(await this.home.user(member.subject)),
            mailboxes: member.mailboxes,
          })),
        )),
      );
    }
    return users;
  }

  /**
   * Message trace for the organization: the control plane searches every domain, so only events whose
   * sender or recipient is in one of the organization's domains are returned.
   */
  async trace(subject: string, organizationId: string, query: TraceQuery): Promise<TraceEvent[]> {
    await this.guard(subject, 'trace.read', organizationId, query.address ?? query.messageId ?? null);
    const owned = new Set(
      (await this.controlPlane.domains())
        .filter((domain) => domain.organizationId === organizationId)
        .map((domain) => domain.name.toLowerCase()),
    );
    const inOrganization = (address: string | null) =>
      address !== null && owned.has(address.slice(address.lastIndexOf('@') + 1).toLowerCase());
    return (await this.controlPlane.trace(query))
      .filter((event) => inOrganization(event.sender) || inOrganization(event.recipient))
      .map(({ at, event, queueId, messageId, sender, recipient, remoteHost, status }) => ({
        at,
        event,
        queueId,
        messageId,
        sender,
        recipient,
        remoteHost,
        status,
      }));
  }

  /** Groups of one of the organization's domains; the domain's owner decides, not the request path. */
  async lists(subject: string, organizationId: string, domain: string): Promise<MailingList[]> {
    await this.ownedDomain(subject, organizationId, domain, 'domains.read');
    return this.controlPlane.lists(domain);
  }

  async createList(
    subject: string,
    organizationId: string,
    domain: string,
    localPart: string,
    recipients: string[],
  ): Promise<MailingList> {
    await this.ownedDomain(subject, organizationId, domain, 'groups.write', `${localPart}@${domain}`);
    return this.controlPlane.createList(domain, localPart, recipients);
  }

  async setListRecipients(
    subject: string,
    organizationId: string,
    domain: string,
    id: string,
    recipients: string[],
  ): Promise<MailingList> {
    await this.ownedDomain(subject, organizationId, domain, 'groups.write', id);
    return this.controlPlane.setListRecipients(domain, id, recipients);
  }

  async deleteList(subject: string, organizationId: string, domain: string, id: string): Promise<void> {
    await this.ownedDomain(subject, organizationId, domain, 'groups.write', id);
    await this.controlPlane.deleteList(domain, id);
  }

  private async ownedDomain(
    subject: string,
    organizationId: string,
    domain: string,
    operation: Operation,
    target: string = domain,
  ): Promise<void> {
    const found = await this.controlPlane.domain(domain);
    // A domain of another organization is reported as missing, like one that does not exist, but the
    // attempt is audited like every other refusal.
    if (found.organizationId !== organizationId) {
      const actor = await this.roles.actorFor(subject, organizationId);
      await this.audit.record({
        actor: subject,
        role: actor?.role ?? null,
        operation,
        organizationId,
        target,
        outcome: 'denied',
        reason: 'organization',
      });
      throw new PortalNotFound();
    }
    await this.guard(subject, operation, organizationId, target);
  }

  /**
   * Mail retention of the organization (control plane). An organization without a replica in the
   * control plane has never had a domain or a retention period, so it keeps mail without a limit.
   */
  async retention(subject: string, organizationId: string): Promise<{ retentionDays: number | null }> {
    await this.guard(subject, 'policies.read', organizationId, null);
    return this.retentionOf(organizationId);
  }

  async setRetention(
    subject: string,
    organizationId: string,
    retentionDays: number | null,
  ): Promise<{ retentionDays: number | null }> {
    await this.guard(subject, 'policies.write', organizationId, JSON.stringify({ retentionDays }));
    await this.requireOrganization(organizationId);
    return this.controlPlane.setRetention(organizationId, retentionDays);
  }

  /** Sending limits of the organization; an organization unknown to the control plane has none. */
  async limits(subject: string, organizationId: string): Promise<SendingLimits> {
    await this.guard(subject, 'policies.read', organizationId, null);
    try {
      return await this.controlPlane.organizationLimits(organizationId);
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 404) return { ...NO_LIMITS };
      throw error;
    }
  }

  async setLimits(subject: string, organizationId: string, limits: SendingLimits): Promise<SendingLimits> {
    await this.guard(subject, 'quotas.write', organizationId, JSON.stringify(limits));
    await this.requireOrganization(organizationId);
    return this.controlPlane.setOrganizationLimits(organizationId, limits, subject);
  }

  async mailboxLimits(subject: string, mailboxId: string): Promise<SendingLimits> {
    const mailbox = await this.ownedMailbox(subject, mailboxId, 'mailboxes.read');
    return this.controlPlane.mailboxLimits(mailbox.id);
  }

  async setMailboxLimits(subject: string, mailboxId: string, limits: SendingLimits): Promise<SendingLimits> {
    const mailbox = await this.ownedMailbox(subject, mailboxId, 'quotas.write');
    return this.controlPlane.setMailboxLimits(mailbox.id, limits, subject);
  }

  /**
   * Summary of the organization for the portal's first tab. A section whose service does not answer
   * is `null`, so the summary still shows which service is down; the cause is not passed on.
   */
  async overview(subject: string, organizationId: string): Promise<OrganizationOverview> {
    await this.guard(subject, 'monitoring.read', organizationId, null);
    const orNull = <T>(promise: Promise<T>): Promise<T | null> => promise.catch(() => null);
    const [domains, members, retention, deniedLast24h, controlPlane, home] = await Promise.all([
      orNull(this.controlPlane.domains()),
      orNull(this.organizationUsers(organizationId)),
      orNull(this.retentionOf(organizationId)),
      this.audit.countDenied(organizationId, new Date(Date.now() - DAY_MS)),
      this.controlPlane.live(),
      this.home.live(),
    ]);
    const owned = domains?.filter((domain) => domain.organizationId === organizationId);
    return {
      domains: owned
        ? { total: owned.length, verified: owned.filter((domain) => domain.verified).length }
        : null,
      users: members
        ? { total: members.length, disabled: members.filter((user) => user.status !== 'active').length }
        : null,
      retention,
      deniedLast24h,
      services: { controlPlane, home },
    };
  }

  private async retentionOf(organizationId: string): Promise<{ retentionDays: number | null }> {
    try {
      return await this.controlPlane.retention(organizationId);
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 404) return { retentionDays: null };
      throw error;
    }
  }

  /**
   * Quarantined messages of the organization: headers only (ADR-0029). An organization unknown to
   * the control plane has no mailboxes, so its quarantine is empty.
   */
  async quarantine(subject: string, organizationId: string, limit: number): Promise<QuarantineListing> {
    await this.guard(subject, 'quarantine.read', organizationId, null);
    try {
      return await this.controlPlane.quarantine(organizationId, limit);
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 404) return { messages: [], failed: 0 };
      throw error;
    }
  }

  async releaseQuarantined(
    subject: string,
    organizationId: string,
    mailboxId: string,
    emailId: string,
  ): Promise<void> {
    await this.guard(subject, 'quarantine.release', organizationId, `${mailboxId}/${emailId}`);
    await this.controlPlane.releaseQuarantined(organizationId, mailboxId, emailId);
  }

  /** The control plane refuses deletion in a mailbox under legal hold (409). */
  async deleteQuarantined(
    subject: string,
    organizationId: string,
    mailboxId: string,
    emailId: string,
  ): Promise<void> {
    await this.guard(subject, 'quarantine.write', organizationId, `${mailboxId}/${emailId}`);
    await this.controlPlane.deleteQuarantined(organizationId, mailboxId, emailId);
  }

  /**
   * Shared mailboxes of the organization (ADR-0030). An organization unknown to the control plane
   * has no domains, so it has no shared mailboxes either.
   */
  async sharedMailboxes(subject: string, organizationId: string): Promise<SharedMailbox[]> {
    await this.guard(subject, 'mailboxes.read', organizationId, null);
    try {
      return await this.controlPlane.sharedMailboxes(organizationId);
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 404) return [];
      throw error;
    }
  }

  /** The control plane accepts only a verified domain of the same organization. */
  async createSharedMailbox(
    subject: string,
    organizationId: string,
    input: { localPart: string; domain: string; displayName?: string },
  ): Promise<SharedMailbox> {
    await this.guard(subject, 'shared.write', organizationId, `${input.localPart}@${input.domain}`);
    await this.requireOrganization(organizationId);
    return this.controlPlane.createSharedMailbox(organizationId, input);
  }

  /** The member must be a user mailbox in the organization's domains; the control plane checks it. */
  async grantSharedMailbox(
    subject: string,
    organizationId: string,
    mailboxId: string,
    address: string,
    rights: SharedRights,
  ): Promise<SharedMailbox> {
    await this.guard(subject, 'shared.write', organizationId, `${mailboxId}:${address}:${rights}`);
    return this.controlPlane.grantSharedMailbox(organizationId, mailboxId, address, rights);
  }

  async revokeSharedMailbox(
    subject: string,
    organizationId: string,
    mailboxId: string,
    memberId: string,
  ): Promise<void> {
    await this.guard(subject, 'shared.write', organizationId, `${mailboxId}:${memberId}`);
    await this.controlPlane.revokeSharedMailbox(organizationId, mailboxId, memberId);
  }

  async deleteSharedMailbox(subject: string, organizationId: string, mailboxId: string): Promise<void> {
    await this.guard(subject, 'shared.write', organizationId, mailboxId);
    await this.controlPlane.deleteSharedMailbox(organizationId, mailboxId);
  }

  /** Mailboxes of a user in the organization's domains; mailboxes elsewhere are not the organization's. */
  async mailboxes(subject: string, organizationId: string, userId: string): Promise<Mailbox[]> {
    await this.guard(subject, 'mailboxes.read', organizationId, userId);
    const owned = new Set(
      (await this.controlPlane.domains())
        .filter((domain) => domain.organizationId === organizationId)
        .map((domain) => domain.name),
    );
    return (await this.controlPlane.mailboxesOf(userId)).filter((mailbox) => owned.has(mailbox.domain));
  }

  /** Quota of a mailbox; the organization comes from the mailbox's owner. */
  async setQuota(subject: string, mailboxId: string, quotaBytes: number): Promise<Mailbox> {
    const mailbox = await this.ownedMailbox(subject, mailboxId, 'quotas.write');
    return this.controlPlane.setQuota(mailbox.id, quotaBytes);
  }

  /** Replaces the aliases of a mailbox; the control plane checks each address is free and in a usable domain. */
  async setAliases(subject: string, mailboxId: string, aliases: string[]): Promise<Mailbox> {
    const mailbox = await this.ownedMailbox(subject, mailboxId, 'aliases.write');
    return this.controlPlane.setAliases(mailbox.id, aliases);
  }

  /** Legal hold: the mailbox and its mail cannot be deleted (also by the account's own deletion). */
  async setLegalHold(subject: string, mailboxId: string, enabled: boolean): Promise<Mailbox> {
    const mailbox = await this.ownedMailbox(subject, mailboxId, 'legal-hold.write');
    return this.controlPlane.setLegalHold(mailbox.id, enabled);
  }

  /** DNS wizard of one of the organization's domains: what to publish and how it is grouped. */
  async domainDns(subject: string, organizationId: string, domain: string): Promise<DomainDns> {
    await this.ownedDomain(subject, organizationId, domain, 'domains.read');
    return this.controlPlane.domainDns(domain);
  }

  /** Checks the published records; success verifies the domain, so mailboxes can be created in it. */
  async verifyDomain(subject: string, organizationId: string, domain: string): Promise<DomainVerification> {
    await this.ownedDomain(subject, organizationId, domain, 'domains.write');
    return this.controlPlane.verifyDomain(domain);
  }

  /** Removes a domain without mailboxes (the control plane refuses otherwise with 409). */
  async removeDomain(subject: string, organizationId: string, domain: string): Promise<void> {
    await this.ownedDomain(subject, organizationId, domain, 'domains.write');
    await this.controlPlane.deleteDomain(domain);
  }

  /** Starts a DKIM key rotation: a new pair is published as pending while the current one keeps signing. */
  async rotateDkim(subject: string, organizationId: string, domain: string): Promise<Domain> {
    await this.ownedDomain(subject, organizationId, domain, 'domains.write', `${domain}:dkim`);
    return this.controlPlane.rotateDkim(domain);
  }

  async dmarcReport(
    subject: string,
    organizationId: string,
    domain: string,
    range: ReportRange,
  ): Promise<DmarcSummary> {
    await this.ownedDomain(subject, organizationId, domain, 'reports.read');
    return this.controlPlane.dmarcReport(domain, range);
  }

  async tlsReport(
    subject: string,
    organizationId: string,
    domain: string,
    range: ReportRange,
  ): Promise<TlsSummary> {
    await this.ownedDomain(subject, organizationId, domain, 'reports.read');
    return this.controlPlane.tlsReport(domain, range);
  }

  /**
   * A mailbox for a Nexus Home account in one of the organization's domains. The account must exist and be
   * active at Home; the control plane checks that the domain is verified and the address is free.
   */
  async createMailbox(
    subject: string,
    organizationId: string,
    userId: string,
    input: { localPart: string; domain: string; displayName?: string },
  ): Promise<Mailbox> {
    await this.ownedDomain(
      subject,
      organizationId,
      input.domain,
      'mailboxes.write',
      `${input.localPart}@${input.domain}`,
    );
    const owner = await this.home.user(userId);
    if (owner.status !== 'active') throw new PortalConflict('account-not-active');
    return this.controlPlane.createMailbox({ ...input, ownerSubject: userId }, subject);
  }

  /**
   * The Nexus Home account behind an e-mail address, for creating a mailbox without knowing the account's UUID.
   * Needs the right to create mailboxes in the organization; the address is not written to the audit log.
   */
  async findAccount(
    subject: string,
    organizationId: string,
    email: string,
  ): Promise<{ id: string; status: 'active' | 'disabled' }> {
    await this.guard(subject, 'mailboxes.write', organizationId, null);
    return this.home.findByEmail(email.trim().toLowerCase());
  }

  /** Deletes a mailbox; the control plane refuses under legal hold (409) and reserves the address. */
  async deleteMailbox(subject: string, mailboxId: string): Promise<void> {
    const mailbox = await this.ownedMailbox(subject, mailboxId, 'mailboxes.write');
    await this.controlPlane.deleteMailbox(mailbox.id, subject);
  }

  /** Health of the whole installation; platform roles only. */
  async platformMonitoring(subject: string): Promise<Monitoring> {
    await this.guard(subject, 'monitoring.read', null, null);
    return this.controlPlane.monitoring();
  }

  /** What services and jobs did in the control plane, which the portal's own audit does not show. */
  async platformAudit(subject: string, limit: number, before?: number): Promise<ServiceAuditEntry[]> {
    await this.guard(subject, 'audit.read', null, null);
    return this.controlPlane.serviceAudit(limit, before);
  }

  /** Sign-in failures and bans of the mail server; platform roles only, like the audit of the services. */
  async securityEvents(
    subject: string,
    range: { from: string; to: string; limit: number },
  ): Promise<SecurityEvent[]> {
    await this.guard(subject, 'audit.read', null, null);
    return this.controlPlane.securityEvents(range, subject);
  }

  async queue(subject: string, limit: number): Promise<QueueEntry[]> {
    await this.guard(subject, 'queue.read', null, null);
    return this.controlPlane.queue(limit);
  }

  async cancelQueued(subject: string, id: string): Promise<void> {
    await this.guard(subject, 'queue.write', null, id);
    await this.controlPlane.cancelQueued(id, subject);
  }

  async platformAdmins(subject: string): Promise<RoleAssignment[]> {
    await this.guard(subject, 'users.read', null, null);
    return this.roles.members(null);
  }

  /** Platform roles are given and withdrawn like organization roles, limited by the grantor's own role. */
  async grantPlatform(subject: string, target: string, role: Role): Promise<void> {
    await this.changeRole(subject, null, target, role, () =>
      this.roles.grant({ subject: target, organizationId: null, role }, subject),
    );
  }

  async revokePlatform(subject: string, target: string): Promise<void> {
    const current = (await this.roles.members(null)).find((entry) => entry.subject === target);
    if (!current) throw new PortalNotFound();
    await this.changeRole(subject, null, target, current.role, async () => {
      await this.roles.revoke(target, null);
    });
  }

  /** Stops (or allows again) sending from a mailbox, e.g. after an account takeover. */
  async setSuspended(subject: string, mailboxId: string, enabled: boolean): Promise<Mailbox> {
    const mailbox = await this.ownedMailbox(subject, mailboxId, 'users.lock');
    return this.controlPlane.setSuspended(mailbox.id, enabled);
  }

  private async ownedMailbox(subject: string, mailboxId: string, operation: Operation): Promise<Mailbox> {
    const mailbox = await this.controlPlane.mailbox(mailboxId);
    // System and shared mailboxes have no owner; shared ones are managed through the organization's
    // shared-mailbox operations (ADR-0030), not through these per-user mailbox operations.
    if (!mailbox.ownerSubject) throw new PortalNotFound();
    // The organization is the one of the mailbox's domain, whatever the request path says.
    const { organizationId } = await this.controlPlane.domain(mailbox.domain);
    await this.guard(subject, operation, organizationId, mailbox.address);
    return mailbox;
  }
}
