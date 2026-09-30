import type { Email, EmailFilterCondition, Filter, Mailbox, MailboxRole } from '@nexus-mail/jmap-client';

/** What the mail screen shows; derived from the local replica and the current query. */
export interface MailState {
  mailboxes: Mailbox[];
  mailboxId: string | null;
  query: string;
  /** Ids of the current list in server order (Email/query), possibly only the loaded prefix. */
  ids: string[];
  total: number;
  emails: Record<string, Email>;
  active: string | null;
  selected: Set<string>;
  loading: boolean;
  error: string | null;
  online: boolean;
  /** Offline changes the server refused; the messages show the server's state again. */
  rejected: number;
}

export const INITIAL_STATE: MailState = {
  mailboxes: [],
  mailboxId: null,
  query: '',
  ids: [],
  total: 0,
  emails: {},
  active: null,
  selected: new Set(),
  loading: false,
  error: null,
  online: true,
  rejected: 0,
};

const ROLE_ORDER: MailboxRole[] = ['inbox', 'drafts', 'sent', 'archive', 'junk', 'trash'];

/** System folders first in a fixed order, then the user's folders alphabetically by path. */
export function sortMailboxes(mailboxes: readonly Mailbox[]): Mailbox[] {
  const rank = (mailbox: Mailbox) => {
    const index = mailbox.role ? ROLE_ORDER.indexOf(mailbox.role) : -1;
    return index < 0 ? ROLE_ORDER.length : index;
  };
  return [...mailboxes].sort(
    (a, b) => rank(a) - rank(b) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'pl'),
  );
}

export interface MailboxNode {
  mailbox: Mailbox;
  depth: number;
}

/** Depth-first tree of folders for the sidebar; orphans (parent not visible) stay at the top level. */
export function mailboxTree(mailboxes: readonly Mailbox[]): MailboxNode[] {
  const sorted = sortMailboxes(mailboxes);
  const ids = new Set(sorted.map((mailbox) => mailbox.id));
  const children = new Map<string | null, Mailbox[]>();
  for (const mailbox of sorted) {
    const parent = mailbox.parentId && ids.has(mailbox.parentId) ? mailbox.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), mailbox]);
  }
  const result: MailboxNode[] = [];
  const visit = (parent: string | null, depth: number) => {
    for (const mailbox of children.get(parent) ?? []) {
      result.push({ mailbox, depth });
      visit(mailbox.id, depth + 1);
    }
  };
  visit(null, 0);
  return result;
}

export function mailboxByRole(mailboxes: readonly Mailbox[], role: MailboxRole): Mailbox | undefined {
  return mailboxes.find((mailbox) => mailbox.role === role);
}

/** List filter: the folder, narrowed by the parsed search (the search box searches everywhere). */
export function listFilter(
  mailboxId: string | null,
  search: Filter<EmailFilterCondition> | null,
): Filter<EmailFilterCondition> | undefined {
  if (search) return search;
  return mailboxId ? { inMailbox: mailboxId } : undefined;
}

/** JMAP patch moving messages from their current folders to a target folder. */
export function movePatch(email: Pick<Email, 'mailboxIds'>, target: string): Record<string, unknown> {
  const patch: Record<string, unknown> = { [`mailboxIds/${target}`]: true };
  for (const id of Object.keys(email.mailboxIds)) if (id !== target) patch[`mailboxIds/${id}`] = null;
  return patch;
}

export function keywordPatch(keyword: string, on: boolean): Record<string, unknown> {
  return { [`keywords/${keyword}`]: on ? true : null };
}

/** The message to show after the active one disappears from the list: the next, else the previous. */
export function nextActive(
  ids: readonly string[],
  removed: ReadonlySet<string>,
  active: string | null,
): string | null {
  if (active === null || !removed.has(active)) return active;
  const index = ids.indexOf(active);
  for (let offset = 1; offset < ids.length; offset += 1) {
    const after = ids[index + offset];
    if (after !== undefined && !removed.has(after)) return after;
    const before = ids[index - offset];
    if (before !== undefined && !removed.has(before)) return before;
  }
  return null;
}
