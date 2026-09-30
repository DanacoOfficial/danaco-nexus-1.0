import { type JunkEmailSummary, type MailboxAccount, StalwartError } from '@nexus-mail/stalwart-client';

interface FakeAccount {
  id: string;
  name: string;
  domainId: string;
  quotaBytes: number;
  suspended: boolean;
  aliases: { name: string; domainId: string; enabled: boolean }[];
}

/** In-memory stand-in for the management operations the control plane uses. */
export class FakeStalwart {
  private sequence = 0;
  readonly domains = new Map<string, string>();
  readonly accounts = new Map<string, FakeAccount>();
  readonly dkim = new Map<string, { domain: string; selector: string; stage: string; algorithm: string }>();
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

  async setDkimStage(id: string, stage: string): Promise<void> {
    this.check();
    const key = this.dkim.get(id);
    if (key) key.stage = stage;
  }

  async deleteDkimKey(id: string): Promise<void> {
    this.check();
    this.dkim.delete(id);
  }

  async createUser(input: { name: string; domain: string; quotaBytes?: number }): Promise<string> {
    this.check();
    const domainId = await this.domainId(input.domain);
    const id = this.id('a');
    this.accounts.set(id, {
      id,
      name: input.name,
      domainId,
      quotaBytes: input.quotaBytes ?? 0,
      suspended: false,
      aliases: [],
    });
    return id;
  }

  /** Group accounts backing shared mailboxes. */
  readonly groups = new Set<string>();
  /** Rights given on the folders of each account, per principal. */
  readonly shares = new Map<string, Map<string, string>>();

  async createGroup(input: { name: string; domain: string; quotaBytes?: number }): Promise<string> {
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
      usedBytes: 1024,
      quotaBytes: account.quotaBytes,
      suspended: account.suspended,
      aliases: account.aliases,
    };
  }

  private requireAccount(id: string): FakeAccount {
    const account = this.accounts.get(id);
    if (!account) throw new StalwartError('Could not update x:Account', 'notFound', 404);
    return account;
  }

  async setQuota(id: string, quotaBytes: number): Promise<void> {
    this.check();
    this.requireAccount(id).quotaBytes = quotaBytes;
  }

  async suspend(id: string): Promise<void> {
    this.check();
    this.requireAccount(id).suspended = true;
  }

  async resume(id: string): Promise<void> {
    this.check();
    this.requireAccount(id).suspended = false;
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
}
