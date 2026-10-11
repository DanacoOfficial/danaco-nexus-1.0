import { withBasePath } from '../base-path';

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
  status: string | null;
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
}

/** What the portal interface needs from the admin API. */
export interface AdminApi {
  me: () => Promise<RoleAssignment[]>;
  organizations: () => Promise<Organization[]>;
  createOrganization: (name: string) => Promise<Organization>;
  domains: (organization: string) => Promise<Domain[]>;
  addDomain: (organization: string, name: string) => Promise<Domain>;
  users: (organization: string, query: string) => Promise<UserProfile[]>;
  admins: (organization: string) => Promise<RoleAssignment[]>;
  grant: (organization: string, subject: string, role: Role) => Promise<void>;
  revoke: (organization: string, subject: string) => Promise<void>;
  audit: (organization: string) => Promise<AuditRecord[]>;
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
  mailboxes: (organization: string, userId: string) => Promise<Mailbox[]>;
  setQuota: (mailboxId: string, quotaBytes: number) => Promise<Mailbox>;
  setSuspended: (mailboxId: string, enabled: boolean) => Promise<Mailbox>;
  setAliases: (mailboxId: string, aliases: string[]) => Promise<Mailbox>;
  setLegalHold: (mailboxId: string, enabled: boolean) => Promise<Mailbox>;
  retention: (organization: string) => Promise<Retention>;
  setRetention: (organization: string, retentionDays: number | null) => Promise<Retention>;
  assistantPolicy: (organization: string) => Promise<AssistantPolicy>;
  setAssistantPolicy: (organization: string, localOnly: boolean) => Promise<AssistantPolicy>;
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

/** With `localOnly` the members' assistant uses only the model running on the installation. */
export interface AssistantPolicy {
  localOnly: boolean;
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

  users(organization: string, query: string): Promise<UserProfile[]> {
    return this.call(`organizations/${organization}/users?query=${encodeURIComponent(query)}`);
  }

  admins(organization: string): Promise<RoleAssignment[]> {
    return this.call(`organizations/${organization}/admins`);
  }

  grant(organization: string, subject: string, role: Role): Promise<void> {
    return this.call(`organizations/${organization}/admins/${encodeURIComponent(subject)}`, 'PUT', { role });
  }

  revoke(organization: string, subject: string): Promise<void> {
    return this.call(`organizations/${organization}/admins/${encodeURIComponent(subject)}`, 'DELETE');
  }

  audit(organization: string): Promise<AuditRecord[]> {
    return this.call(`organizations/${organization}/audit?limit=100`);
  }

  retention(organization: string): Promise<Retention> {
    return this.call(`organizations/${organization}/retention`);
  }

  setRetention(organization: string, retentionDays: number | null): Promise<Retention> {
    return this.call(`organizations/${organization}/retention`, 'PUT', { retentionDays });
  }

  assistantPolicy(organization: string): Promise<AssistantPolicy> {
    return this.call(`organizations/${organization}/assistant-policy`);
  }

  setAssistantPolicy(organization: string, localOnly: boolean): Promise<AssistantPolicy> {
    return this.call(`organizations/${organization}/assistant-policy`, 'PUT', { localOnly });
  }

  overview(organization: string): Promise<Overview> {
    return this.call(`organizations/${organization}/overview`);
  }

  quarantine(organization: string): Promise<QuarantineListing> {
    return this.call(`organizations/${organization}/quarantine?limit=100`);
  }

  private quarantinedPath(organization: string, mailboxId: string, emailId: string): string {
    return `organizations/${organization}/quarantine/${encodeURIComponent(mailboxId)}/${encodeURIComponent(emailId)}`;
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
    return this.call(
      `organizations/${organization}/shared-mailboxes/${encodeURIComponent(mailboxId)}/members`,
      'PUT',
      { address, rights },
    );
  }

  revokeSharedMailbox(organization: string, mailboxId: string, memberId: string): Promise<void> {
    return this.call(
      `organizations/${organization}/shared-mailboxes/${encodeURIComponent(mailboxId)}/members/${encodeURIComponent(memberId)}`,
      'DELETE',
    );
  }

  deleteSharedMailbox(organization: string, mailboxId: string): Promise<void> {
    return this.call(
      `organizations/${organization}/shared-mailboxes/${encodeURIComponent(mailboxId)}`,
      'DELETE',
    );
  }

  private listsPath(organization: string, domain: string): string {
    return `organizations/${organization}/domains/${encodeURIComponent(domain)}/lists`;
  }

  groups(organization: string, domain: string): Promise<Group[]> {
    return this.call(this.listsPath(organization, domain));
  }

  createGroup(organization: string, domain: string, localPart: string, recipients: string[]): Promise<Group> {
    return this.call(this.listsPath(organization, domain), 'POST', { localPart, recipients });
  }

  setGroupMembers(organization: string, domain: string, id: string, recipients: string[]): Promise<Group> {
    return this.call(`${this.listsPath(organization, domain)}/${encodeURIComponent(id)}/recipients`, 'PUT', {
      recipients,
    });
  }

  deleteGroup(organization: string, domain: string, id: string): Promise<void> {
    return this.call(`${this.listsPath(organization, domain)}/${encodeURIComponent(id)}`, 'DELETE');
  }

  mailboxes(organization: string, userId: string): Promise<Mailbox[]> {
    return this.call(`organizations/${organization}/users/${userId}/mailboxes`);
  }

  setQuota(mailboxId: string, quotaBytes: number): Promise<Mailbox> {
    return this.call(`mailboxes/${encodeURIComponent(mailboxId)}/quota`, 'PUT', { quotaBytes });
  }

  setLegalHold(mailboxId: string, enabled: boolean): Promise<Mailbox> {
    return this.call(`mailboxes/${encodeURIComponent(mailboxId)}/legal-hold`, 'PUT', { enabled });
  }

  setAliases(mailboxId: string, aliases: string[]): Promise<Mailbox> {
    return this.call(`mailboxes/${encodeURIComponent(mailboxId)}/aliases`, 'PUT', { aliases });
  }

  setSuspended(mailboxId: string, enabled: boolean): Promise<Mailbox> {
    return this.call(`mailboxes/${encodeURIComponent(mailboxId)}/suspended`, 'PUT', { enabled });
  }

  trace(organization: string, search: string): Promise<TraceEvent[]> {
    const value = search.trim();
    // A Message-ID is written in angle brackets; an address has an `@` and none.
    const parameter = /^[^<>\s]+@[^<>\s]+$/.test(value) ? 'address' : 'messageId';
    return this.call(`organizations/${organization}/trace?${parameter}=${encodeURIComponent(value)}`);
  }
}
