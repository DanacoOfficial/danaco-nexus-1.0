// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/mail-state.ts
// Responsibility:   Implements mail-state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type Email,
  type EmailFilterCondition,
  type Filter,
  type Mailbox,
  type MailboxRole,
  NOTES_MAILBOX,
  SETTINGS_MAILBOX,
  TEMPLATES_MAILBOX,
} from '@nexus-mail/jmap-client';

/** A change made offline that the server refused, with the subject so the person knows which message. */
export interface RejectedChange {
  objectId: string;
  subject: string | null;
  reason: string;
}

/** What the mail screen shows; derived from the local replica and the current query. */
export interface MailState {
  mailboxes: Mailbox[];
  mailboxId: string | null;
  query: string;
  /** Ids of the current list in display order: pinned messages first, then Email/query order. */
  ids: string[];
  pinned: number;
  total: number;
  emails: Record<string, Email>;
  active: string | null;
  selected: Set<string>;
  loading: boolean;
  error: string | null;
  online: boolean;
  /** The list comes from the local replica; the server has not answered yet. */
  fromReplica: boolean;
  /** Offline changes the server refused; the messages show the server's state again. */
  rejected: number;
  rejections: RejectedChange[];
  /** Messages waiting in the outbox for a connection. */
  outbox: number;
}

export const INITIAL_STATE: MailState = {
  mailboxes: [],
  mailboxId: null,
  query: '',
  ids: [],
  pinned: 0,
  total: 0,
  emails: {},
  active: null,
  selected: new Set(),
  loading: false,
  error: null,
  online: true,
  fromReplica: false,
  rejected: 0,
  rejections: [],
  outbox: 0,
};

const ROLE_ORDER: MailboxRole[] = ['inbox', 'drafts', 'sent', 'archive', 'junk', 'trash'];

/** Folders that store the webmail's own data; they are never listed as mail folders. */
export const HIDDEN_FOLDERS: readonly string[] = [NOTES_MAILBOX, SETTINGS_MAILBOX, TEMPLATES_MAILBOX];

export const SNOOZED_FOLDER = 'Snoozed';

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

/** Folders the person manages: without the ones that hold the webmail's data. */
export function visibleMailboxes(mailboxes: readonly Mailbox[]): Mailbox[] {
  const hidden = new Set(
    mailboxes
      .filter((mailbox) => !mailbox.parentId && HIDDEN_FOLDERS.includes(mailbox.name))
      .map((m) => m.id),
  );
  const isHidden = (mailbox: Mailbox): boolean => {
    for (let cursor: Mailbox | undefined = mailbox; cursor;) {
      if (hidden.has(cursor.id)) return true;
      const parentId: string | null = cursor.parentId;
      cursor = parentId ? mailboxes.find((entry) => entry.id === parentId) : undefined;
    }
    return false;
  };
  return mailboxes.filter((mailbox) => !isHidden(mailbox));
}

export interface MailboxNode {
  mailbox: Mailbox;
  depth: number;
  hasChildren: boolean;
}

/**
 * Depth-first tree of folders for the sidebar; orphans (parent not visible) stay at the top level.
 * Unsubscribed folders are left out unless `all` is set (the folder manager lists every folder).
 */
export function mailboxTree(mailboxes: readonly Mailbox[], all = false): MailboxNode[] {
  const sorted = sortMailboxes(visibleMailboxes(mailboxes)).filter(
    (mailbox) => all || mailbox.isSubscribed || mailbox.role !== null,
  );
  const ids = new Set(sorted.map((mailbox) => mailbox.id));
  const children = new Map<string | null, Mailbox[]>();
  for (const mailbox of sorted) {
    const parent = mailbox.parentId && ids.has(mailbox.parentId) ? mailbox.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), mailbox]);
  }
  const result: MailboxNode[] = [];
  const visit = (parent: string | null, depth: number) => {
    for (const mailbox of children.get(parent) ?? []) {
      result.push({ mailbox, depth, hasChildren: (children.get(mailbox.id) ?? []).length > 0 });
      visit(mailbox.id, depth + 1);
    }
  };
  visit(null, 0);
  return result;
}

/** Ids of a folder and everything below it; a folder cannot be moved into any of these. */
export function mailboxSubtree(mailboxes: readonly Mailbox[], rootId: string): Set<string> {
  const found = new Set([rootId]);
  for (let grew = true; grew;) {
    grew = false;
    for (const mailbox of mailboxes)
      if (mailbox.parentId && found.has(mailbox.parentId) && !found.has(mailbox.id)) {
        found.add(mailbox.id);
        grew = true;
      }
  }
  return found;
}

export function mailboxPath(mailboxes: readonly Mailbox[], mailbox: Mailbox): string {
  const names = [mailbox.name];
  const seen = new Set([mailbox.id]);
  for (let parentId = mailbox.parentId; parentId && !seen.has(parentId);) {
    const parent = mailboxes.find((entry) => entry.id === parentId);
    if (!parent) break;
    seen.add(parent.id);
    names.unshift(parent.name);
    parentId = parent.parentId;
  }
  return names.join(' / ');
}

export function mailboxByRole(mailboxes: readonly Mailbox[], role: MailboxRole): Mailbox | undefined {
  return mailboxes.find((mailbox) => mailbox.role === role);
}

export function snoozedMailbox(mailboxes: readonly Mailbox[]): Mailbox | undefined {
  return mailboxes.find((mailbox) => mailbox.name === SNOOZED_FOLDER && !mailbox.parentId);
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
