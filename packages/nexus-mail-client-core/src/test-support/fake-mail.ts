// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/test-support/fake-mail.ts
// Responsibility:   Implements fake-mail.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type ChangesResponse,
  type Email,
  type GetResponse,
  type Identity,
  JmapNetworkError,
  type Mailbox,
  type PageRequest,
  type QueryResponse,
  type SetResponse,
} from '@nexus-mail/jmap-client';

export function mailbox(
  id: string,
  role: Mailbox['role'],
  name = id,
  parentId: string | null = null,
): Mailbox {
  return {
    id,
    name,
    parentId,
    role,
    sortOrder: 0,
    totalEmails: 0,
    unreadEmails: 0,
    totalThreads: 0,
    unreadThreads: 0,
    isSubscribed: true,
    myRights: {
      mayReadItems: true,
      mayAddItems: true,
      mayRemoveItems: true,
      maySetSeen: true,
      maySetKeywords: true,
      mayCreateChild: true,
      mayRename: true,
      mayDelete: true,
      maySubmit: true,
    },
  };
}

export function email(id: string, mailboxId: string, overrides: Partial<Email> = {}): Email {
  return {
    id,
    blobId: `b-${id}`,
    threadId: `t-${id}`,
    mailboxIds: { [mailboxId]: true },
    keywords: {},
    size: 100,
    receivedAt: '2026-09-30T08:00:00Z',
    messageId: [`<${id}@example.com>`],
    inReplyTo: null,
    references: null,
    sender: null,
    from: [{ name: 'Anna', email: 'anna@example.com' }],
    to: [{ name: 'Jan', email: 'jan@example.com' }],
    cc: null,
    bcc: null,
    replyTo: null,
    subject: `Temat ${id}`,
    sentAt: null,
    hasAttachment: false,
    preview: `Podgląd ${id}`,
    bodyValues: {},
    textBody: [],
    htmlBody: [],
    attachments: [],
    ...overrides,
  };
}

type Filter = PageRequest['filter'];

function matches(message: Email, filter: Filter): boolean {
  if (!filter) return true;
  if ('operator' in filter) {
    const results = filter.conditions.map((condition) => matches(message, condition));
    return filter.operator === 'AND'
      ? results.every(Boolean)
      : filter.operator === 'OR'
        ? results.some(Boolean)
        : !results.some(Boolean);
  }
  if (filter.inMailbox && !message.mailboxIds[filter.inMailbox]) return false;
  if (
    filter.text &&
    !`${message.subject ?? ''} ${message.preview}`.toLowerCase().includes(filter.text.toLowerCase())
  )
    return false;
  if (filter.from && !message.from?.some((person) => person.email.includes(filter.from ?? ''))) return false;
  if (filter.notKeyword && message.keywords[filter.notKeyword]) return false;
  if (filter.hasKeyword && !message.keywords[filter.hasKeyword]) return false;
  return true;
}

/** In-memory mail account implementing the JMAP operations used by the web client. */
export class FakeMailAccount {
  readonly accountId = 'a1';
  mailboxList: Mailbox[] = [
    mailbox('inbox', 'inbox', 'Odebrane'),
    mailbox('archive', 'archive', 'Archiwum'),
    mailbox('trash', 'trash', 'Kosz'),
    mailbox('drafts', 'drafts', 'Szkice'),
    mailbox('sent', 'sent', 'Wysłane'),
  ];
  messages = new Map<string, Email>();
  version = 0;
  offline = false;
  failWith: Error | null = null;
  pageRequests: PageRequest[] = [];
  delayPage: Promise<void> | null = null;
  /** When set, Email/set refuses every update with this error type. */
  refuse: string | null = null;

  private guard(): void {
    if (this.offline) throw new JmapNetworkError(new TypeError('fetch failed'));
    if (this.failWith) throw this.failWith;
  }

  add(...emails: Email[]): void {
    for (const message of emails) this.messages.set(message.id, message);
    this.version += 1;
  }

  mailboxes(): Promise<GetResponse<Mailbox>> {
    return Promise.resolve().then(() => {
      this.guard();
      return { accountId: 'a1', state: `m${this.version}`, list: this.mailboxList, notFound: [] };
    });
  }

  /** Folder operations; they change the list the next `mailboxes()` returns. */
  folderCalls: [string, ...unknown[]][] = [];
  refuseFolders: Error | null = null;

  private changeFolder(name: string, args: unknown[], change: () => void): Promise<void> {
    return Promise.resolve().then(() => {
      this.guard();
      if (this.refuseFolders) throw this.refuseFolders;
      this.folderCalls.push([name, ...args]);
      change();
      this.version += 1;
    });
  }

  async createMailbox(name: string, parentId: string | null): Promise<string> {
    const id = `new-${String(this.mailboxList.length)}`;
    await this.changeFolder('create', [name, parentId], () => {
      this.mailboxList = [...this.mailboxList, mailbox(id, null, name, parentId)];
    });
    return id;
  }

  renameMailbox(id: string, name: string): Promise<void> {
    return this.changeFolder('rename', [id, name], () => {
      this.mailboxList = this.mailboxList.map((entry) => (entry.id === id ? { ...entry, name } : entry));
    });
  }

  moveMailbox(id: string, parentId: string | null): Promise<void> {
    return this.changeFolder('move', [id, parentId], () => {
      this.mailboxList = this.mailboxList.map((entry) => (entry.id === id ? { ...entry, parentId } : entry));
    });
  }

  setSubscribed(id: string, subscribed: boolean): Promise<void> {
    return this.changeFolder('subscribe', [id, subscribed], () => {
      this.mailboxList = this.mailboxList.map((entry) =>
        entry.id === id ? { ...entry, isSubscribed: subscribed } : entry,
      );
    });
  }

  destroyMailbox(id: string, withMessages: boolean): Promise<void> {
    return this.changeFolder('destroy', [id, withMessages], () => {
      this.mailboxList = this.mailboxList.filter((entry) => entry.id !== id);
    });
  }

  queryIds(filter: Filter, limit: number): Promise<string[]> {
    return Promise.resolve().then(() => {
      this.guard();
      return [...this.messages.values()]
        .filter((message) => matches(message, filter))
        .slice(0, limit)
        .map((message) => message.id);
    });
  }

  mailboxChanges(sinceState: string): Promise<ChangesResponse> {
    return Promise.resolve({
      accountId: 'a1',
      oldState: sinceState,
      newState: `m${this.version}`,
      hasMoreChanges: false,
      created: [],
      updated: [],
      destroyed: [],
    });
  }

  async page(request: PageRequest): Promise<{ query: QueryResponse; emails: GetResponse<Email> }> {
    this.pageRequests.push(request);
    if (this.delayPage) await this.delayPage;
    this.guard();
    const all = [...this.messages.values()].filter((message) => matches(message, request.filter));
    const slice = all.slice(request.position ?? 0, (request.position ?? 0) + request.limit);
    return {
      query: {
        accountId: 'a1',
        queryState: 'q',
        canCalculateChanges: false,
        position: request.position ?? 0,
        ids: slice.map((message) => message.id),
        total: all.length,
      },
      emails: { accountId: 'a1', state: `e${this.version}`, list: slice, notFound: [] },
    };
  }

  emails(ids: readonly string[]): Promise<GetResponse<Email>> {
    return Promise.resolve({
      accountId: 'a1',
      state: `e${this.version}`,
      list: ids.map((id) => this.messages.get(id)).filter((message): message is Email => Boolean(message)),
      notFound: [],
    });
  }

  conversation(threadId: string): Promise<Email[]> {
    return Promise.resolve().then(() => {
      this.guard();
      return [...this.messages.values()].filter((message) => message.threadId === threadId);
    });
  }

  emailChanges(sinceState: string): Promise<ChangesResponse> {
    return Promise.resolve({
      accountId: 'a1',
      oldState: sinceState,
      newState: `e${this.version}`,
      hasMoreChanges: false,
      created: [],
      updated: [],
      destroyed: [],
    });
  }

  updateEmails(update: Record<string, Record<string, unknown>>): Promise<SetResponse<Email>> {
    return Promise.resolve().then(() => {
      this.guard();
      if (this.refuse) {
        const type = this.refuse;
        return {
          accountId: 'a1',
          oldState: null,
          newState: `e${this.version}`,
          created: null,
          updated: null,
          destroyed: null,
          notCreated: null,
          notUpdated: Object.fromEntries(Object.keys(update).map((id) => [id, { type }])),
          notDestroyed: null,
        };
      }
      for (const [id, patch] of Object.entries(update)) {
        const message = this.messages.get(id);
        if (!message) continue;
        const next = structuredClone(message) as unknown as Record<string, Record<string, unknown>>;
        for (const [pointer, value] of Object.entries(patch)) {
          const [member, key] = pointer.split('/') as [string, string];
          next[member] ??= {};
          if (value === null) Reflect.deleteProperty(next[member], key);
          else next[member][key] = value;
        }
        this.messages.set(id, next as unknown as Email);
      }
      this.version += 1;
      return {
        accountId: 'a1',
        oldState: null,
        newState: `e${this.version}`,
        created: null,
        updated: null,
        destroyed: null,
        notCreated: null,
        notUpdated: {},
        notDestroyed: null,
      };
    });
  }

  destroyEmails(ids: readonly string[]): Promise<SetResponse<Email>> {
    return Promise.resolve().then(() => {
      this.guard();
      for (const id of ids) this.messages.delete(id);
      this.version += 1;
      return {
        accountId: 'a1',
        oldState: null,
        newState: `e${this.version}`,
        created: null,
        updated: null,
        destroyed: [...ids],
        notCreated: null,
        notUpdated: null,
        notDestroyed: {},
      };
    });
  }

  identities(): Promise<GetResponse<Identity>> {
    return Promise.resolve({
      accountId: 'a1',
      state: 'i',
      list: [
        {
          id: 'i1',
          name: 'Jan',
          email: 'jan@example.com',
          replyTo: null,
          bcc: null,
          textSignature: '',
          htmlSignature: '',
          mayDelete: false,
        },
      ],
      notFound: [],
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
