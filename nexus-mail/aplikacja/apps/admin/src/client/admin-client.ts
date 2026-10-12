import { withBasePath } from '../base-path';
import type { ZoneRecord } from '@nexus-mail/design-system/web';

export type Role = 'owner' | 'admin' | 'helpdesk' | 'auditor';

export interface RoleAssignment {
  subject: string;
  organizationId: string | null;
  role: Role;
}

export interface Domain {
  name: string;
  organizationId: string | null;
  verified: boolean;
}

export interface Organization {
  id: string;
  name: string;
}

/** A Nexus Home account owning mailboxes in the organization's domains. */
export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string | null;
  status: 'active' | 'disabled' | 'deleted';
  mailboxes: { id: string; address: string }[];
}

/** A Nexus Home account found by its e-mail address; the id is what a new mailbox is created for. */
export interface AccountLookup {
  id: string;
  status: 'active' | 'disabled';
}

export interface AuditRecord {
  id: string;
  at: string;
  actor: string;
  role: Role | null;
  operation: string;
  target: string | null;
  outcome: 'allowed' | 'denied' | 'failed';
  reason?: string;
}

/** An operation of a service or a periodic job in the control plane, as the platform audit lists it. */
export interface ServiceAuditEntry {
  id: number;
  at: string;
  actor: string;
  action: string;
  target: string;
}

export interface Group {
  id: string;
  address: string;
  recipients: string[];
}

export interface Mailbox {
  id: string;
  address: string;
  usedBytes: number;
  quotaBytes: number;
  suspended: boolean;
  legalHold: boolean;
  aliases: string[];
}

export interface TraceEvent {
  at: string;
  event: string;
  queueId: string | null;
  messageId: string | null;
  sender: string | null;
  recipient: string | null;
  remoteHost?: string | null;
  status: string | null;
}

/** Sending limits; `null` keeps the platform default of that limit. */
export interface SendingLimits {
  dailyRecipients: number | null;
  maxMessageBytes: number | null;
  maxRecipients: number | null;
}

export interface DomainDns {
  records: ZoneRecord[];
  zoneFile: string;
}

export interface DomainCheck {
  name: string;
  type: string;
  purpose: string;
  required: boolean;
  status: string;
  detail: string;
}

export interface DomainVerification {
  domain: string;
  ready: boolean;
  checks: DomainCheck[];
}

export interface ReportRange {
  from?: string;
  to?: string;
}

export interface DmarcSummary {
  domain: string;
  from: string;
  to: string;
  reports: number;
  messages: number;
  dmarcPass: number;
  dmarcFail: number;
  quarantined: number;
  rejected: number;
  bySource: { sourceIp: string; messages: number; dmarcPass: number; dmarcFail: number }[];
  byDay: { date: string; messages: number; dmarcPass: number }[];
}

export interface TlsSummary {
  domain: string;
  from: string;
  to: string;
  reports: number;
  successfulSessions: number;
  failedSessions: number;
  failures: { resultType: string; sessions: number }[];
}

export interface PlatformMonitoring {
  checkedAt: string;
  database: 'ok' | 'down';
  mailServer: { ok: boolean; latencyMs: number | null };
  queue: { total: number; deferred: number; oldestAgeSeconds: number | null } | null;
  certificates: { target: string; notAfter: string | null; daysLeft: number | null; error: boolean }[];
  reports: { lastCollectedAt: string | null; failedMailboxes: number | null };
}

export interface QueueEntry {
  id: string;
  returnPath: string;
  size: number;
  createdAt: string;
  nextRetry: string | null;
  recipients: string[];
}

/** A refused or failed portal call; `forbidden` is the admin API's decision for the caller's role. */
export class AdminError extends Error {
  constructor(readonly status: number) {
    super(`admin API answered HTTP ${status}`);
    this.name = 'AdminError';
  }

  get forbidden(): boolean {
    return this.status === 403;
  }

  /** The target is in a state that refuses the operation (a domain with mailboxes, a legal hold). */
  get conflict(): boolean {
    return this.status === 409;
  }
}

/** What the portal interface needs from the admin API. */
export interface AdminApi {
  me: () => Promise<RoleAssignment[]>;
  organizations: () => Promise<Organization[]>;
  createOrganization: (name: string) => Promise<Organization>;
  domains: (organization: string) => Promise<Domain[]>;
  addDomain: (organization: string, name: string) => Promise<Domain>;
  domainDns: (organization: string, domain: string) => Promise<DomainDns>;
  verifyDomain: (organization: string, domain: string) => Promise<DomainVerification>;
  removeDomain: (organization: string, domain: string) => Promise<void>;
  rotateDkim: (organization: string, domain: string) => Promise<Domain>;
  dmarcReport: (organization: string, domain: string, range?: ReportRange) => Promise<DmarcSummary>;
  tlsReport: (organization: string, domain: string, range?: ReportRange) => Promise<TlsSummary>;
  users: (
    organization: string,
    query: string,
    page?: { limit: number; offset: number },
  ) => Promise<UserProfile[]>;
  admins: (organization: string) => Promise<RoleAssignment[]>;
  grant: (organization: string, subject: string, role: Role) => Promise<void>;
  revoke: (organization: string, subject: string) => Promise<void>;
  audit: (organization: string, limit?: number) => Promise<AuditRecord[]>;
  /** Message trace of the last day for an address (with `@`) or a Message-ID. */
  trace: (organization: string, search: string) => Promise<TraceEvent[]>;
  groups: (organization: string, domain: string) => Promise<Group[]>;
  createGroup: (
    organization: string,
    domain: string,
    localPart: string,
    recipients: string[],
  ) => Promise<Group>;
  setGroupMembers: (organization: string, domain: string, id: string, recipients: string[]) => Promise<Group>;
  deleteGroup: (organization: string, domain: string, id: string) => Promise<void>;
  /** Finds a Nexus Home account by e-mail address; refused with 404 when there is none, 400 for a malformed address. */
  lookupAccount: (organization: string, email: string) => Promise<AccountLookup>;
  mailboxes: (organization: string, userId: string) => Promise<Mailbox[]>;
  createMailbox: (
    organization: string,
    userId: string,
    input: { localPart: string; domain: string; displayName?: string },
  ) => Promise<Mailbox>;
  deleteMailbox: (mailboxId: string) => Promise<void>;
  setQuota: (mailboxId: string, quotaBytes: number) => Promise<Mailbox>;
  setSuspended: (mailboxId: string, enabled: boolean) => Promise<Mailbox>;
  setAliases: (mailboxId: string, aliases: string[]) => Promise<Mailbox>;
  setLegalHold: (mailboxId: string, enabled: boolean) => Promise<Mailbox>;
  limits: (organization: string) => Promise<SendingLimits>;
  setLimits: (organization: string, limits: SendingLimits) => Promise<SendingLimits>;
  mailboxLimits: (mailboxId: string) => Promise<SendingLimits>;
  setMailboxLimits: (mailboxId: string, limits: SendingLimits) => Promise<SendingLimits>;
  retention: (organization: string) => Promise<Retention>;
  setRetention: (organization: string, retentionDays: number | null) => Promise<Retention>;
  overview: (organization: string) => Promise<Overview>;
  quarantine: (organization: string) => Promise<QuarantineListing>;
  releaseQuarantined: (organization: string, mailboxId: string, emailId: string) => Promise<void>;
  deleteQuarantined: (organization: string, mailboxId: string, emailId: string) => Promise<void>;
  sharedMailboxes: (organization: string) => Promise<SharedMailbox[]>;
  createSharedMailbox: (
    organization: string,
    input: { localPart: string; domain: string },
  ) => Promise<SharedMailbox>;
  grantSharedMailbox: (
    organization: string,
    mailboxId: string,
    address: string,
    rights: SharedRights,
  ) => Promise<SharedMailbox>;
  revokeSharedMailbox: (organization: string, mailboxId: string, memberId: string) => Promise<void>;
  deleteSharedMailbox: (organization: string, mailboxId: string) => Promise<void>;
  platformMonitoring: () => Promise<PlatformMonitoring>;
  platformAudit: (limit?: number) => Promise<ServiceAuditEntry[]>;
  queue: (limit?: number) => Promise<QueueEntry[]>;
  cancelQueued: (id: string) => Promise<void>;
  platformAdmins: () => Promise<RoleAssignment[]>;
  grantPlatform: (subject: string, role: Role) => Promise<void>;
  revokePlatform: (subject: string) => Promise<void>;
}

/** Access to a shared mailbox: reading it, or reading it and sending on its behalf (ADR-0030). */
export type SharedRights = 'read' | 'read-send';

export interface SharedMailbox {
  id: string;
  address: string;
  domain: string;
  legalHold: boolean;
  members: { mailboxId: string; address: string; rights: SharedRights }[];
}

/** A quarantined (Junk) message: headers only, never the content (ADR-0029). */
export interface QuarantinedMessage {
  id: string;
  mailboxId: string;
  mailbox: string;
  from: string;
  subject: string;
  receivedAt: string;
  spamScore: number | null;
}

export interface QuarantineListing {
  messages: QuarantinedMessage[];
  /** Mailboxes the mail server failed on. */
  failed: number;
}

export type ServiceState = 'up' | 'down';

/** Summary of an organization; a section is `null` when its service does not answer. */
export interface Overview {
  domains: { total: number; verified: number } | null;
  users: { total: number; disabled: number } | null;
  retention: Retention | null;
  deniedLast24h: number;
  services: { controlPlane: ServiceState; home: ServiceState };
}

/** Mail retention of an organization in days; `null` keeps mail without a time limit. */
export interface Retention {
  retentionDays: number | null;
}

const enc = encodeURIComponent;

function rangeQuery(range: ReportRange | undefined): string {
  const parameters = new URLSearchParams({
    ...(range?.from ? { from: range.from } : {}),
    ...(range?.to ? { to: range.to } : {}),
  });
  const text = parameters.toString();
  return text ? `?${text}` : '';
}

/** Calls of the portal BFF (`/api/admin/...`); state-changing calls carry the CSRF marker. */
export class AdminClient implements AdminApi {
  constructor(private readonly fetchImpl: typeof fetch = (input, init) => fetch(input, init)) {}

  private async call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await this.fetchImpl(withBasePath(`/api/admin/${path}`), {
      method,
      headers: {
        'x-requested-with': 'nexus',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new AdminError(response.status);
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  async me(): Promise<RoleAssignment[]> {
    return (await this.call<{ roles: RoleAssignment[] }>('me')).roles;
  }

  organizations(): Promise<Organization[]> {
    return this.call('organizations');
  }

  createOrganization(name: string): Promise<Organization> {
    return this.call('organizations', 'POST', { name });
  }

  domains(organization: string): Promise<Domain[]> {
    return this.call(`organizations/${organization}/domains`);
  }

  addDomain(organization: string, name: string): Promise<Domain> {
    return this.call(`organizations/${organization}/domains`, 'POST', { name });
  }

  private domainPath(organization: string, domain: string, suffix = ''): string {
    return `organizations/${organization}/domains/${enc(domain)}${suffix}`;
  }

  domainDns(organization: string, domain: string): Promise<DomainDns> {
    return this.call(this.domainPath(organization, domain, '/dns'));
  }

  verifyDomain(organization: string, domain: string): Promise<DomainVerification> {
    return this.call(this.domainPath(organization, domain, '/verify'), 'POST');
  }

  removeDomain(organization: string, domain: string): Promise<void> {
    return this.call(this.domainPath(organization, domain), 'DELETE');
  }

  rotateDkim(organization: string, domain: string): Promise<Domain> {
    return this.call(this.domainPath(organization, domain, '/dkim/rotate'), 'POST');
  }

  dmarcReport(organization: string, domain: string, range?: ReportRange): Promise<DmarcSummary> {
    return this.call(this.domainPath(organization, domain, `/reports/dmarc${rangeQuery(range)}`));
  }

  tlsReport(organization: string, domain: string, range?: ReportRange): Promise<TlsSummary> {
    return this.call(this.domainPath(organization, domain, `/reports/tls${rangeQuery(range)}`));
  }

  users(
    organization: string,
    query: string,
    page: { limit: number; offset: number } = { limit: 50, offset: 0 },
  ): Promise<UserProfile[]> {
    const parameters = new URLSearchParams({
      query,
      limit: String(page.limit),
      offset: String(page.offset),
    });
    return this.call(`organizations/${organization}/users?${parameters.toString()}`);
  }

  admins(organization: string): Promise<RoleAssignment[]> {
    return this.call(`organizations/${organization}/admins`);
  }

  grant(organization: string, subject: string, role: Role): Promise<void> {
    return this.call(`organizations/${organization}/admins/${enc(subject)}`, 'PUT', { role });
  }

  revoke(organization: string, subject: string): Promise<void> {
    return this.call(`organizations/${organization}/admins/${enc(subject)}`, 'DELETE');
  }

  audit(organization: string, limit = 100): Promise<AuditRecord[]> {
    return this.call(`organizations/${organization}/audit?limit=${String(limit)}`);
  }

  retention(organization: string): Promise<Retention> {
    return this.call(`organizations/${organization}/retention`);
  }

  setRetention(organization: string, retentionDays: number | null): Promise<Retention> {
    return this.call(`organizations/${organization}/retention`, 'PUT', { retentionDays });
  }

  limits(organization: string): Promise<SendingLimits> {
    return this.call(`organizations/${organization}/limits`);
  }

  setLimits(organization: string, limits: SendingLimits): Promise<SendingLimits> {
    return this.call(`organizations/${organization}/limits`, 'PUT', limits);
  }

  mailboxLimits(mailboxId: string): Promise<SendingLimits> {
    return this.call(`mailboxes/${enc(mailboxId)}/limits`);
  }

  setMailboxLimits(mailboxId: string, limits: SendingLimits): Promise<SendingLimits> {
    return this.call(`mailboxes/${enc(mailboxId)}/limits`, 'PUT', limits);
  }

  overview(organization: string): Promise<Overview> {
    return this.call(`organizations/${organization}/overview`);
  }

  quarantine(organization: string): Promise<QuarantineListing> {
    return this.call(`organizations/${organization}/quarantine?limit=100`);
  }

  private quarantinedPath(organization: string, mailboxId: string, emailId: string): string {
    return `organizations/${organization}/quarantine/${enc(mailboxId)}/${enc(emailId)}`;
  }

  releaseQuarantined(organization: string, mailboxId: string, emailId: string): Promise<void> {
    return this.call(`${this.quarantinedPath(organization, mailboxId, emailId)}/release`, 'POST');
  }

  deleteQuarantined(organization: string, mailboxId: string, emailId: string): Promise<void> {
    return this.call(this.quarantinedPath(organization, mailboxId, emailId), 'DELETE');
  }

  sharedMailboxes(organization: string): Promise<SharedMailbox[]> {
    return this.call(`organizations/${organization}/shared-mailboxes`);
  }

  createSharedMailbox(
    organization: string,
    input: { localPart: string; domain: string },
  ): Promise<SharedMailbox> {
    return this.call(`organizations/${organization}/shared-mailboxes`, 'POST', input);
  }

  grantSharedMailbox(
    organization: string,
    mailboxId: string,
    address: string,
    rights: SharedRights,
  ): Promise<SharedMailbox> {
    return this.call(`organizations/${organization}/shared-mailboxes/${enc(mailboxId)}/members`, 'PUT', {
      address,
      rights,
    });
  }

  revokeSharedMailbox(organization: string, mailboxId: string, memberId: string): Promise<void> {
    return this.call(
      `organizations/${organization}/shared-mailboxes/${enc(mailboxId)}/members/${enc(memberId)}`,
      'DELETE',
    );
  }

  deleteSharedMailbox(organization: string, mailboxId: string): Promise<void> {
    return this.call(`organizations/${organization}/shared-mailboxes/${enc(mailboxId)}`, 'DELETE');
  }

  private listsPath(organization: string, domain: string): string {
    return `organizations/${organization}/domains/${enc(domain)}/lists`;
  }

  groups(organization: string, domain: string): Promise<Group[]> {
    return this.call(this.listsPath(organization, domain));
  }

  createGroup(organization: string, domain: string, localPart: string, recipients: string[]): Promise<Group> {
    return this.call(this.listsPath(organization, domain), 'POST', { localPart, recipients });
  }

  setGroupMembers(organization: string, domain: string, id: string, recipients: string[]): Promise<Group> {
    return this.call(`${this.listsPath(organization, domain)}/${enc(id)}/recipients`, 'PUT', { recipients });
  }

  deleteGroup(organization: string, domain: string, id: string): Promise<void> {
    return this.call(`${this.listsPath(organization, domain)}/${enc(id)}`, 'DELETE');
  }

  lookupAccount(organization: string, email: string): Promise<AccountLookup> {
    return this.call(`organizations/${organization}/accounts/lookup?email=${enc(email)}`);
  }

  mailboxes(organization: string, userId: string): Promise<Mailbox[]> {
    return this.call(`organizations/${organization}/users/${userId}/mailboxes`);
  }

  createMailbox(
    organization: string,
    userId: string,
    input: { localPart: string; domain: string; displayName?: string },
  ): Promise<Mailbox> {
    return this.call(`organizations/${organization}/users/${userId}/mailboxes`, 'POST', input);
  }

  deleteMailbox(mailboxId: string): Promise<void> {
    return this.call(`mailboxes/${enc(mailboxId)}`, 'DELETE');
  }

  setQuota(mailboxId: string, quotaBytes: number): Promise<Mailbox> {
    return this.call(`mailboxes/${enc(mailboxId)}/quota`, 'PUT', { quotaBytes });
  }

  setLegalHold(mailboxId: string, enabled: boolean): Promise<Mailbox> {
    return this.call(`mailboxes/${enc(mailboxId)}/legal-hold`, 'PUT', { enabled });
  }

  setAliases(mailboxId: string, aliases: string[]): Promise<Mailbox> {
    return this.call(`mailboxes/${enc(mailboxId)}/aliases`, 'PUT', { aliases });
  }

  setSuspended(mailboxId: string, enabled: boolean): Promise<Mailbox> {
    return this.call(`mailboxes/${enc(mailboxId)}/suspended`, 'PUT', { enabled });
  }

  trace(organization: string, search: string): Promise<TraceEvent[]> {
    const value = search.trim();
    // A Message-ID is written in angle brackets; an address has an `@` and none.
    const parameter = /^[^<>\s]+@[^<>\s]+$/.test(value) ? 'address' : 'messageId';
    return this.call(`organizations/${organization}/trace?${parameter}=${enc(value)}`);
  }

  platformMonitoring(): Promise<PlatformMonitoring> {
    return this.call('platform/monitoring');
  }

  platformAudit(limit = 100): Promise<ServiceAuditEntry[]> {
    return this.call(`platform/audit?limit=${String(limit)}`);
  }

  queue(limit = 100): Promise<QueueEntry[]> {
    return this.call(`platform/queue?limit=${String(limit)}`);
  }

  cancelQueued(id: string): Promise<void> {
    return this.call(`platform/queue/${enc(id)}`, 'DELETE');
  }

  platformAdmins(): Promise<RoleAssignment[]> {
    return this.call('platform/admins');
  }

  grantPlatform(subject: string, role: Role): Promise<void> {
    return this.call(`platform/admins/${enc(subject)}`, 'PUT', { role });
  }

  revokePlatform(subject: string): Promise<void> {
    return this.call(`platform/admins/${enc(subject)}`, 'DELETE');
  }
}
