/** A failure of a service behind the portal; `status` is passed on only for 404/409/422. */
export class UpstreamError extends Error {
  constructor(
    readonly service: 'control-plane' | 'home',
    readonly status: number,
  ) {
    super(`${service} answered HTTP ${status}`);
    this.name = 'UpstreamError';
  }
}

async function call<T>(
  service: UpstreamError['service'],
  fetchImpl: typeof fetch,
  url: string,
  token: string,
  init: { method?: string; body?: unknown; actor?: string } = {},
): Promise<T> {
  const response = await fetchImpl(url, {
    method: init.method ?? 'GET',
    headers: {
      authorization: `Bearer ${token}`,
      // The person on whose behalf the portal acts, recorded in the audit log of the control plane.
      ...(init.actor !== undefined ? { 'x-nexus-actor': init.actor } : {}),
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!response.ok) throw new UpstreamError(service, response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export type ServiceState = 'up' | 'down';

/** Timeout of a liveness probe; a slower service counts as down. */
export const PROBE_TIMEOUT_MS = 2000;

/** `up` when the service's `/health/live` answers 2xx in time; the cause of a failure is not kept. */
async function probe(fetchImpl: typeof fetch, url: string, timeoutMs: number): Promise<ServiceState> {
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    return response.ok ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

export interface SecurityEvent {
  at: string;
  event: string;
  remoteIp: string | null;
  account: string | null;
  protocol: string | null;
  details: Record<string, unknown>;
}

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

export interface Domain {
  name: string;
  kind: string;
  organizationId: string | null;
  verified: boolean;
}

/** The control plane (13002) with a service token from its `SERVICE_TOKENS` (ADR-0025). */
export class ControlPlaneClient {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private url(path: string): string {
    return `${this.baseUrl.replace(/\/+$/, '')}${path}`;
  }

  domains(): Promise<Domain[]> {
    return call('control-plane', this.fetchImpl, this.url('/v1/domains'), this.token);
  }

  live(timeoutMs: number = PROBE_TIMEOUT_MS): Promise<ServiceState> {
    return probe(this.fetchImpl, this.url('/health/live'), timeoutMs);
  }

  domain(name: string): Promise<Domain> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/domains/${encodeURIComponent(name)}`),
      this.token,
    );
  }

  /** Organizations of Nexus Mail, kept by the control plane. */
  organizations(): Promise<Organization[]> {
    return call('control-plane', this.fetchImpl, this.url('/v1/organizations'), this.token);
  }

  /** Nexus Home accounts owning user mailboxes in the organization's domains. */
  members(organizationId: string): Promise<Member[]> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/organizations/${encodeURIComponent(organizationId)}/members`),
      this.token,
    );
  }

  /** Creates or renames an organization. */
  async upsertOrganization(id: string, name: string): Promise<void> {
    await call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/organizations/${encodeURIComponent(id)}`),
      this.token,
      {
        method: 'PUT',
        body: { name },
      },
    );
  }

  /** Mail retention of an organization in days; `null` keeps mail without a time limit. */
  retention(organizationId: string): Promise<{ retentionDays: number | null }> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/organizations/${encodeURIComponent(organizationId)}/retention`),
      this.token,
    );
  }

  setRetention(
    organizationId: string,
    retentionDays: number | null,
  ): Promise<{ retentionDays: number | null }> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/organizations/${encodeURIComponent(organizationId)}/retention`),
      this.token,
      { method: 'PUT', body: { retentionDays } },
    );
  }

  organizationLimits(organizationId: string): Promise<SendingLimits> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/organizations/${encodeURIComponent(organizationId)}/limits`),
      this.token,
    );
  }

  setOrganizationLimits(
    organizationId: string,
    limits: SendingLimits,
    actor: string,
  ): Promise<SendingLimits> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/organizations/${encodeURIComponent(organizationId)}/limits`),
      this.token,
      { method: 'PUT', body: limits, actor },
    );
  }

  mailboxLimits(id: string): Promise<SendingLimits> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}/limits`),
      this.token,
    );
  }

  setMailboxLimits(id: string, limits: SendingLimits, actor: string): Promise<SendingLimits> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}/limits`),
      this.token,
      { method: 'PUT', body: limits, actor },
    );
  }

  /** Headers of quarantined messages in the organization's mailboxes (never their content). */
  quarantine(organizationId: string, limit: number): Promise<QuarantineListing> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/organizations/${encodeURIComponent(organizationId)}/quarantine?limit=${limit}`),
      this.token,
    );
  }

  private quarantinedUrl(organizationId: string, mailboxId: string, emailId: string): string {
    return this.url(
      `/v1/organizations/${encodeURIComponent(organizationId)}/quarantine/${encodeURIComponent(mailboxId)}/${encodeURIComponent(emailId)}`,
    );
  }

  async releaseQuarantined(organizationId: string, mailboxId: string, emailId: string): Promise<void> {
    await call(
      'control-plane',
      this.fetchImpl,
      `${this.quarantinedUrl(organizationId, mailboxId, emailId)}/release`,
      this.token,
      { method: 'POST' },
    );
  }

  async deleteQuarantined(organizationId: string, mailboxId: string, emailId: string): Promise<void> {
    await call(
      'control-plane',
      this.fetchImpl,
      this.quarantinedUrl(organizationId, mailboxId, emailId),
      this.token,
      { method: 'DELETE' },
    );
  }

  private sharedUrl(organizationId: string, suffix = ''): string {
    return this.url(`/v1/organizations/${encodeURIComponent(organizationId)}/shared-mailboxes${suffix}`);
  }

  /** Shared mailboxes of the organization with the users who may use them (ADR-0030). */
  sharedMailboxes(organizationId: string): Promise<SharedMailbox[]> {
    return call('control-plane', this.fetchImpl, this.sharedUrl(organizationId), this.token);
  }

  createSharedMailbox(
    organizationId: string,
    input: { localPart: string; domain: string; displayName?: string },
  ): Promise<SharedMailbox> {
    return call('control-plane', this.fetchImpl, this.sharedUrl(organizationId), this.token, {
      method: 'POST',
      body: input,
    });
  }

  async deleteSharedMailbox(organizationId: string, mailboxId: string): Promise<void> {
    await call(
      'control-plane',
      this.fetchImpl,
      this.sharedUrl(organizationId, `/${encodeURIComponent(mailboxId)}`),
      this.token,
      { method: 'DELETE' },
    );
  }

  grantSharedMailbox(
    organizationId: string,
    mailboxId: string,
    address: string,
    rights: SharedRights,
  ): Promise<SharedMailbox> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.sharedUrl(organizationId, `/${encodeURIComponent(mailboxId)}/members`),
      this.token,
      { method: 'PUT', body: { address, rights } },
    );
  }

  async revokeSharedMailbox(organizationId: string, mailboxId: string, memberId: string): Promise<void> {
    await call(
      'control-plane',
      this.fetchImpl,
      this.sharedUrl(
        organizationId,
        `/${encodeURIComponent(mailboxId)}/members/${encodeURIComponent(memberId)}`,
      ),
      this.token,
      { method: 'DELETE' },
    );
  }

  createDomain(name: string, organizationId: string | null): Promise<Domain> {
    return call('control-plane', this.fetchImpl, this.url('/v1/domains'), this.token, {
      method: 'POST',
      body: { name, organizationId },
    });
  }

  private domainUrl(name: string, suffix = ''): string {
    return this.url(`/v1/domains/${encodeURIComponent(name)}${suffix}`);
  }

  /** DNS wizard of a domain: the records to publish, grouped by purpose, and a zone file fragment. */
  domainDns(name: string): Promise<DomainDns> {
    return call('control-plane', this.fetchImpl, this.domainUrl(name, '/dns'), this.token);
  }

  /** Checks the published records; the first success marks the domain verified. */
  verifyDomain(name: string): Promise<DomainVerification> {
    return call('control-plane', this.fetchImpl, this.domainUrl(name, '/verify'), this.token, {
      method: 'POST',
    });
  }

  async deleteDomain(name: string): Promise<void> {
    await call('control-plane', this.fetchImpl, this.domainUrl(name), this.token, { method: 'DELETE' });
  }

  rotateDkim(name: string): Promise<Domain> {
    return call('control-plane', this.fetchImpl, this.domainUrl(name, '/dkim/rotate'), this.token, {
      method: 'POST',
    });
  }

  private reportUrl(kind: 'dmarc' | 'tls', domain: string, range: ReportRange): string {
    const parameters = new URLSearchParams({
      domain,
      ...(range.from ? { from: range.from } : {}),
      ...(range.to ? { to: range.to } : {}),
    });
    return this.url(`/v1/reports/${kind}?${parameters.toString()}`);
  }

  dmarcReport(domain: string, range: ReportRange): Promise<DmarcSummary> {
    return call('control-plane', this.fetchImpl, this.reportUrl('dmarc', domain, range), this.token);
  }

  tlsReport(domain: string, range: ReportRange): Promise<TlsSummary> {
    return call('control-plane', this.fetchImpl, this.reportUrl('tls', domain, range), this.token);
  }

  createMailbox(
    input: { localPart: string; domain: string; ownerSubject: string; displayName?: string },
    actor: string,
  ): Promise<Mailbox> {
    return call('control-plane', this.fetchImpl, this.url('/v1/mailboxes'), this.token, {
      method: 'POST',
      body: input,
      actor,
    });
  }

  async deleteMailbox(id: string, actor: string): Promise<void> {
    await call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}`),
      this.token,
      { method: 'DELETE', actor },
    );
  }

  /** Health of the mail installation: database, mail server, queue, certificates and report collection. */
  monitoring(): Promise<Monitoring> {
    return call('control-plane', this.fetchImpl, this.url('/v1/monitoring'), this.token);
  }

  /** Operations the services and jobs of the control plane performed, newest first. */
  serviceAudit(limit: number, before?: number): Promise<ServiceAuditEntry[]> {
    const parameters = new URLSearchParams({
      limit: String(limit),
      ...(before ? { before: String(before) } : {}),
    });
    return call('control-plane', this.fetchImpl, this.url(`/v1/audit?${parameters.toString()}`), this.token);
  }

  /** Sign-in failures and bans reported by the mail server (security log, ADR-0093). */
  securityEvents(
    range: { from: string; to: string; limit: number },
    actor: string,
  ): Promise<SecurityEvent[]> {
    const parameters = new URLSearchParams({ from: range.from, to: range.to, limit: String(range.limit) });
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/security-events?${parameters.toString()}`),
      this.token,
      { actor },
    );
  }

  queue(limit: number): Promise<QueueEntry[]> {
    return call('control-plane', this.fetchImpl, this.url(`/v1/queue?limit=${limit}`), this.token);
  }

  async cancelQueued(id: string, actor: string): Promise<void> {
    await call('control-plane', this.fetchImpl, this.url(`/v1/queue/${encodeURIComponent(id)}`), this.token, {
      method: 'DELETE',
      actor,
    });
  }

  lists(domain: string): Promise<MailingList[]> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/domains/${encodeURIComponent(domain)}/lists`),
      this.token,
    );
  }

  createList(domain: string, localPart: string, recipients: string[]): Promise<MailingList> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/domains/${encodeURIComponent(domain)}/lists`),
      this.token,
      { method: 'POST', body: { localPart, recipients } },
    );
  }

  setListRecipients(domain: string, id: string, recipients: string[]): Promise<MailingList> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/domains/${encodeURIComponent(domain)}/lists/${encodeURIComponent(id)}/recipients`),
      this.token,
      { method: 'PUT', body: { recipients } },
    );
  }

  async deleteList(domain: string, id: string): Promise<void> {
    await call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/domains/${encodeURIComponent(domain)}/lists/${encodeURIComponent(id)}`),
      this.token,
      { method: 'DELETE' },
    );
  }

  mailboxesOf(owner: string): Promise<Mailbox[]> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes?owner=${encodeURIComponent(owner)}`),
      this.token,
    );
  }

  mailbox(id: string): Promise<Mailbox> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}`),
      this.token,
    );
  }

  setQuota(id: string, quotaBytes: number): Promise<Mailbox> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}/quota`),
      this.token,
      { method: 'PUT', body: { quotaBytes } },
    );
  }

  setAliases(id: string, aliases: string[]): Promise<Mailbox> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}/aliases`),
      this.token,
      { method: 'PUT', body: { aliases } },
    );
  }

  setLegalHold(id: string, enabled: boolean): Promise<Mailbox> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}/legal-hold`),
      this.token,
      { method: 'PUT', body: { enabled } },
    );
  }

  setSuspended(id: string, enabled: boolean): Promise<Mailbox> {
    return call(
      'control-plane',
      this.fetchImpl,
      this.url(`/v1/mailboxes/${encodeURIComponent(id)}/suspended`),
      this.token,
      { method: 'PUT', body: { enabled } },
    );
  }

  /** Message trace events (webhook of Stalwart) for an address or a Message-ID in a time range. */
  trace(query: TraceQuery): Promise<TraceEvent[]> {
    const parameters = new URLSearchParams({
      from: query.from,
      to: query.to,
      limit: String(query.limit),
      ...(query.address ? { address: query.address } : {}),
      ...(query.messageId ? { messageId: query.messageId } : {}),
    });
    return call('control-plane', this.fetchImpl, this.url(`/v1/trace?${parameters.toString()}`), this.token);
  }
}

/** Sending limits of an organization or a mailbox; `null` keeps the platform default of that limit. */
export interface SendingLimits {
  dailyRecipients: number | null;
  maxMessageBytes: number | null;
  maxRecipients: number | null;
}

export interface DomainDns {
  records: { record: { type: string; name: string; ttl: number }; purpose: string; required: boolean }[];
  zoneFile: string;
}

export interface DomainVerification {
  domain: string;
  ready: boolean;
  checks: {
    name: string;
    type: string;
    purpose: string;
    required: boolean;
    status: string;
    detail: string;
  }[];
}

/** Time range of a report query; both ends are ISO instants, missing ones default in the control plane. */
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

export interface Monitoring {
  checkedAt: string;
  database: 'ok' | 'down';
  mailServer: { ok: boolean; latencyMs: number | null };
  queue: { total: number; deferred: number; oldestAgeSeconds: number | null } | null;
  certificates: { target: string; notAfter: string | null; daysLeft: number | null; error: boolean }[];
  reports: { lastCollectedAt: string | null; failedMailboxes: number | null };
}

export interface ServiceAuditEntry {
  id: number;
  at: string;
  actor: string;
  action: string;
  target: string;
}

export interface QueueEntry {
  id: string;
  returnPath: string;
  size: number;
  createdAt: string;
  nextRetry: string | null;
  recipients: string[];
}

export interface MailingList {
  id: string;
  address: string;
  recipients: string[];
  description: string | null;
}

export interface Mailbox {
  id: string;
  address: string;
  domain: string;
  ownerSubject: string | null;
  usedBytes: number;
  quotaBytes: number;
  suspended: boolean;
  legalHold: boolean;
  /** The mail server withholds the permissions to delete messages and folders. */
  deletionBlocked: boolean;
  aliases: string[];
}

/** Access to a shared mailbox: reading it, or reading it and sending on its behalf. */
export type SharedRights = 'read' | 'read-send';

export interface SharedMailbox {
  id: string;
  address: string;
  domain: string;
  legalHold: boolean;
  members: { mailboxId: string; address: string; rights: SharedRights }[];
}

export interface TraceQuery {
  address?: string;
  messageId?: string;
  from: string;
  to: string;
  limit: number;
}

/** One event of a message's way through the server; no content, only envelope and outcome. */
export interface TraceEvent {
  at: string;
  event: string;
  queueId: string | null;
  messageId: string | null;
  sender: string | null;
  recipient: string | null;
  remoteHost: string | null;
  status: string | null;
}

export interface Organization {
  id: string;
  name: string;
}

export interface Member {
  subject: string;
  mailboxes: { id: string; address: string }[];
}

/** A Nexus Home account as the portal shows it; `deleted` when Home no longer knows it. */
export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string | null;
  status: 'active' | 'disabled' | 'deleted';
}

interface HomeAccess {
  sub: string;
  dostep: boolean;
  powod: 'konto_nieznane' | 'konto_nieaktywne' | null;
  email: string | null;
  name: string | null;
}

/**
 * Nexus Home (contract `umowy/konta`): who an account is, asked with the application key of Nexus Mail
 * (`/api/dostep/konta/{sub}`), and whether Home answers at all.
 */
export class HomeClient {
  constructor(
    private readonly options: { issuer: string; appKey: string },
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private url(path: string): string {
    return `${this.options.issuer.replace(/\/+$/, '')}${path}`;
  }

  async user(id: string): Promise<UserProfile> {
    const access = await call<HomeAccess>(
      'home',
      this.fetchImpl,
      this.url(`/api/dostep/konta/${encodeURIComponent(id)}`),
      this.options.appKey,
    );
    const status =
      access.powod === 'konto_nieznane'
        ? 'deleted'
        : access.powod === 'konto_nieaktywne'
          ? 'disabled'
          : 'active';
    return { id: access.sub, email: access.email, displayName: access.name, status };
  }

  /**
   * The account of an e-mail address (`/api/dostep/wyszukaj?email=`, the same application key; address compared
   * without regard to case). An address Home does not know is a 404 `UpstreamError`.
   */
  async findByEmail(email: string): Promise<{ id: string; status: 'active' | 'disabled' }> {
    const found = await call<{ sub: string; konto_aktywne: boolean }>(
      'home',
      this.fetchImpl,
      this.url(`/api/dostep/wyszukaj?email=${encodeURIComponent(email)}`),
      this.options.appKey,
    );
    return { id: found.sub, status: found.konto_aktywne ? 'active' : 'disabled' };
  }

  live(timeoutMs: number = PROBE_TIMEOUT_MS): Promise<ServiceState> {
    return probe(this.fetchImpl, this.url('/.well-known/openid-configuration'), timeoutMs);
  }
}
