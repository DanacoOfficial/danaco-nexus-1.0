// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/test-support/fake-stalwart.ts
// Responsibility:   Implements fake-stalwart.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type JunkEmailSummary, type MailboxAccount, StalwartError } from '@nexus-mail/stalwart-client';

interface FakeAccount {
  id: string;
  name: string;
  domainId: string;
  quotaBytes: number;
  /** Space the mail takes; a new account holds none (a test sets it to give a mailbox mail). */
  usedBytes: number;
  suspended: boolean;
  deletionBlocked: boolean;
  aliases: { name: string; domainId: string; enabled: boolean }[];
}

export interface FakeDkimKey {
  domain: string;
  selector: string;
  stage: string;
  algorithm: string;
  /** Public key as the server reports it (the `p=` value). */
  dnsPublicKey?: string;
}

export interface FakeQueued {
  id: string;
  returnPath: string;
  size: number;
  createdAt: string;
  nextRetry: string | null;
  recipients: Record<string, unknown>;
}

export interface FakeMessage {
  id: string;
  blobId: string;
  receivedAt: string;
  subject: string;
  mailboxIds: string[];
  keywords: string[];
  attachments: { blobId: string; name: string; type: string; size: number }[];
  /** Raw RFC 5322 text served as the blob of the message. */
  raw: string;
}

/** In-memory stand-in for the management operations the control plane uses. */
export class FakeStalwart {
  private sequence = 0;
  readonly domains = new Map<string, string>();
  readonly accounts = new Map<string, FakeAccount>();
  readonly dkim = new Map<string, FakeDkimKey>();
  readonly queue: FakeQueued[] = [];
  /** Messages by account id; report mailboxes and mailbox export read them. */
  readonly messages = new Map<string, FakeMessage[]>();
  readonly folders = new Map<string, Map<string, string>>();
  /** Attachment payloads by blob id. */
  readonly blobs = new Map<string, Buffer>();
  readonly lists = new Map<
    string,
    { name: string; domainId: string; recipients: string[]; description: string | null }
  >();
  readonly lookup = new Map<string, Set<string>>();
  reloads = 0;
  failNext: StalwartError | null = null;

  private id(prefix: string): string {
    this.sequence += 1;
    return `${prefix}${this.sequence}`;
  }

  private check(): void {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
  }

  async domainId(domain: string): Promise<string> {
    this.check();
    const id = this.domains.get(domain);
    if (!id) throw new StalwartError(`Mail server does not serve the domain ${domain}`, 'notFound', 404);
    return id;
  }

  async listDomains(): Promise<{ id: string; name: string; enabled: boolean }[]> {
    this.check();
    return [...this.domains].map(([name, id]) => ({ id, name, enabled: true }));
  }

  async createDomain(name: string): Promise<string> {
    this.check();
    const id = this.id('d');
    this.domains.set(name, id);
    return id;
  }

  async deleteDomain(name: string): Promise<void> {
    this.check();
    this.domains.delete(name);
  }

  async createDkimKey(input: {
    domain: string;
    selector: string;
    algorithm: string;
    stage: string;
  }): Promise<string> {
    this.check();
    await this.domainId(input.domain);
    const id = this.id('k');
    this.dkim.set(id, {
      domain: input.domain,
      selector: input.selector,
      stage: input.stage,
      algorithm: input.algorithm,
    });
    return id;
  }

  async listDkimKeys(
    domain: string,
  ): Promise<{ id: string; selector: string; stage: string; algorithm: string; dnsPublicKey: string }[]> {
    this.check();
    return [...this.dkim]
      .filter(([, key]) => key.domain === domain)
      .map(([id, key]) => ({
        id,
        selector: key.selector,
        stage: key.stage,
        algorithm: key.algorithm,
        dnsPublicKey: key.dnsPublicKey ?? '',
      }));
  }

  async setDkimStage(id: string, stage: string): Promise<void> {
    this.check();
    const key = this.dkim.get(id);
    if (key) key.stage = stage;
  }

  async deleteDkimKey(id: string): Promise<void> {
    this.check();
    this.dkim.delete(id);
  }

  async createUser(input: { name: string; domain: string }): Promise<string> {
    this.check();
    const domainId = await this.domainId(input.domain);
    const id = this.id('a');
    this.accounts.set(id, {
      id,
      name: input.name,
      domainId,
      quotaBytes: 0,
      usedBytes: 0,
      suspended: false,
      deletionBlocked: false,
      aliases: [],
    });
    return id;
  }

  async findAccount(name: string, domain: string): Promise<MailboxAccount | null> {
    const domainId = await this.domainId(domain);
    const found = [...this.accounts.values()].find(
      (account) => account.name === name && account.domainId === domainId,
    );
    return found ? this.account(found.id) : null;
  }

  /** Group accounts backing shared mailboxes. */
  readonly groups = new Set<string>();
  /** Rights given on the folders of each account, per principal. */
  readonly shares = new Map<string, Map<string, string>>();

  async createGroup(input: { name: string; domain: string }): Promise<string> {
    const id = await this.createUser(input);
    this.groups.add(id);
    return id;
  }

  async shareFolders(accountId: string, principalId: string, rights: string | null): Promise<number> {
    this.check();
    const shares = this.shares.get(accountId) ?? new Map<string, string>();
    if (rights === null) shares.delete(principalId);
    else shares.set(principalId, rights);
    this.shares.set(accountId, shares);
    return 3;
  }

  async account(id: string): Promise<MailboxAccount | null> {
    this.check();
    const account = this.accounts.get(id);
    if (!account) return null;
    const domain = [...this.domains].find(([, domainId]) => domainId === account.domainId)?.[0] ?? '';
    return {
      id,
      name: account.name,
      domainId: account.domainId,
      emailAddress: `${account.name}@${domain}`,
      usedBytes: account.usedBytes,
      quotaBytes: account.quotaBytes,
      suspended: account.suspended,
      deletionBlocked: account.deletionBlocked,
      aliases: account.aliases,
    };
  }

  private requireAccount(id: string): FakeAccount {
    const account = this.accounts.get(id);
    if (!account) throw new StalwartError('Could not update x:Account', 'notFound', 404);
    return account;
  }

  async setRestrictions(id: string, restrictions: { suspended: boolean; legalHold: boolean }): Promise<void> {
    this.check();
    const account = this.requireAccount(id);
    account.suspended = restrictions.suspended;
    account.deletionBlocked = restrictions.suspended || restrictions.legalHold;
  }

  /** Accounts the snooze job asked to wake, with the messages the double reports as moved. */
  readonly snoozeWakes: { accountId: string; now: Date }[] = [];
  snoozeWoken = 0;

  async wakeSnoozedEmails(accountId: string, now: Date): Promise<number> {
    this.check();
    this.snoozeWakes.push({ accountId, now });
    return this.snoozeWoken;
  }

  /** Last value of the global automatic emptying of Trash; `undefined` until the control plane sets it. */
  trashExpungeAfter: number | null | undefined;

  async setTrashExpungeAfter(milliseconds: number | null): Promise<void> {
    this.check();
    this.trashExpungeAfter = milliseconds;
  }

  async setAliases(id: string, aliases: readonly { name: string; domain: string }[]): Promise<void> {
    this.check();
    const account = this.requireAccount(id);
    const entries = [];
    for (const alias of aliases)
      entries.push({ name: alias.name, domainId: await this.domainId(alias.domain), enabled: true });
    account.aliases = entries;
  }

  async deleteAccount(id: string): Promise<void> {
    this.check();
    this.accounts.delete(id);
  }

  async addLookupKey(namespace: string, key: string): Promise<void> {
    this.check();
    const set = this.lookup.get(namespace) ?? new Set<string>();
    set.add(key);
    this.lookup.set(namespace, set);
  }

  async removeLookupKey(namespace: string, key: string): Promise<void> {
    this.check();
    this.lookup.get(namespace)?.delete(key);
  }

  async reloadLookupStores(): Promise<void> {
    this.check();
    this.reloads += 1;
  }

  async query(type: string, filter: Record<string, unknown>): Promise<Record<string, unknown>[]> {
    this.check();
    if (type !== 'x:MailingList') throw new Error(`FakeStalwart.query does not support ${type}`);
    return [...this.lists]
      .filter(([, list]) => filter['domainId'] === undefined || list.domainId === filter['domainId'])
      .map(([id, list]) => ({
        id,
        name: list.name,
        domainId: list.domainId,
        recipients: Object.fromEntries(list.recipients.map((recipient) => [recipient, true])),
        description: list.description,
      }));
  }

  async createMailingList(
    name: string,
    domain: string,
    recipients: readonly string[],
    description?: string,
  ): Promise<string> {
    this.check();
    const id = this.id('l');
    this.lists.set(id, {
      name,
      domainId: await this.domainId(domain),
      recipients: [...recipients],
      description: description ?? null,
    });
    return id;
  }

  async setMailingListRecipients(id: string, recipients: readonly string[]): Promise<void> {
    this.check();
    const list = this.lists.get(id);
    if (list) list.recipients = [...recipients];
  }

  async deleteMailingList(id: string): Promise<void> {
    this.check();
    this.lists.delete(id);
  }

  /** Received-at times of the messages of each account. */
  readonly emails = new Map<string, Date[]>();

  async destroyEmailsBefore(accountId: string, before: Date): Promise<number> {
    this.check();
    const all = this.emails.get(accountId) ?? [];
    const kept = all.filter((at) => at >= before);
    this.emails.set(accountId, kept);
    return all.length - kept.length;
  }

  /** Junk folder of each account; released messages move to `inbox`. */
  readonly junk = new Map<string, JunkEmailSummary[]>();
  readonly inbox = new Map<string, string[]>();

  async listJunkEmails(accountId: string, limit: number): Promise<JunkEmailSummary[]> {
    this.check();
    return (this.junk.get(accountId) ?? []).slice(0, limit);
  }

  private takeJunk(accountId: string, emailId: string): void {
    const messages = this.junk.get(accountId) ?? [];
    if (!messages.some((message) => message.id === emailId)) {
      throw new StalwartError(`Message ${emailId} is not in quarantine`, 'notFound', 404);
    }
    this.junk.set(
      accountId,
      messages.filter((message) => message.id !== emailId),
    );
  }

  async releaseJunkEmail(accountId: string, emailId: string): Promise<void> {
    this.check();
    this.takeJunk(accountId, emailId);
    this.inbox.set(accountId, [...(this.inbox.get(accountId) ?? []), emailId]);
  }

  async destroyJunkEmail(accountId: string, emailId: string): Promise<void> {
    this.check();
    this.takeJunk(accountId, emailId);
  }

  async queuedMessages(): Promise<FakeQueued[]> {
    this.check();
    return [...this.queue];
  }

  async cancelQueuedMessage(id: string): Promise<void> {
    this.check();
    const index = this.queue.findIndex((message) => message.id === id);
    if (index >= 0) this.queue.splice(index, 1);
  }

  async attachedEmailsWithout(accountId: string, keyword: string, limit: number): Promise<FakeMessage[]> {
    this.check();
    return (this.messages.get(accountId) ?? [])
      .filter((message) => message.attachments.length > 0 && !message.keywords.includes(keyword))
      .slice(0, limit);
  }

  async addKeyword(accountId: string, emailIds: readonly string[], keyword: string): Promise<void> {
    this.check();
    for (const message of this.messages.get(accountId) ?? []) {
      if (emailIds.includes(message.id) && !message.keywords.includes(keyword))
        message.keywords.push(keyword);
    }
  }

  async downloadBlob(_accountId: string, blob: { blobId: string }, maxBytes: number): Promise<Buffer> {
    this.check();
    const data = this.blobs.get(blob.blobId);
    if (!data) throw new StalwartError('Blob not found', 'http', 502);
    if (data.length > maxBytes) throw new StalwartError('Blob too large', 'tooLarge', 413);
    return data;
  }

  async folderPaths(accountId: string): Promise<Map<string, string>> {
    this.check();
    return this.folders.get(accountId) ?? new Map<string, string>();
  }

  async emailPage(
    accountId: string,
    position: number,
    limit: number,
  ): Promise<{
    emails: { id: string; blobId: string; receivedAt: string; mailboxIds: string[]; keywords: string[] }[];
    total: number;
  }> {
    this.check();
    const all = this.messages.get(accountId) ?? [];
    return { emails: all.slice(position, position + limit), total: all.length };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
