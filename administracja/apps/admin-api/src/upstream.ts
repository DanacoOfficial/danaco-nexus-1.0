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
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetchImpl(url, {
    method: init.method ?? 'GET',
    headers: {
      authorization: `Bearer ${token}`,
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

  live(timeoutMs: number = PROBE_TIMEOUT_MS): Promise<ServiceState> {
    return probe(this.fetchImpl, this.url('/.well-known/openid-configuration'), timeoutMs);
  }
}
