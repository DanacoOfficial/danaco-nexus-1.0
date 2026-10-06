/** A failure of a service behind the portal; `status` is passed on only for 404/409/422. */
export class UpstreamError extends Error {
  constructor(
    readonly service: 'control-plane' | 'accounts',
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

  /** Creates or renames the control plane's replica of an Accounts organization. */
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

export interface OrganizationPolicy {
  mfaRequired: boolean;
  passwordMinLength: number;
}

export interface Organization extends OrganizationPolicy {
  id: string;
  name: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  organizationId: string | null;
  status: string;
}

/**
 * Nexus Accounts' administration API with a client-credentials token of `nexus-admin-service`
 * (scope `accounts:admin`), renewed a minute before it expires.
 */
export class AccountsClient {
  private cached: { token: string; expiresAt: number } | null = null;

  constructor(
    private readonly options: { baseUrl: string; clientId: string; clientSecret: string },
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  private url(path: string): string {
    return `${this.options.baseUrl.replace(/\/+$/, '')}${path}`;
  }

  private async token(): Promise<string> {
    if (this.cached && this.cached.expiresAt - 60_000 > this.now()) return this.cached.token;
    const response = await this.fetchImpl(this.url('/oidc/token'), {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        authorization: `Basic ${Buffer.from(`${this.options.clientId}:${this.options.clientSecret}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        scope: 'accounts:admin',
        resource: 'urn:nexus:accounts',
      }).toString(),
    });
    if (!response.ok) throw new UpstreamError('accounts', response.status);
    const body = (await response.json()) as { access_token: string; expires_in?: number };
    this.cached = { token: body.access_token, expiresAt: this.now() + (body.expires_in ?? 300) * 1000 };
    return body.access_token;
  }

  async user(id: string): Promise<UserProfile> {
    return call(
      'accounts',
      this.fetchImpl,
      this.url(`/v1/admin/users/${encodeURIComponent(id)}`),
      await this.token(),
    );
  }

  async users(query: string, limit: number): Promise<UserProfile[]> {
    const search = new URLSearchParams({ query, limit: String(limit) });
    const result = await call<{ users: UserProfile[] }>(
      'accounts',
      this.fetchImpl,
      this.url(`/v1/admin/users?${search.toString()}`),
      await this.token(),
    );
    return result.users;
  }

  /** Every user, page by page (Accounts returns at most 200 per request). */
  async everyUser(): Promise<UserProfile[]> {
    const users: UserProfile[] = [];
    for (;;) {
      const search = new URLSearchParams({ query: '', limit: '200', offset: String(users.length) });
      const page = await call<{ users: UserProfile[]; total: number }>(
        'accounts',
        this.fetchImpl,
        this.url(`/v1/admin/users?${search.toString()}`),
        await this.token(),
      );
      users.push(...page.users);
      if (page.users.length === 0 || users.length >= page.total) return users;
    }
  }

  live(timeoutMs: number = PROBE_TIMEOUT_MS): Promise<ServiceState> {
    return probe(this.fetchImpl, this.url('/health/live'), timeoutMs);
  }

  async organizations(): Promise<Organization[]> {
    return call('accounts', this.fetchImpl, this.url('/v1/admin/organizations'), await this.token());
  }

  /** Sign-in policy of an organization: second factor required and minimum password length. */
  async updatePolicy(id: string, policy: Partial<OrganizationPolicy>): Promise<Organization> {
    return call(
      'accounts',
      this.fetchImpl,
      this.url(`/v1/admin/organizations/${encodeURIComponent(id)}`),
      await this.token(),
      { method: 'PATCH', body: policy },
    );
  }

  async disable(id: string): Promise<void> {
    await call(
      'accounts',
      this.fetchImpl,
      this.url(`/v1/admin/users/${encodeURIComponent(id)}/disable`),
      await this.token(),
      {
        method: 'POST',
      },
    );
  }
}
