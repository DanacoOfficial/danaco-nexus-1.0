// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-tools.ts
// Responsibility:   Implements message-tools.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  categoryKeyword,
  dueDates,
  dueKeyword,
  PINNED_KEYWORD,
  SNOOZED_KEYWORD,
  snoozeKeyword,
  snoozeUntil,
} from '@nexus-mail/domain';
import type { Email, Id, MailApi, Mailbox } from '@nexus-mail/jmap-client';
import { apply, type MessageChange } from './actions.js';
import { mailboxWithRole } from './folders.js';

/**
 * Categories, follow-up, pinning and snoozing of messages. All of it is stored as keywords of the message and a
 * folder, so the webmail, the desktop app and the phone see the same state, and the server can wake a snoozed
 * message by the same rule (see `wakeChange`).
 */

/** Folder that holds snoozed messages until their time comes. */
export const SNOOZED_FOLDER = 'Snoozed';

type Target = Pick<Email, 'id' | 'keywords'>;

const keywordPatch = (keyword: string, on: boolean): Record<string, unknown> => ({
  [`keywords/${keyword}`]: on ? true : null,
});

/** Adds and removes keywords of messages in one change. */
export function keywordChange(
  targets: readonly Pick<Email, 'id'>[],
  add: readonly string[],
  remove: readonly string[],
): MessageChange {
  const patch: Record<string, unknown> = {};
  for (const keyword of remove) Object.assign(patch, keywordPatch(keyword, false));
  for (const keyword of add) Object.assign(patch, keywordPatch(keyword, true));
  return { update: Object.fromEntries(targets.map((target) => [target.id, { ...patch }])), destroy: [] };
}

/** Sets the keyword on all messages, or takes it off when every one of them already has it. */
export function toggleKeyword(targets: readonly Target[], keyword: string): MessageChange {
  const all = targets.length > 0 && targets.every((target) => target.keywords[keyword]);
  return keywordChange(targets, all ? [] : [keyword], all ? [keyword] : []);
}

/** Puts a category on the messages, or takes it off when all of them have it. */
export function toggleCategory(targets: readonly Target[], categoryId: string): MessageChange {
  return toggleKeyword(targets, categoryKeyword(categoryId));
}

export function togglePinned(targets: readonly Target[]): MessageChange {
  return toggleKeyword(targets, PINNED_KEYWORD);
}

/** Flags the messages for follow-up on a date (YYYY-MM-DD), or clears the flag and the date with null. */
export function followUpChange(targets: readonly Target[], date: string | null): MessageChange {
  const update: MessageChange['update'] = {};
  for (const target of targets) {
    const old = dueDates(target.keywords).map(dueKeyword);
    const patch: Record<string, unknown> = {};
    if (date === null) {
      Object.assign(patch, keywordPatch('$flagged', false));
      for (const keyword of old) Object.assign(patch, keywordPatch(keyword, false));
    } else {
      Object.assign(patch, keywordPatch('$flagged', true), keywordPatch(dueKeyword(date), true));
      for (const keyword of old.filter((entry) => entry !== dueKeyword(date)))
        Object.assign(patch, keywordPatch(keyword, false));
    }
    update[target.id] = patch;
  }
  return { update, destroy: [] };
}

export function snoozedMailbox<T extends Pick<Mailbox, 'name' | 'parentId'>>(
  mailboxes: readonly T[],
): T | undefined {
  return mailboxes.find((mailbox) => mailbox.name === SNOOZED_FOLDER && !mailbox.parentId);
}

/** The folder of snoozed messages, created when the account has none yet. */
export async function ensureSnoozedFolder(
  api: Pick<MailApi, 'createMailbox' | 'mailboxes'>,
  mailboxes: readonly Mailbox[],
): Promise<Mailbox> {
  const existing = snoozedMailbox(mailboxes);
  if (existing) return existing;
  await api.createMailbox(SNOOZED_FOLDER, null);
  const created = snoozedMailbox((await api.mailboxes()).list);
  if (!created) throw new Error('Snooze folder not created');
  return created;
}

function movePatch(email: Pick<Email, 'mailboxIds'>, target: Id): Record<string, unknown> {
  const patch: Record<string, unknown> = { [`mailboxIds/${target}`]: true };
  for (const id of Object.keys(email.mailboxIds)) if (id !== target) patch[`mailboxIds/${id}`] = null;
  return patch;
}

/** Takes messages out of the way until `until`: they get the snooze keywords and move to the snoozed folder. */
export function snoozeChange(
  targets: readonly Pick<Email, 'id' | 'mailboxIds'>[],
  folder: Pick<Mailbox, 'id'>,
  until: Date,
): MessageChange {
  const keywords = { ...keywordPatch(SNOOZED_KEYWORD, true), ...keywordPatch(snoozeKeyword(until), true) };
  return {
    update: Object.fromEntries(
      targets.map((target) => [target.id, { ...keywords, ...movePatch(target, folder.id) }]),
    ),
    destroy: [],
  };
}

/**
 * Returns snoozed messages to the Inbox, unread and without the snooze keywords. Only the messages whose time has
 * come, unless `all` is set or `ids` names the ones to wake. This is also the rule a server-side waker has to follow.
 */
export function wakeChange(
  snoozed: readonly Email[],
  inbox: Pick<Mailbox, 'id'>,
  now: Date,
  options: { all?: boolean; ids?: readonly string[] } = {},
): MessageChange {
  const update: MessageChange['update'] = {};
  for (const email of snoozed) {
    if (options.ids && !options.ids.includes(email.id)) continue;
    const until = snoozeUntil(email.keywords);
    if (!options.all && !options.ids && until && until > now) continue;
    const patch: Record<string, unknown> = {
      ...movePatch(email, inbox.id),
      ...keywordPatch('$seen', false),
      ...keywordPatch(SNOOZED_KEYWORD, false),
    };
    for (const keyword of Object.keys(email.keywords))
      if (keyword.startsWith('$snooze-')) patch[`keywords/${keyword}`] = null;
    update[email.id] = patch;
  }
  return { update, destroy: [] };
}

type WakeApi = Pick<MailApi, 'page' | 'updateEmails' | 'destroyEmails'>;

/** Wakes the snoozed messages that are due; returns how many came back. Without a snoozed folder nothing happens. */
export async function wakeDue(
  api: WakeApi,
  mailboxes: readonly Mailbox[],
  now: Date,
  limit = 100,
): Promise<number> {
  const folder = snoozedMailbox(mailboxes);
  const inbox = mailboxWithRole(mailboxes, 'inbox');
  if (!folder || !inbox) return 0;
  const page = await api.page({ filter: { inMailbox: folder.id }, limit });
  const change = wakeChange(page.emails.list, inbox, now);
  await apply(api, change);
  return Object.keys(change.update).length;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
