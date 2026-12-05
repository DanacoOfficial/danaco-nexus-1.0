// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/actions.ts
// Responsibility:   Implements actions.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, Id, Mailbox, MailApi } from '@nexus-mail/jmap-client';
import { mailboxWithRole } from './folders.js';
import type { ClientMessageKey } from './messages.js';

/** A change to messages as JMAP wants it: JSON-pointer patches per message and ids to destroy. */
export interface MessageChange {
  update: Record<Id, Record<string, unknown>>;
  destroy: Id[];
}

type Target = Pick<Email, 'id' | 'mailboxIds'>;

export function setSeen(ids: readonly Id[], seen: boolean): MessageChange {
  return {
    update: Object.fromEntries(ids.map((id) => [id, { 'keywords/$seen': seen ? true : null }])),
    destroy: [],
  };
}

export function setFlagged(ids: readonly Id[], flagged: boolean): MessageChange {
  return {
    update: Object.fromEntries(ids.map((id) => [id, { 'keywords/$flagged': flagged ? true : null }])),
    destroy: [],
  };
}

/** Moves messages into one folder, replacing the folders they were in. */
export function moveTo(targets: readonly Target[], mailboxId: Id): MessageChange {
  return {
    update: Object.fromEntries(targets.map((target) => [target.id, { mailboxIds: { [mailboxId]: true } }])),
    destroy: [],
  };
}

/** Moves to the archive folder; null when the account has none. */
export function archive(targets: readonly Target[], mailboxes: readonly Mailbox[]): MessageChange | null {
  const folder = mailboxWithRole(mailboxes, 'archive');
  return folder ? moveTo(targets, folder.id) : null;
}

/** Deleting moves to the trash; a message already in the trash (or an account without one) is destroyed. */
export function remove(targets: readonly Target[], mailboxes: readonly Mailbox[]): MessageChange {
  const trash = mailboxWithRole(mailboxes, 'trash');
  if (!trash) return { update: {}, destroy: targets.map((target) => target.id) };
  const inTrash = targets.filter((target) => trash.id in target.mailboxIds);
  const others = targets.filter((target) => !(trash.id in target.mailboxIds));
  return { ...moveTo(others, trash.id), destroy: inTrash.map((target) => target.id) };
}

/** Reporting spam moves to the junk folder and marks the message as junk for the filter. */
export function markSpam(targets: readonly Target[], mailboxes: readonly Mailbox[]): MessageChange | null {
  const junk = mailboxWithRole(mailboxes, 'junk');
  if (!junk) return null;
  const moved = moveTo(targets, junk.id);
  for (const id of Object.keys(moved.update)) {
    moved.update[id] = { ...moved.update[id], 'keywords/$junk': true, 'keywords/$notjunk': null };
  }
  return moved;
}

export async function apply(
  api: Pick<MailApi, 'updateEmails' | 'destroyEmails'>,
  change: MessageChange,
): Promise<void> {
  if (Object.keys(change.update).length > 0) await api.updateEmails(change.update);
  if (change.destroy.length > 0) await api.destroyEmails(change.destroy);
}

/** The same change on a message already loaded, so the list updates before the server answers. */
export function applyLocally(email: Email, patch: Record<string, unknown>): Email {
  let next = { ...email, keywords: { ...email.keywords }, mailboxIds: { ...email.mailboxIds } };
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'mailboxIds') next = { ...next, mailboxIds: value as Email['mailboxIds'] };
    else if (key.startsWith('keywords/')) {
      const keyword = key.slice('keywords/'.length);
      next = {
        ...next,
        keywords:
          value === null
            ? Object.fromEntries(Object.entries(next.keywords).filter(([name]) => name !== keyword))
            : { ...next.keywords, [keyword]: true },
      };
    }
  }
  return next;
}

export type BulkAction = 'read' | 'unread' | 'star' | 'unstar' | 'archive' | 'delete' | 'spam';

/** The change an action of a toolbar makes to the selected messages; null when the account cannot do it (no archive or junk folder). */
export function bulkChange(
  action: BulkAction,
  targets: readonly Target[],
  mailboxes: readonly Mailbox[],
): MessageChange | null {
  const ids = targets.map((target) => target.id);
  switch (action) {
    case 'read':
      return setSeen(ids, true);
    case 'unread':
      return setSeen(ids, false);
    case 'star':
      return setFlagged(ids, true);
    case 'unstar':
      return setFlagged(ids, false);
    case 'archive':
      return archive(targets, mailboxes);
    case 'delete':
      return remove(targets, mailboxes);
    case 'spam':
      return markSpam(targets, mailboxes);
  }
}

/** The confirmation shown after an action, for the ones whose effect is not visible on its own. */
export function bulkNotice(action: BulkAction): ClientMessageKey | null {
  switch (action) {
    case 'archive':
      return 'mail.archived';
    case 'delete':
      return 'mail.deleted';
    case 'spam':
      return 'mail.markedSpam';
    default:
      return null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
