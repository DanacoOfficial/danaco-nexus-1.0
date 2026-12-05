// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/unified-inbox.ts
// Responsibility:   Implements unified-inbox.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { formatAddress } from '@nexus-mail/domain';
import type { Email, MailApi, Mailbox } from '@nexus-mail/jmap-client';
import type { ExternalAccount, ExternalAccountsApi, ExternalAction } from './external-accounts.js';

/** One message of the combined inbox, whichever protocol its account speaks. */
export interface UnifiedEntry {
  /** Unique across accounts. */
  key: string;
  source: 'jmap' | 'external';
  accountId: string;
  account: string;
  id: string;
  folderId: string;
  subject: string;
  from: string;
  receivedAt: string;
  snippet: string;
  unread: boolean;
  flagged: boolean;
  hasAttachments: boolean;
}

export interface UnifiedAccount {
  id: string;
  name: string;
  source: 'jmap' | 'external';
  /** An external account whose provider asks for a new sign-in cannot be read. */
  needsSignIn: boolean;
}

export interface UnifiedFilter {
  /** Accounts to read; null reads all of them. */
  accountIds: readonly string[] | null;
  unreadOnly: boolean;
  search: string;
}

/** Where each source stopped: a position in a JMAP inbox, a cursor of the mail service, or null when done. */
export interface UnifiedCursor {
  jmap: Record<string, number | null>;
  external: string | null | undefined;
}

export interface UnifiedPage {
  entries: UnifiedEntry[];
  failed: { accountId: string; name: string; reason: 'auth' | 'unreachable' | 'other' }[];
  cursor: UnifiedCursor;
  hasMore: boolean;
}

export type UnifiedAction = 'mark-read' | 'mark-unread' | 'flag' | 'unflag' | 'archive' | 'trash';

export const UNIFIED_START: UnifiedCursor = { jmap: {}, external: undefined };

type JmapSource = Pick<MailApi, 'accountId' | 'mailboxes' | 'page' | 'updateEmails'>;

export interface UnifiedSources {
  jmap: { api: JmapSource; name: string }[];
  external: Pick<ExternalAccountsApi, 'unified' | 'unifiedAct'> | null;
  externalAccounts: readonly ExternalAccount[];
}

const KEYWORD_PATCH: Record<'mark-read' | 'mark-unread' | 'flag' | 'unflag', Record<string, unknown>> = {
  'mark-read': { 'keywords/$seen': true },
  'mark-unread': { 'keywords/$seen': null },
  flag: { 'keywords/$flagged': true },
  unflag: { 'keywords/$flagged': null },
};

function fromJmap(email: Email, accountId: string, account: string, inbox: string): UnifiedEntry {
  return {
    key: `${accountId}:${email.id}`,
    source: 'jmap',
    accountId,
    account,
    id: email.id,
    folderId: inbox,
    subject: email.subject ?? '',
    from: (email.from ?? []).map(formatAddress).join(', '),
    receivedAt: email.receivedAt,
    snippet: email.preview,
    unread: !email.keywords['$seen'],
    flagged: Boolean(email.keywords['$flagged']),
    hasAttachments: email.hasAttachment,
  };
}

/**
 * The inboxes of all accounts as one list (ADR-0070): JMAP accounts are read from the browser, accounts at
 * other providers through the mail service in one request. Every source pages from its own position, and a
 * source that fails is reported without hiding the others.
 */
export class UnifiedInbox {
  private readonly inboxes = new Map<string, Promise<Mailbox[]>>();

  constructor(
    private readonly sources: UnifiedSources,
    private readonly pageSize = 25,
  ) {}

  accounts(): UnifiedAccount[] {
    return [
      ...this.sources.jmap.map(({ api, name }) => ({
        id: api.accountId,
        name,
        source: 'jmap' as const,
        needsSignIn: false,
      })),
      ...this.sources.externalAccounts.map((account) => ({
        id: account.id,
        name: account.displayName,
        source: 'external' as const,
        needsSignIn: account.status === 'reauth_required',
      })),
    ];
  }

  private mailboxes(source: { api: JmapSource }): Promise<Mailbox[]> {
    const id = source.api.accountId;
    let cached = this.inboxes.get(id);
    if (!cached) {
      cached = source.api.mailboxes().then((response) => response.list);
      this.inboxes.set(id, cached);
      cached.catch(() => {
        this.inboxes.delete(id);
      });
    }
    return cached;
  }

  async load(filter: UnifiedFilter, from: UnifiedCursor = UNIFIED_START): Promise<UnifiedPage> {
    const wanted = (id: string) => filter.accountIds === null || filter.accountIds.includes(id);
    const failed: UnifiedPage['failed'] = [];
    const cursor: UnifiedCursor = { jmap: { ...from.jmap }, external: from.external };
    const entries: UnifiedEntry[] = [];

    await Promise.all(
      this.sources.jmap
        .filter(({ api }) => wanted(api.accountId) && from.jmap[api.accountId] !== null)
        .map(async (source) => {
          const id = source.api.accountId;
          try {
            const inbox = (await this.mailboxes(source)).find((mailbox) => mailbox.role === 'inbox');
            if (!inbox) {
              cursor.jmap[id] = null;
              return;
            }
            const position = from.jmap[id] ?? 0;
            const page = await source.api.page({
              filter: {
                operator: 'AND',
                conditions: [
                  { inMailbox: inbox.id },
                  ...(filter.unreadOnly ? [{ notKeyword: '$seen' }] : []),
                  ...(filter.search ? [{ text: filter.search }] : []),
                ],
              },
              position,
              limit: this.pageSize,
            });
            entries.push(...page.emails.list.map((email) => fromJmap(email, id, source.name, inbox.id)));
            const next = position + page.query.ids.length;
            cursor.jmap[id] = page.query.ids.length === 0 || next >= (page.query.total ?? next) ? null : next;
          } catch {
            failed.push({ accountId: id, name: source.name, reason: 'unreachable' });
          }
        }),
    );

    const external = this.sources.externalAccounts.filter((account) => wanted(account.id));
    if (this.sources.external && external.length > 0 && from.external !== null) {
      const names = new Map(external.map((account) => [account.id, account.displayName]));
      try {
        const page = await this.sources.external.unified({
          accounts: external.map((account) => account.id),
          limit: this.pageSize,
          unreadOnly: filter.unreadOnly,
          ...(from.external ? { cursor: from.external } : {}),
          ...(filter.search ? { search: filter.search } : {}),
        });
        for (const item of page.items) {
          entries.push({
            key: `${item.accountId}:${item.id}`,
            source: 'external',
            accountId: item.accountId,
            account: names.get(item.accountId) ?? '',
            id: item.id,
            folderId: item.folderId,
            subject: item.subject,
            from: item.from ? (item.from.name ?? item.from.email) : '',
            receivedAt: item.receivedAt,
            snippet: item.snippet,
            unread: item.unread,
            flagged: item.flagged,
            hasAttachments: item.hasAttachments,
          });
        }
        for (const problem of page.failed) {
          failed.push({
            accountId: problem.accountId,
            name: names.get(problem.accountId) ?? '',
            reason: problem.reason,
          });
        }
        cursor.external = page.next;
      } catch {
        for (const account of external) {
          failed.push({ accountId: account.id, name: account.displayName, reason: 'unreachable' });
        }
      }
    }

    entries.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    const hasMore =
      Object.entries(cursor.jmap).some(([id, position]) => position !== null && wanted(id)) ||
      (external.length > 0 && cursor.external !== null);
    return { entries, failed, cursor, hasMore };
  }

  /** Applies an action to messages of any account; JMAP messages by one update per account, the rest in one call. */
  async act(entries: readonly UnifiedEntry[], action: UnifiedAction): Promise<void> {
    const jmap = new Map<string, UnifiedEntry[]>();
    for (const entry of entries.filter((item) => item.source === 'jmap')) {
      jmap.set(entry.accountId, [...(jmap.get(entry.accountId) ?? []), entry]);
    }
    for (const [accountId, group] of jmap) {
      const source = this.sources.jmap.find(({ api }) => api.accountId === accountId);
      if (!source) continue;
      const patch =
        action === 'archive' || action === 'trash'
          ? await this.moveTarget(source, action)
          : KEYWORD_PATCH[action];
      const response = await source.api.updateEmails(
        Object.fromEntries(group.map((entry) => [entry.id, patch])),
      );
      const refused = Object.keys(response.notUpdated ?? {});
      if (refused.length > 0) throw new Error('The server refused the change');
    }
    const external = entries.filter((item) => item.source === 'external');
    if (external.length > 0) {
      if (!this.sources.external) throw new Error('Accounts at other providers are not available');
      await this.sources.external.unifiedAct(
        external.map(({ accountId, folderId, id }) => ({ accountId, folderId, id })),
        { type: action } satisfies ExternalAction,
      );
    }
  }

  private async moveTarget(
    source: { api: JmapSource },
    action: 'archive' | 'trash',
  ): Promise<Record<string, unknown>> {
    const boxes = await this.mailboxes(source);
    const target = boxes.find((mailbox) => mailbox.role === action);
    if (!target) throw new Error(`The account has no ${action} folder`);
    return { mailboxIds: { [target.id]: true } };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
