// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/pager.ts
// Responsibility:   Implements pager.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type {
  Email,
  EmailFilterCondition,
  Filter,
  GetResponse,
  Mailbox,
  PageRequest,
  QueryResponse,
} from '@nexus-mail/jmap-client';
import { parseSearch, PINNED_KEYWORD } from '@nexus-mail/domain';

/** What a message list shows: one folder, optionally narrowed by the search box and the unread switch. */
export interface ListQuery {
  mailboxId: string | null;
  search: string;
  unreadOnly: boolean;
  /** Show a folder as conversations (one row per thread); a search always lists the messages themselves. Default: on. */
  conversations?: boolean;
}

export const PAGE_SIZE = 50;

/** Pinned messages listed above the rest of a folder; a folder with more of them shows the surplus among the others. */
export const PINNED_LIMIT = 50;

/** The only operation of the mail API a pager needs; tests and the offline store pass their own. */
export interface PageSource {
  page: (request: PageRequest) => Promise<{ query: QueryResponse; emails: GetResponse<Email> }>;
}

/** Builds the JMAP filter of a list; null when nothing narrows it. */
export function listFilter(
  query: ListQuery,
  mailboxes: readonly Pick<Mailbox, 'id' | 'name' | 'role'>[],
  now: Date = new Date(),
  labelKeyword?: (name: string) => string | undefined,
): Filter<EmailFilterCondition> | null {
  const conditions: Filter<EmailFilterCondition>[] = [];
  if (query.mailboxId) conditions.push({ inMailbox: query.mailboxId });
  if (query.unreadOnly) conditions.push({ notKeyword: '$seen' });
  const searched = parseSearch(query.search, {
    now,
    mailboxId: (name) => {
      const wanted = name.toLowerCase();
      return mailboxes.find((mailbox) => mailbox.role === wanted || mailbox.name.toLowerCase() === wanted)
        ?.id;
    },
    ...(labelKeyword ? { labelKeyword } : {}),
  });
  if (searched) conditions.push(searched);
  const [first, ...rest] = conditions;
  if (!first) return null;
  return rest.length === 0 ? first : { operator: 'AND', conditions };
}

/** The filters of a folder list: the pinned messages, which stay on top, and everything else. */
export interface ListFilters {
  /** The messages below the pinned block; null when nothing narrows the list. */
  filter: Filter<EmailFilterCondition> | null;
  /** Pinned messages of the folder; null for searches, which have no pinned block. */
  pinned: Filter<EmailFilterCondition> | null;
}

/** As `listFilter`, but a plain folder list also gets the block of pinned messages that stays on top. */
export function listFilters(
  query: ListQuery,
  mailboxes: readonly Pick<Mailbox, 'id' | 'name' | 'role'>[],
  now: Date = new Date(),
  labelKeyword?: (name: string) => string | undefined,
): ListFilters {
  const filter = listFilter(query, mailboxes, now, labelKeyword);
  if (query.mailboxId === null || query.search.trim() !== '') return { filter, pinned: null };
  const unread: Filter<EmailFilterCondition>[] = query.unreadOnly ? [{ notKeyword: '$seen' }] : [];
  return {
    filter: {
      operator: 'AND',
      conditions: [...(filter ? [filter] : []), { notKeyword: PINNED_KEYWORD }],
    },
    pinned: {
      operator: 'AND',
      conditions: [{ inMailbox: query.mailboxId }, { hasKeyword: PINNED_KEYWORD }, ...unread],
    },
  };
}

/**
 * Loads a message list page by page. Threads are collapsed to their newest message, as in the webmail;
 * a message that moved while the person scrolled is not shown twice. When the list has a pinned block it is
 * loaded with the first page and stays above everything else.
 */
export class MessagePager {
  private emails: Email[] = [];
  private position = 0;
  private known = new Set<string>();
  private pinnedLoaded = false;
  total: number | null = null;
  exhausted = false;

  constructor(
    private readonly source: PageSource,
    private readonly filter: Filter<EmailFilterCondition> | null,
    private readonly pageSize = PAGE_SIZE,
    private readonly pinnedFilter: Filter<EmailFilterCondition> | null = null,
    private readonly collapseThreads = true,
  ) {}

  get items(): readonly Email[] {
    return this.emails;
  }

  private collect(ids: readonly string[], list: readonly Email[]): Email[] {
    const byId = new Map(list.map((email) => [email.id, email]));
    const fresh: Email[] = [];
    for (const id of ids) {
      const email = byId.get(id);
      if (!email || this.known.has(id)) continue;
      this.known.add(id);
      fresh.push(email);
    }
    return fresh;
  }

  /** Loads the next page; returns the messages that were new. */
  async loadMore(): Promise<Email[]> {
    if (this.exhausted) return [];
    let pinned: Email[] = [];
    if (this.pinnedFilter && !this.pinnedLoaded) {
      const block = await this.source.page({ filter: this.pinnedFilter, position: 0, limit: PINNED_LIMIT });
      this.pinnedLoaded = true;
      pinned = this.collect(block.query.ids, block.emails.list);
    }
    const { query, emails } = await this.source.page({
      ...(this.filter ? { filter: this.filter } : {}),
      position: this.position,
      limit: this.pageSize,
      collapseThreads: this.collapseThreads,
    });
    this.total = query.total ?? this.total;
    this.position += query.ids.length;
    this.exhausted = query.ids.length < this.pageSize || (this.total !== null && this.position >= this.total);
    const fresh = [...pinned, ...this.collect(query.ids, emails.list)];
    this.emails = pinned.length > 0 ? [...pinned, ...this.emails, ...fresh.slice(pinned.length)] : [...this.emails, ...fresh];
    return fresh;
  }

  /** Changes a loaded message in place (after a flag or move), without reloading the list. */
  patch(id: string, change: (email: Email) => Email): void {
    this.emails = this.emails.map((email) => (email.id === id ? change(email) : email));
  }

  remove(ids: readonly string[]): void {
    const gone = new Set(ids);
    this.emails = this.emails.filter((email) => !gone.has(email.id));
    for (const id of ids) this.known.delete(id);
    if (this.total !== null) this.total = Math.max(0, this.total - ids.length);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
