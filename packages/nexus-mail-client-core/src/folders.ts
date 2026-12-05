// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/folders.ts
// Responsibility:   Implements folders.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type Mailbox,
  type MailboxRole,
  NOTES_MAILBOX,
  SETTINGS_MAILBOX,
  TEMPLATES_MAILBOX,
} from '@nexus-mail/jmap-client';
import type { ClientMessageKey } from './messages.js';

export interface FolderEntry {
  id: string;
  name: string;
  role: MailboxRole | null;
  parentId: string | null;
  depth: number;
  unread: number;
  total: number;
  /** Folders with a role cannot be renamed or deleted by the person. */
  system: boolean;
  /** Whether the folder is shown by programs that list only subscribed folders. */
  subscribed: boolean;
}

/** Order of the folders with a role; the rest follows alphabetically under their parents. */
const ROLE_ORDER: readonly MailboxRole[] = [
  'inbox',
  'drafts',
  'sent',
  'archive',
  'junk',
  'trash',
  'important',
  'flagged',
  'all',
];

const LABELS: Record<MailboxRole, ClientMessageKey> = {
  inbox: 'folders.inbox',
  drafts: 'folders.drafts',
  sent: 'folders.sent',
  archive: 'folders.archive',
  junk: 'folders.junk',
  trash: 'folders.trash',
  important: 'folders.important',
  flagged: 'folders.flagged',
  all: 'folders.all',
};

export function folderLabelKey(role: MailboxRole | null): ClientMessageKey | null {
  return role ? LABELS[role] : null;
}

/** Folders that keep the data of the apps (notes, settings, templates); they are never listed as mail folders. */
export const HIDDEN_FOLDERS: readonly string[] = [NOTES_MAILBOX, SETTINGS_MAILBOX, TEMPLATES_MAILBOX];

/** The folder tree flattened for a list: top-level system folders first, then the person's folders, children below parents. */
export function folderEntries(mailboxes: readonly Mailbox[]): FolderEntry[] {
  const children = new Map<string | null, Mailbox[]>();
  const hidden = new Set(
    mailboxes
      .filter((mailbox) => mailbox.parentId === null && HIDDEN_FOLDERS.includes(mailbox.name))
      .map((mailbox) => mailbox.id),
  );
  for (const mailbox of mailboxes) {
    if (hidden.has(mailbox.id) || (mailbox.parentId !== null && hidden.has(mailbox.parentId))) continue;
    const siblings = children.get(mailbox.parentId) ?? [];
    siblings.push(mailbox);
    children.set(mailbox.parentId, siblings);
  }
  const rank = (mailbox: Mailbox) => (mailbox.role ? ROLE_ORDER.indexOf(mailbox.role) : ROLE_ORDER.length);
  const sorted = (list: Mailbox[]) =>
    [...list].sort((a, b) => rank(a) - rank(b) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const entries: FolderEntry[] = [];
  const visit = (parentId: string | null, depth: number) => {
    for (const mailbox of sorted(children.get(parentId) ?? [])) {
      entries.push({
        id: mailbox.id,
        name: mailbox.name,
        role: mailbox.role,
        parentId,
        depth,
        unread: mailbox.unreadEmails,
        total: mailbox.totalEmails,
        system: mailbox.role !== null,
        subscribed: mailbox.isSubscribed,
      });
      visit(mailbox.id, depth + 1);
    }
  };
  visit(null, 0);
  return entries;
}

export function mailboxWithRole(mailboxes: readonly Mailbox[], role: MailboxRole): Mailbox | undefined {
  return mailboxes.find((mailbox) => mailbox.role === role);
}

/** Folders a message can be moved to: every folder except drafts-only and the one it already is in. */
export function moveTargets(entries: readonly FolderEntry[], currentIds: readonly string[]): FolderEntry[] {
  return entries.filter((entry) => entry.role !== 'drafts' && !currentIds.includes(entry.id));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
