// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/mail-controller.ts
// Responsibility:   Implements mail-controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  categoryKeyword,
  dueDates,
  dueKeyword,
  labelKeyword,
  parseSearch,
  PINNED_KEYWORD,
  SNOOZED_KEYWORD,
  snoozeKeyword,
  snoozeUntil,
  tokenize,
} from '@nexus-mail/domain';
import {
  type Category,
  type Email,
  type EmailFilterCondition,
  type Filter,
  type Identity,
  JmapNetworkError,
  LIST_PROPERTIES,
  type Mailbox,
  type MailApi,
  type StateChange,
} from '@nexus-mail/jmap-client';
import { readReplica, type SyncEngine } from '@nexus-mail/sync';
import { freeTextOf, matchesFilter, type ProtectedIndex, withoutFreeText } from '@nexus-mail/client-core';
import {
  INITIAL_STATE,
  keywordPatch,
  listFilter,
  type MailState,
  mailboxByRole,
  movePatch,
  nextActive,
  SNOOZED_FOLDER,
  snoozedMailbox,
} from './mail-state';

const PAGE = 100;
const PINNED_LIMIT = 50;
/** Most messages one action on "all messages of the folder" touches (the server's per-request limit). */
export const BULK_LIMIT = 500;

export interface ControllerSettings {
  categories: readonly Category[];
  /** Folders list one row per conversation. */
  conversations: boolean;
}

const DEFAULT_SETTINGS: ControllerSettings = { categories: [], conversations: true };

/** Words of a search the replica can evaluate offline: plain terms, without operators. */
function plainTerms(query: string): string {
  return tokenize(query)
    .filter((token) => token.key === null && !token.negated && token.value !== 'OR')
    .map((token) => token.value)
    .join(' ');
}

/**
 * State holder of the mail screen, used by React through `useSyncExternalStore`. A folder opens from
 * the local replica at once and is refreshed from the server; every change is applied optimistically
 * and queued by the sync engine, so the interface reacts immediately and keeps working offline.
 */
export class MailController {
  private state: MailState = INITIAL_STATE;
  private readonly listeners = new Set<() => void>();
  private queryToken = 0;

  constructor(
    private readonly api: MailApi,
    private readonly sync: SyncEngine,
    private readonly now: () => Date = () => new Date(),
    private readonly settings: () => ControllerSettings = () => DEFAULT_SETTINGS,
    /** Text of encrypted messages opened in this tab, for the search the server cannot do (ADR-0096). */
    private readonly protectedIndex: ProtectedIndex | null = null,
  ) {}

  /** Encrypted messages opened in this tab whose text matches the search and that the server did not list. */
  private async protectedHits(
    search: Filter<EmailFilterCondition>,
    listed: ReadonlySet<string>,
  ): Promise<Email[]> {
    const text = freeTextOf(search);
    if (!text || !this.protectedIndex) return [];
    const ids = (await this.protectedIndex.match(text)).filter((id) => !listed.has(id));
    if (ids.length === 0) return [];
    const rest = withoutFreeText(search);
    return (await this.api.emails(ids, LIST_PROPERTIES)).list.filter((email) => matchesFilter(email, rest));
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): MailState => this.state;

  private update(patch: Partial<MailState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private fail(error: unknown): void {
    if (error instanceof JmapNetworkError) this.update({ online: false, loading: false });
    else this.update({ error: 'failed', loading: false });
  }

  async start(): Promise<void> {
    this.update({ loading: true });
    try {
      let mailboxes: Mailbox[];
      try {
        await this.sync.syncMailboxes();
        mailboxes = (await this.api.mailboxes()).list;
        this.update({ online: true });
      } catch (error) {
        if (!(error instanceof JmapNetworkError)) throw error;
        mailboxes = await this.sync.localMailboxes();
        if (mailboxes.length === 0) throw error;
        this.update({ online: false });
      }
      const inbox = mailboxByRole(mailboxes, 'inbox') ?? mailboxes[0];
      this.update({ mailboxes });
      await this.openMailbox(inbox?.id ?? null);
      if (this.state.online) await this.wakeSnoozed();
    } catch (error) {
      this.fail(error);
    }
  }

  private searchFor(query: string): Filter<EmailFilterCondition> | null {
    if (!query) return null;
    return parseSearch(query, {
      now: this.now(),
      mailboxId: (name) =>
        this.state.mailboxes.find(
          (mailbox) =>
            mailbox.role === name.toLowerCase() || mailbox.name.toLowerCase() === name.toLowerCase(),
        )?.id,
      labelKeyword: (name) => labelKeyword(name, this.settings().categories),
    });
  }

  private async fromReplica(mailboxId: string | null, text: string | undefined): Promise<void> {
    const local = readReplica(await this.sync.localEmails(), {
      mailboxId,
      ...(text ? { text } : {}),
      collapseThreads: !text && this.settings().conversations,
      pinnedKeyword: PINNED_KEYWORD,
      position: 0,
      limit: PAGE,
    });
    if (local.ids.length === 0) return;
    const emails = { ...this.state.emails };
    for (const email of local.emails) emails[email.id] = email;
    this.update({
      ids: local.ids,
      pinned: local.emails.filter((email) => email.keywords[PINNED_KEYWORD]).length,
      total: local.total,
      emails,
      fromReplica: true,
    });
  }

  private async load(append: boolean): Promise<void> {
    const token = (this.queryToken += 1);
    const { mailboxId, query, ids, pinned } = this.state;
    const search = this.searchFor(query);
    const conversations = !search && this.settings().conversations;
    this.update({ loading: true, error: null });
    try {
      if (!append && ids.length === 0 && !search) await this.fromReplica(mailboxId, undefined);
      if (token !== this.queryToken) return;
      const folderList = !search && mailboxId !== null;
      const rest: Filter<EmailFilterCondition> | undefined = folderList
        ? { operator: 'AND', conditions: [{ inMailbox: mailboxId }, { notKeyword: PINNED_KEYWORD }] }
        : listFilter(mailboxId, search);
      const [pinnedPage, page] = await Promise.all([
        folderList && !append
          ? this.sync.loadPageWithEmails({
              filter: {
                operator: 'AND',
                conditions: [{ inMailbox: mailboxId }, { hasKeyword: PINNED_KEYWORD }],
              },
              limit: PINNED_LIMIT,
            })
          : null,
        this.sync.loadPageWithEmails({
          ...(rest ? { filter: rest } : {}),
          position: append ? ids.length - pinned : 0,
          limit: PAGE,
          collapseThreads: conversations,
        }),
      ]);
      if (token !== this.queryToken) return;
      const extra = search && !append ? await this.protectedHits(search, new Set(page.query.ids)).catch(() => []) : [];
      if (token !== this.queryToken) return;
      const emails = { ...this.state.emails };
      for (const email of [...(pinnedPage?.emails ?? []), ...page.emails, ...extra]) emails[email.id] = email;
      const lead = append ? ids.slice(0, pinned) : (pinnedPage?.query.ids ?? []);
      const body = [...page.query.ids, ...extra.map((email) => email.id)].filter((id) => !lead.includes(id));
      this.update({
        ids: append ? [...ids, ...body] : [...lead, ...body],
        pinned: lead.length,
        total: lead.length + (page.query.total ?? page.query.ids.length) + extra.length,
        emails,
        loading: false,
        online: true,
        fromReplica: false,
      });
    } catch (error) {
      if (token !== this.queryToken) return;
      if (error instanceof JmapNetworkError && query) await this.fromReplica(null, plainTerms(query));
      this.fail(error);
    }
  }

  async openMailbox(mailboxId: string | null): Promise<void> {
    this.update({
      mailboxId,
      query: '',
      ids: [],
      pinned: 0,
      active: null,
      selected: new Set(),
      fromReplica: false,
    });
    await this.load(false);
  }

  async search(query: string): Promise<void> {
    this.update({ query: query.trim(), ids: [], pinned: 0, active: null, selected: new Set() });
    await this.load(false);
  }

  /** Loads the list again without clearing it (after a change somewhere else, or on reconnecting). */
  async refresh(): Promise<void> {
    await this.load(false);
  }

  async loadMore(): Promise<void> {
    if (this.state.loading || this.state.ids.length >= this.state.total) return;
    await this.load(true);
  }

  select(selection: Set<string>): void {
    this.update({ selected: selection });
  }

  selectAll(): void {
    this.update({ selected: new Set(this.state.ids) });
  }

  clearSelection(): void {
    this.update({ selected: new Set() });
  }

  /** Selects the messages of the folder beyond the loaded page, up to what one request can change. */
  async selectAllInFolder(): Promise<number> {
    const { mailboxId, query } = this.state;
    if (!mailboxId || query) {
      this.selectAll();
      return this.state.ids.length;
    }
    const ids = await this.api.queryIds({ inMailbox: mailboxId }, BULK_LIMIT);
    const missing = ids.filter((id) => !this.state.emails[id]);
    const emails = { ...this.state.emails };
    for (let start = 0; start < missing.length; start += PAGE)
      for (const email of (await this.api.emails(missing.slice(start, start + PAGE), LIST_PROPERTIES)).list)
        emails[email.id] = email;
    this.update({ emails, selected: new Set(ids) });
    return ids.length;
  }

  /** Opens a message and marks it read, as mail clients do after opening. */
  async open(id: string): Promise<void> {
    this.update({ active: id });
    const email = this.state.emails[id];
    if (email && !email.keywords['$seen']) await this.setKeyword([id], '$seen', true);
  }

  /** Moves the active row by `step` (keyboard navigation) and opens it. */
  async step(step: number): Promise<void> {
    const { ids, active } = this.state;
    if (ids.length === 0) return;
    const index = active === null ? (step > 0 ? -1 : ids.length) : ids.indexOf(active);
    const target = ids[Math.max(0, Math.min(ids.length - 1, index + step))];
    if (target === undefined) return;
    this.update({ selected: new Set([target]) });
    await this.open(target);
  }

  private targets(ids?: readonly string[]): string[] {
    if (ids) return [...ids];
    if (this.state.selected.size > 0) return [...this.state.selected];
    return this.state.active ? [this.state.active] : [];
  }

  /**
   * A folder lists one row per conversation, so moving a row moves the conversation's messages in
   * that folder. Offline (or in search results, which are not collapsed) only the rows themselves.
   */
  private async withConversations(ids: readonly string[]): Promise<string[]> {
    const { mailboxId, query } = this.state;
    if (query || !mailboxId || !this.settings().conversations) return [...ids];
    const all = new Set(ids);
    const emails = { ...this.state.emails };
    try {
      for (const id of ids) {
        const email = emails[id];
        if (!email) continue;
        for (const message of await this.api.conversation(email.threadId))
          if (message.mailboxIds[mailboxId]) {
            all.add(message.id);
            emails[message.id] ??= message;
          }
      }
    } catch {
      return [...ids];
    }
    this.update({ emails });
    return [...all];
  }

  private patchLocal(ids: readonly string[], patch: (email: Email) => Email): void {
    const emails = { ...this.state.emails };
    for (const id of ids) {
      const email = emails[id];
      if (email) emails[id] = patch(email);
    }
    this.update({ emails });
  }

  private async changeKeywords(
    ids: readonly string[],
    add: readonly string[],
    remove: readonly string[],
  ): Promise<void> {
    this.patchLocal(ids, (email) => {
      const keywords = Object.fromEntries(
        Object.entries(email.keywords).filter(([name]) => !add.includes(name) && !remove.includes(name)),
      );
      for (const name of add) keywords[name] = true;
      return { ...email, keywords };
    });
    for (const id of ids) {
      const patch: Record<string, unknown> = {};
      for (const name of remove) Object.assign(patch, keywordPatch(name, false));
      for (const name of add) Object.assign(patch, keywordPatch(name, true));
      await this.sync.updateEmail(id, patch);
    }
    await this.flush();
  }

  async setKeyword(ids: readonly string[] | undefined, keyword: string, on: boolean): Promise<void> {
    const targets = this.targets(ids);
    await this.changeKeywords(targets, on ? [keyword] : [], on ? [] : [keyword]);
  }

  private allHave(targets: readonly string[], keyword: string): boolean {
    return targets.length > 0 && targets.every((id) => this.state.emails[id]?.keywords[keyword]);
  }

  async toggleFlag(ids?: readonly string[]): Promise<void> {
    const targets = this.targets(ids);
    const flagged = this.allHave(targets, '$flagged');
    const due = targets.flatMap((id) => dueDates(this.state.emails[id]?.keywords ?? {}).map(dueKeyword));
    await this.changeKeywords(targets, flagged ? [] : ['$flagged'], flagged ? ['$flagged', ...due] : []);
  }

  async togglePin(ids?: readonly string[]): Promise<void> {
    const targets = this.targets(ids);
    await this.setKeyword(targets, PINNED_KEYWORD, !this.allHave(targets, PINNED_KEYWORD));
    await this.load(false);
  }

  async toggleCategory(categoryId: string, ids?: readonly string[]): Promise<void> {
    const targets = this.targets(ids);
    const keyword = categoryKeyword(categoryId);
    await this.setKeyword(targets, keyword, !this.allHave(targets, keyword));
  }

  /** Flags the messages for follow-up on a calendar date, or clears flag and date with null. */
  async setFollowUp(date: string | null, ids?: readonly string[]): Promise<void> {
    const targets = this.targets(ids);
    const old = targets.flatMap((id) => dueDates(this.state.emails[id]?.keywords ?? {}).map(dueKeyword));
    if (date === null) await this.changeKeywords(targets, [], ['$flagged', ...old]);
    else
      await this.changeKeywords(
        targets,
        ['$flagged', dueKeyword(date)],
        old.filter((k) => k !== dueKeyword(date)),
      );
  }

  /** Moves messages out of the current list (archive, spam, trash, drag onto a folder). */
  async move(target: string, ids?: readonly string[]): Promise<void> {
    const targets = await this.withConversations(this.targets(ids));
    const removed = new Set(targets.filter((id) => !this.state.emails[id]?.mailboxIds[target]));
    for (const id of removed) {
      const email = this.state.emails[id];
      if (email) await this.sync.updateEmail(id, movePatch(email, target));
    }
    const lead = this.state.ids.slice(0, this.state.pinned).filter((id) => !removed.has(id)).length;
    this.update({
      active: nextActive(this.state.ids, removed, this.state.active),
      ids: this.state.ids.filter((id) => !removed.has(id)),
      pinned: lead,
      total: this.state.total - removed.size,
      selected: new Set(),
    });
    await this.flush();
  }

  async moveToRole(role: 'archive' | 'trash' | 'junk' | 'inbox', ids?: readonly string[]): Promise<void> {
    const target = mailboxByRole(this.state.mailboxes, role);
    if (!target) return;
    const targets = await this.withConversations(this.targets(ids));
    // Deleting from Trash removes messages for good.
    if (role === 'trash' && this.state.mailboxId === target.id) {
      const removed = new Set(targets);
      for (const id of targets) await this.sync.destroyEmail(id);
      this.update({
        active: nextActive(this.state.ids, removed, this.state.active),
        ids: this.state.ids.filter((id) => !removed.has(id)),
        total: this.state.total - removed.size,
        selected: new Set(),
      });
      await this.flush();
      return;
    }
    await this.move(target.id, targets);
  }

  /** Marks messages as phishing (keyword `$phishing`) and moves them to Junk. */
  async reportPhishing(ids?: readonly string[]): Promise<void> {
    const targets = this.targets(ids);
    await this.setKeyword(targets, '$phishing', true);
    await this.moveToRole('junk', targets);
  }

  private async snoozeFolder(): Promise<Mailbox> {
    const existing = snoozedMailbox(this.state.mailboxes);
    if (existing) return existing;
    await this.api.createMailbox(SNOOZED_FOLDER, null);
    await this.refreshMailboxes();
    const created = snoozedMailbox(this.state.mailboxes);
    if (!created) throw new Error('Snooze folder not created');
    return created;
  }

  /** Takes messages out of the way until `until`; they come back to the Inbox, unread, at that time. */
  async snooze(until: Date, ids?: readonly string[]): Promise<void> {
    const targets = this.targets(ids);
    const folder = await this.snoozeFolder();
    await this.changeKeywords(targets, [SNOOZED_KEYWORD, snoozeKeyword(until)], []);
    await this.move(folder.id, targets);
  }

  /** Returns snoozed messages whose time has come to the Inbox (all of them with `all`). */
  async wakeSnoozed(all = false, ids?: readonly string[]): Promise<void> {
    const folder = snoozedMailbox(this.state.mailboxes);
    const inbox = mailboxByRole(this.state.mailboxes, 'inbox');
    if (!folder || !inbox) return;
    const page = await this.api.page({ filter: { inMailbox: folder.id }, limit: PAGE });
    const now = this.now();
    let woken = 0;
    for (const email of page.emails.list) {
      const until = snoozeUntil(email.keywords);
      if (ids && !ids.includes(email.id)) continue;
      if (!all && !ids && until && until > now) continue;
      const patch: Record<string, unknown> = {
        ...movePatch(email, inbox.id),
        'keywords/$seen': null,
        [`keywords/${SNOOZED_KEYWORD}`]: null,
      };
      for (const keyword of Object.keys(email.keywords))
        if (keyword.startsWith('$snooze-')) patch[`keywords/${keyword}`] = null;
      await this.sync.updateEmail(email.id, patch);
      woken += 1;
    }
    if (woken === 0) return;
    await this.flush();
    await this.load(false);
  }

  private async flush(): Promise<void> {
    try {
      const result = await this.sync.flush();
      const refused = this.sync.takeRejections().map((entry) => ({
        ...entry,
        subject: this.state.emails[entry.objectId]?.subject ?? null,
      }));
      this.update({
        ...(result.offline ? { online: false } : result.sent > 0 ? { online: true } : {}),
        rejected: this.state.rejected + result.dropped,
        rejections: [...this.state.rejections, ...refused],
      });
      if (result.dropped > 0) await this.load(false);
    } catch (error) {
      this.fail(error);
    }
  }

  /** The browser reports the connection came back or went away; coming back sends queued changes. */
  async setOnline(online: boolean): Promise<void> {
    this.update({ online });
    if (!online) return;
    await this.flush();
    try {
      await this.refreshMailboxes();
      await this.load(false);
    } catch (error) {
      this.fail(error);
    }
  }

  /** Push notification: refresh folders and the visible list when their state moved. */
  async onStateChange(change: StateChange): Promise<void> {
    try {
      await this.sync.onStateChange(change);
      const states = change.changed[this.api.accountId];
      if (states?.['Mailbox']) this.update({ mailboxes: (await this.api.mailboxes()).list });
      if (states?.['Email']) await this.load(false);
    } catch (error) {
      this.fail(error);
    }
  }

  async identities(): Promise<Identity[]> {
    return (await this.api.identities()).list;
  }

  /** Hides the notice about refused offline changes. */
  dismissRejected(): void {
    this.update({ rejected: 0, rejections: [] });
  }

  /** Number of messages waiting in the outbox, shown next to the connection notice. */
  setOutbox(count: number): void {
    this.update({ outbox: count });
  }

  mailbox(role: Parameters<typeof mailboxByRole>[1]): Mailbox | undefined {
    return mailboxByRole(this.state.mailboxes, role);
  }

  private async refreshMailboxes(): Promise<void> {
    await this.sync.syncMailboxes();
    this.update({ mailboxes: (await this.api.mailboxes()).list });
  }

  async createFolder(name: string, parentId: string | null): Promise<string> {
    const id = await this.api.createMailbox(name.trim(), parentId);
    await this.refreshMailboxes();
    return id;
  }

  async renameFolder(id: string, name: string): Promise<void> {
    await this.api.renameMailbox(id, name.trim());
    await this.refreshMailboxes();
  }

  async moveFolder(id: string, parentId: string | null): Promise<void> {
    await this.api.moveMailbox(id, parentId);
    await this.refreshMailboxes();
  }

  async setSubscribed(id: string, subscribed: boolean): Promise<void> {
    await this.api.setSubscribed(id, subscribed);
    await this.refreshMailboxes();
  }

  /** Deletes a folder; the open list goes back to the Inbox when it was the one deleted. */
  async deleteFolder(id: string, withMessages: boolean): Promise<void> {
    await this.api.destroyMailbox(id, withMessages);
    await this.refreshMailboxes();
    if (this.state.mailboxId === id)
      await this.openMailbox(mailboxByRole(this.state.mailboxes, 'inbox')?.id ?? null);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
