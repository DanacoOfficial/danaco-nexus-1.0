import type {
  Email,
  EmailFilterCondition,
  Filter,
  GetResponse,
  Mailbox,
  PageRequest,
  QueryResponse,
} from '@nexus-mail/jmap-client';
import { parseSearch } from '@nexus-mail/domain';

/** What a message list shows: one folder, optionally narrowed by the search box and the unread switch. */
export interface ListQuery {
  mailboxId: string | null;
  search: string;
  unreadOnly: boolean;
}

export const PAGE_SIZE = 50;

/** The only operation of the mail API a pager needs; tests and the offline store pass their own. */
export interface PageSource {
  page: (request: PageRequest) => Promise<{ query: QueryResponse; emails: GetResponse<Email> }>;
}

/** Builds the JMAP filter of a list; null when nothing narrows it. */
export function listFilter(
  query: ListQuery,
  mailboxes: readonly Pick<Mailbox, 'id' | 'name' | 'role'>[],
  now: Date = new Date(),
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
  });
  if (searched) conditions.push(searched);
  const [first, ...rest] = conditions;
  if (!first) return null;
  return rest.length === 0 ? first : { operator: 'AND', conditions };
}

/**
 * Loads a message list page by page. Threads are collapsed to their newest message, as in the webmail;
 * a message that moved while the person scrolled is not shown twice.
 */
export class MessagePager {
  private emails: Email[] = [];
  private position = 0;
  private known = new Set<string>();
  total: number | null = null;
  exhausted = false;

  constructor(
    private readonly source: PageSource,
    private readonly filter: Filter<EmailFilterCondition> | null,
    private readonly pageSize = PAGE_SIZE,
  ) {}

  get items(): readonly Email[] {
    return this.emails;
  }

  /** Loads the next page; returns the messages that were new. */
  async loadMore(): Promise<Email[]> {
    if (this.exhausted) return [];
    const { query, emails } = await this.source.page({
      ...(this.filter ? { filter: this.filter } : {}),
      position: this.position,
      limit: this.pageSize,
      collapseThreads: true,
    });
    this.total = query.total ?? this.total;
    this.position += query.ids.length;
    this.exhausted = query.ids.length < this.pageSize || (this.total !== null && this.position >= this.total);
    const byId = new Map(emails.list.map((email) => [email.id, email]));
    const fresh: Email[] = [];
    for (const id of query.ids) {
      const email = byId.get(id);
      if (!email || this.known.has(id)) continue;
      this.known.add(id);
      fresh.push(email);
    }
    this.emails = [...this.emails, ...fresh];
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
