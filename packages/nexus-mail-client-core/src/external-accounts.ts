// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/external-accounts.ts
// Responsibility:   Implements external-accounts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { ExternalApiError, SignedOutError } from './errors.js';

export type ExternalKind = 'imap' | 'gmail' | 'microsoft' | 'ews';

export interface ExternalAccount {
  id: string;
  kind: ExternalKind;
  email: string;
  displayName: string;
  status: 'active' | 'reauth_required';
}

export interface ExternalCapabilities {
  enabled: boolean;
  maxAccounts: number;
  providers: { imap: boolean; ews: boolean; gmail: boolean; microsoft: boolean };
}

export interface ServerEndpoint {
  host: string;
  port: number;
  security: 'tls' | 'starttls';
}

export interface DiscoveredSetup {
  source: 'known' | 'autoconfig' | 'ispdb' | 'srv' | 'mx';
  confidence: 'high' | 'guess';
  kind: 'gmail' | 'microsoft' | 'imap';
  imap: ServerEndpoint | null;
  smtp: ServerEndpoint | null;
  usernameIsAddress: boolean;
}

export interface ExternalAddress {
  name?: string;
  email: string;
}

export interface ExternalSummary {
  id: string;
  folderId: string;
  subject: string;
  from: ExternalAddress | null;
  to: ExternalAddress[];
  receivedAt: string;
  snippet: string;
  unread: boolean;
  flagged: boolean;
  hasAttachments: boolean;
}

export interface ExternalDetail extends ExternalSummary {
  cc: ExternalAddress[];
  messageId: string | null;
  text: string;
  html: string | null;
  attachments: { name: string; contentType: string; size: number }[];
}

export interface ExternalFolder {
  id: string;
  name: string;
  role: 'inbox' | 'sent' | 'drafts' | 'trash' | 'junk' | 'archive' | null;
  unread: number;
  total: number;
}

export type ExternalAction =
  | { type: 'mark-read' | 'mark-unread' | 'flag' | 'unflag' | 'archive' | 'trash' }
  | { type: 'move'; folderId: string };

export interface PasswordAccountInput {
  kind: 'imap' | 'ews';
  email: string;
  displayName?: string;
  username: string;
  password: string;
  imap?: ServerEndpoint;
  smtp?: ServerEndpoint;
  url?: string;
}

export interface UnifiedExternalPage {
  items: (ExternalSummary & { accountId: string })[];
  next: string | null;
  failed: { accountId: string; reason: 'auth' | 'unreachable' | 'other' }[];
}

function query(values: Record<string, string | number | boolean | undefined>): string {
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') parameters.set(key, String(value));
  }
  const text = parameters.toString();
  return text ? `?${text}` : '';
}

/**
 * Accounts at other providers through the routes of the control plane (`/v1/me/external-accounts`), called
 * with the Nexus Home token of the person; the credentials of those accounts stay on the server.
 *
 * The webmail has no token in the page: it passes `null` for `token` and calls the BFF, which holds the session
 * and adds the token (`headers` then carries the marker that the BFF requires).
 */
export class ExternalAccountsApi {
  constructor(
    private readonly baseUrl: string,
    /** Nexus Home access token; null from the callback means the person has to sign in again. */
    private readonly token: (() => Promise<string | null>) | null,
    private readonly fetchImpl: typeof fetch = (input, init) => fetch(input, init),
    private readonly extraHeaders: Readonly<Record<string, string>> = {},
  ) {}

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = this.token ? await this.token() : undefined;
    if (token === null) throw new SignedOutError();
    const response = await this.fetchImpl(`${this.baseUrl.replace(/\/+$/, '')}${path}`, {
      method,
      headers: {
        accept: 'application/json',
        ...this.extraHeaders,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) {
      const problem = (await response.json().catch(() => ({}))) as { type?: unknown };
      const type = typeof problem.type === 'string' ? problem.type.replace(/^.*\/problems\//, '') : 'unknown';
      throw new ExternalApiError(response.status, type);
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  capabilities(): Promise<ExternalCapabilities> {
    return this.call('GET', '/capabilities');
  }

  list(): Promise<ExternalAccount[]> {
    return this.call('GET', '');
  }

  async discover(email: string): Promise<DiscoveredSetup[]> {
    return (await this.call<{ setups: DiscoveredSetup[] }>('GET', `/discovery${query({ email })}`)).setups;
  }

  addWithPassword(input: PasswordAccountInput): Promise<ExternalAccount> {
    return this.call('POST', '', input);
  }

  /** The page of the provider where the person consents; the system browser is sent there. */
  async startOAuth(provider: 'google' | 'microsoft', loginHint?: string): Promise<string> {
    const started = await this.call<{ authorizationUrl: string }>('POST', '/oauth/start', {
      provider,
      ...(loginHint ? { loginHint } : {}),
    });
    return started.authorizationUrl;
  }

  updatePassword(id: string, password: string): Promise<ExternalAccount> {
    return this.call('PUT', `/${id}/password`, { password });
  }

  rename(id: string, displayName: string): Promise<void> {
    return this.call('PUT', `/${id}/name`, { displayName });
  }

  remove(id: string): Promise<void> {
    return this.call('DELETE', `/${id}`);
  }

  folders(id: string): Promise<ExternalFolder[]> {
    return this.call('GET', `/${id}/folders`);
  }

  messages(
    id: string,
    options: { folderId: string; cursor?: string; limit?: number; search?: string; unreadOnly?: boolean },
  ): Promise<{ items: ExternalSummary[]; next: string | null }> {
    return this.call(
      'GET',
      `/${id}/messages${query({ ...options, unreadOnly: options.unreadOnly || undefined })}`,
    );
  }

  message(id: string, folderId: string, messageId: string): Promise<ExternalDetail> {
    return this.call('GET', `/${id}/messages/${encodeURIComponent(messageId)}${query({ folderId })}`);
  }

  act(id: string, folderId: string, ids: string[], action: ExternalAction): Promise<void> {
    return this.call('POST', `/${id}/actions`, { folderId, ids, action });
  }

  send(
    id: string,
    message: {
      to: ExternalAddress[];
      cc?: ExternalAddress[];
      bcc?: ExternalAddress[];
      subject: string;
      text: string;
      html?: string;
      inReplyTo?: string;
      references?: string[];
    },
  ): Promise<void> {
    return this.call('POST', `/${id}/send`, message);
  }

  unified(options: {
    accounts?: readonly string[];
    cursor?: string;
    limit?: number;
    search?: string;
    unreadOnly?: boolean;
  }): Promise<UnifiedExternalPage> {
    return this.call(
      'GET',
      `/unified${query({
        accounts: options.accounts?.join(','),
        cursor: options.cursor,
        limit: options.limit,
        search: options.search,
        unreadOnly: options.unreadOnly || undefined,
      })}`,
    );
  }

  unifiedAct(
    items: { accountId: string; folderId: string; id: string }[],
    action: ExternalAction,
  ): Promise<void> {
    return this.call('POST', '/unified/actions', { items, action });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
