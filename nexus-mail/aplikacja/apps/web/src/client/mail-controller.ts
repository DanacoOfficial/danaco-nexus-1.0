import { parseSearch } from '@nexus-mail/domain';
import {
  type Email,
  type Identity,
  JmapNetworkError,
  type Mailbox,
  type MailApi,
  type StateChange,
} from '@nexus-mail/jmap-client';
import type { SyncEngine } from '@nexus-mail/sync';
import {
  INITIAL_STATE,
  keywordPatch,
  listFilter,
  type MailState,
  mailboxByRole,
  movePatch,
  nextActive,
} from './mail-state';

const PAGE = 100;

/**
 * State holder of the mail screen, used by React through `useSyncExternalStore`. Reads go through
 * JMAP queries and the local replica; every change is applied optimistically and queued by the sync
 * engine, so the interface reacts at once and keeps working offline.
 */
export class MailController {
  private state: MailState = INITIAL_STATE;
  private readonly listeners = new Set<() => void>();
  private queryToken = 0;

  constructor(
    private readonly api: MailApi,
    private readonly sync: SyncEngine,
    private readonly now: () => Date = () => new Date(),
  ) {}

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
    else this.update({ error: error instanceof Error ? error.message : String(error), loading: false });
  }

  async start(): Promise<void> {
    this.update({ loading: true });
    try {
      await this.sync.syncMailboxes();
      const mailboxes = (await this.api.mailboxes()).list;
      const inbox = mailboxByRole(mailboxes, 'inbox') ?? mailboxes[0];
      this.update({ mailboxes, online: true });
      await this.openMailbox(inbox?.id ?? null);
    } catch (error) {
      this.fail(error);
    }
  }

  private async load(append: boolean): Promise<void> {
    const token = (this.queryToken += 1);
    const { mailboxId, query, ids } = this.state;
    const search = query
      ? parseSearch(query, {
          now: this.now(),
          mailboxId: (name) =>
            this.state.mailboxes.find(
              (mailbox) =>
                mailbox.role === name.toLowerCase() || mailbox.name.toLowerCase() === name.toLowerCase(),
            )?.id,
        })
      : null;
    this.update({ loading: true, error: null });
    try {
      const filter = listFilter(mailboxId, search);
      const page = await this.api.page({
        ...(filter ? { filter } : {}),
        position: append ? ids.length : 0,
        limit: PAGE,
        // A folder shows one row per conversation (its newest message, the reader shows the rest);
        // search results list every matching message.
        collapseThreads: !search,
      });
      if (token !== this.queryToken) return;
      const emails = { ...this.state.emails };
      for (const email of page.emails.list) emails[email.id] = email;
      this.update({
        ids: append ? [...ids, ...page.query.ids] : page.query.ids,
        total: page.query.total ?? page.query.ids.length,
        emails,
        loading: false,
        online: true,
      });
    } catch (error) {
      if (token === this.queryToken) this.fail(error);
    }
  }

  async openMailbox(mailboxId: string | null): Promise<void> {
    this.update({ mailboxId, query: '', ids: [], active: null, selected: new Set() });
    await this.load(false);
  }

  async search(query: string): Promise<void> {
    this.update({ query: query.trim(), ids: [], active: null, selected: new Set() });
    await this.load(false);
  }

  async loadMore(): Promise<void> {
    if (this.state.loading || this.state.ids.length >= this.state.total) return;
    await this.load(true);
  }

  select(selection: Set<string>): void {
    this.update({ selected: selection });
  }

  /** Opens a message and marks it read, as mail clients do after opening. */
  async open(id: string): Promise<void> {
    this.update({ active: id });
    const email = this.state.emails[id];
    if (email && !email.keywords['$seen']) await this.setKeyword([id], '$seen', true);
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
    if (query || !mailboxId) return [...ids];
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

  async setKeyword(ids: readonly string[] | undefined, keyword: string, on: boolean): Promise<void> {
    const targets = this.targets(ids);
    this.patchLocal(targets, (email) => {
      const keywords = Object.fromEntries(
        Object.entries(email.keywords).filter(([name]) => name !== keyword),
      );
      return { ...email, keywords: on ? { ...keywords, [keyword]: true as const } : keywords };
    });
    for (const id of targets) await this.sync.updateEmail(id, keywordPatch(keyword, on));
    await this.flush();
  }

  async toggleFlag(ids?: readonly string[]): Promise<void> {
    const targets = this.targets(ids);
    const allFlagged = targets.every((id) => this.state.emails[id]?.keywords['$flagged']);
    await this.setKeyword(targets, '$flagged', !allFlagged);
  }

  /** Moves messages out of the current list (archive, spam, trash, drag onto a folder). */
  async move(target: string, ids?: readonly string[]): Promise<void> {
    const targets = await this.withConversations(this.targets(ids));
    const removed = new Set(targets.filter((id) => !this.state.emails[id]?.mailboxIds[target]));
    for (const id of removed) {
      const email = this.state.emails[id];
      if (email) await this.sync.updateEmail(id, movePatch(email, target));
    }
    this.update({
      active: nextActive(this.state.ids, removed, this.state.active),
      ids: this.state.ids.filter((id) => !removed.has(id)),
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

  private async flush(): Promise<void> {
    try {
      const result = await this.sync.flush();
      this.update({ online: !result.offline, rejected: this.state.rejected + result.dropped });
      if (result.dropped > 0) await this.load(false);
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
    this.update({ rejected: 0 });
  }

  mailbox(role: Parameters<typeof mailboxByRole>[1]): Mailbox | undefined {
    return mailboxByRole(this.state.mailboxes, role);
  }
}
