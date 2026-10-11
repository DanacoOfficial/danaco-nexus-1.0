import type { MethodResponse, StalwartAuth, StalwartTransportOptions } from './transport.js';
import { MAIL_CAPABILITIES, StalwartError, StalwartTransport } from './transport.js';

export type StalwartObject = Record<string, unknown> & { id?: string };

/** Permissions withdrawn from a suspended mailbox: no sending, no receiving, no content changes. */
export const SUSPENDED_PERMISSIONS = [
  'emailSend',
  'emailReceive',
  'calendarAlarmsSend',
  'calendarSchedulingSend',
  'imapAppend',
  'imapCopy',
  'imapMove',
  'imapCreate',
  'imapDelete',
  'imapExpunge',
  'imapRename',
  'jmapEmailCreate',
  'jmapEmailDestroy',
  'jmapEmailImport',
  'jmapEmailCopy',
  'jmapEmailSubmissionCreate',
  'jmapMailboxCreate',
  'jmapMailboxUpdate',
  'jmapMailboxDestroy',
  'pop3Dele',
] as const;

/** Permissions withdrawn under legal hold: the account's owner can read and receive, but not destroy. */
export const LEGAL_HOLD_PERMISSIONS = [
  'jmapEmailDestroy',
  'jmapMailboxDestroy',
  'imapDelete',
  'imapExpunge',
  'pop3Dele',
] as const;

export interface MailboxAccount {
  id: string;
  name: string;
  domainId: string;
  emailAddress: string;
  usedBytes: number;
  quotaBytes: number;
  suspended: boolean;
  /** The destroy permissions of {@link LEGAL_HOLD_PERMISSIONS} are withdrawn. */
  deletionBlocked: boolean;
  aliases: { name: string; domainId: string; enabled: boolean }[];
}

/** Prefix of the throttles that {@link StalwartAdminClient.applySendingLimits} owns. */
export const SENDING_LIMIT_PREFIX = 'Nexus Mail limit: ';

/** Sending limits of one organization or mailbox; `null` keeps the platform default of that limit. */
export interface SendingLimitRule {
  label: string;
  /** Stalwart expression selecting the senders the rule covers. */
  condition: string;
  dailyRecipients: number | null;
  maxMessageBytes: number | null;
  maxRecipients: number | null;
}

export interface CreateUserInput {
  name: string;
  domain: string;
  /** Omitted for accounts that authenticate only through the OIDC directory or app passwords. */
  password?: string;
  quotaBytes?: number;
  description?: string;
  locale?: string;
  timeZone?: string;
  admin?: boolean;
}

export interface CreateGroupInput {
  name: string;
  domain: string;
  description?: string;
  quotaBytes?: number;
}

export interface DkimKeyInput {
  domain: string;
  selector: string;
  algorithm: 'rsa-sha256' | 'ed25519-sha256';
  privateKeyPem: string;
  stage: 'active' | 'pending' | 'retiring' | 'retired';
}

export interface QueuedMessageSummary {
  id: string;
  returnPath: string;
  size: number;
  createdAt: string;
  nextRetry: string | null;
  recipients: Record<string, unknown>;
}

const ACCOUNT_PROPERTIES = [
  'name',
  'domainId',
  'emailAddress',
  'usedDiskQuota',
  'quotas',
  'permissions',
  'aliases',
];

function set(values: readonly string[]): Record<string, true> {
  return Object.fromEntries(values.map((value) => [value, true]));
}

function objectList<T>(values: readonly T[]): Record<string, T> {
  return Object.fromEntries(values.map((value, index) => [String(index), value]));
}

/** Reads a scalar field of a server object as text; objects and missing values become an empty string. */
function text(value: unknown): string {
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Name of the folder the clients move snoozed messages to (`SNOOZED_FOLDER` of the webmail). */
export const SNOOZED_FOLDER = 'Snoozed';

const SNOOZE_TIME = /^\$snooze-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})Z$/i;

/** Keywords the clients set on a snoozed message: `$snoozed` and `$snooze-RRRRMMDDTGGMMZ`; case does not matter. */
export function isSnoozeKeyword(keyword: string): boolean {
  return keyword.toLowerCase() === '$snoozed' || SNOOZE_TIME.test(keyword);
}

/** Earliest wake-up time among the `$snooze-…` keywords, or null when the message has none. */
export function snoozeWakeTime(keywords: readonly string[]): Date | null {
  const times: number[] = [];
  for (const keyword of keywords) {
    const match = SNOOZE_TIME.exec(keyword);
    if (!match) continue;
    const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
      number,
      number,
      number,
      number,
      number,
    ];
    times.push(Date.UTC(year, month - 1, day, hour, minute));
  }
  return times.length === 0 ? null : new Date(Math.min(...times));
}

function writeError(error: unknown, prefix: string): StalwartError {
  const details = asRecord(error);
  const type = typeof details['type'] === 'string' ? details['type'] : 'serverFail';
  const properties = Array.isArray(details['properties']) ? details['properties'].map(String) : [];
  const description = typeof details['description'] === 'string' ? details['description'] : type;
  const status =
    type === 'primaryKeyViolation' || type === 'alreadyExists' ? 409 : type === 'notFound' ? 404 : 422;
  const suffix = properties.length > 0 ? ` (fields: ${properties.join(', ')})` : '';
  return new StalwartError(`${prefix}: ${description}${suffix}`, type, status, false, properties);
}

export function toMailboxAccount(record: StalwartObject): MailboxAccount {
  const permissions = asRecord(record['permissions']);
  const disabled = asRecord(permissions['disabledPermissions']);
  const quotas = asRecord(record['quotas']);
  const aliases = Object.values(asRecord(record['aliases'])).map((alias) => {
    const entry = asRecord(alias);
    return {
      name: text(entry['name']),
      domainId: text(entry['domainId']),
      enabled: entry['enabled'] !== false,
    };
  });
  return {
    id: text(record.id),
    name: text(record['name']),
    domainId: text(record['domainId']),
    emailAddress: text(record['emailAddress']),
    usedBytes: Number(record['usedDiskQuota'] ?? 0),
    quotaBytes: Number(quotas['maxDiskQuota'] ?? 0),
    suspended: disabled['emailSend'] === true,
    deletionBlocked: LEGAL_HOLD_PERMISSIONS.every((permission) => disabled[permission] === true),
    aliases,
  };
}

/** Typed operations on the Stalwart management API used by the control plane and the integration tests. */
export class StalwartAdminClient {
  readonly transport: StalwartTransport;
  private readonly domainIds = new Map<string, string>();

  constructor(options: StalwartTransportOptions | StalwartTransport) {
    this.transport = options instanceof StalwartTransport ? options : new StalwartTransport(options);
  }

  private static response(responses: MethodResponse[], method: string): Record<string, unknown> {
    const found = responses.find(([name]) => name === method);
    if (!found) throw new StalwartError(`Mail server did not answer ${method}`, 'protocol');
    return found[1];
  }

  async invoke(
    method: string,
    args: Record<string, unknown>,
    auth?: StalwartAuth,
  ): Promise<Record<string, unknown>> {
    return StalwartAdminClient.response(await this.transport.call([[method, args]], auth), method);
  }

  async create(type: string, object: Record<string, unknown>, auth?: StalwartAuth): Promise<StalwartObject> {
    const result = await this.invoke(`${type}/set`, { create: { new: object } }, auth);
    const failure = asRecord(result['notCreated'])['new'];
    if (failure !== undefined) throw writeError(failure, `Could not create ${type}`);
    const created = asRecord(asRecord(result['created'])['new']);
    if (typeof created['id'] !== 'string')
      throw new StalwartError(`Mail server returned no id for ${type}`, 'protocol');
    return created;
  }

  async update(type: string, id: string, patch: Record<string, unknown>): Promise<void> {
    const result = await this.invoke(`${type}/set`, { update: { [id]: patch } });
    const failure = asRecord(result['notUpdated'])[id];
    if (failure !== undefined) throw writeError(failure, `Could not update ${type} ${id}`);
  }

  /** Destroys objects; objects that no longer exist are not an error, so the call is idempotent. */
  async destroy(type: string, ids: readonly string[], auth?: StalwartAuth): Promise<void> {
    if (ids.length === 0) return;
    const result = await this.invoke(`${type}/set`, { destroy: ids }, auth);
    for (const [id, failure] of Object.entries(asRecord(result['notDestroyed']))) {
      if (asRecord(failure)['type'] === 'notFound') continue;
      throw writeError(failure, `Could not delete ${type} ${id}`);
    }
  }

  async get(
    type: string,
    ids: readonly string[] | null,
    properties?: readonly string[],
  ): Promise<StalwartObject[]> {
    const args: Record<string, unknown> = { ids };
    if (properties) args['properties'] = properties;
    const result = await this.invoke(`${type}/get`, args);
    return (Array.isArray(result['list']) ? result['list'] : []).map(
      (entry) => asRecord(entry) as StalwartObject,
    );
  }

  async query(
    type: string,
    filter: Record<string, unknown>,
    properties?: readonly string[],
  ): Promise<StalwartObject[]> {
    const ids = (await this.invoke(`${type}/query`, { filter }))['ids'];
    if (!Array.isArray(ids) || ids.length === 0) return [];
    return this.get(type, ids.map(String), properties);
  }

  async singleton(type: string): Promise<StalwartObject> {
    const [record] = await this.get(type, ['singleton']);
    if (!record) throw new StalwartError(`Mail server has no ${type} settings`, 'notFound', 404);
    return record;
  }

  // Domains

  async domainId(domain: string): Promise<string> {
    const name = domain.trim().toLowerCase();
    const cached = this.domainIds.get(name);
    if (cached) return cached;
    const match = (await this.query('x:Domain', { name }, ['name'])).find(
      (record) => record['name'] === name,
    );
    if (!match?.id) throw new StalwartError(`Mail server does not serve the domain ${name}`, 'notFound', 404);
    this.domainIds.set(name, match.id);
    return match.id;
  }

  async listDomains(): Promise<{ id: string; name: string; enabled: boolean }[]> {
    const records = await this.get('x:Domain', null, ['name', 'isEnabled']);
    return records.map((record) => ({
      id: String(record.id),
      name: String(record['name']),
      enabled: record['isEnabled'] !== false,
    }));
  }

  /** Creates a customer or system domain whose DNS, DKIM and certificates the control plane manages. */
  async createDomain(
    name: string,
    options: { directoryId?: string | null; reportAddress?: string | null } = {},
  ): Promise<string> {
    const created = await this.create('x:Domain', {
      name,
      isEnabled: true,
      allowRelaying: false,
      catchAllAddress: null,
      reportAddressUri: options.reportAddress ? `mailto:${options.reportAddress}` : null,
      subAddressing: { '@type': 'Enabled' },
      dnsManagement: { '@type': 'Manual' },
      dkimManagement: { '@type': 'Manual' },
      certificateManagement: { '@type': 'Manual' },
      directoryId: options.directoryId ?? null,
    });
    const id = String(created.id);
    this.domainIds.set(name, id);
    return id;
  }

  async deleteDomain(name: string): Promise<void> {
    const id = await this.domainId(name);
    await this.destroy('x:Domain', [id]);
    this.domainIds.delete(name);
  }

  // Accounts

  async createUser(input: CreateUserInput): Promise<string> {
    const object: Record<string, unknown> = {
      '@type': 'User',
      name: input.name,
      domainId: await this.domainId(input.domain),
      credentials: input.password ? objectList([{ '@type': 'Password', secret: input.password }]) : {},
      memberGroupIds: {},
      roles: { '@type': input.admin ? 'Admin' : 'User' },
      permissions: { '@type': 'Inherit' },
      quotas: input.quotaBytes && input.quotaBytes > 0 ? { maxDiskQuota: input.quotaBytes } : {},
      aliases: {},
      encryptionAtRest: { '@type': 'Disabled' },
      locale: input.locale ?? 'pl-PL',
      timeZone: input.timeZone ?? 'Europe/Warsaw',
    };
    if (input.description) object['description'] = input.description.slice(0, 200);
    return String((await this.create('x:Account', object)).id);
  }

  /** Group accounts back shared mailboxes: members get access through ACLs, not through a password. */
  async createGroup(input: CreateGroupInput): Promise<string> {
    const object: Record<string, unknown> = {
      '@type': 'Group',
      name: input.name,
      domainId: await this.domainId(input.domain),
      roles: { '@type': 'Default' },
      permissions: { '@type': 'Inherit' },
      quotas: input.quotaBytes && input.quotaBytes > 0 ? { maxDiskQuota: input.quotaBytes } : {},
      aliases: {},
      locale: 'pl-PL',
    };
    if (input.description) object['description'] = input.description.slice(0, 200);
    return String((await this.create('x:Account', object)).id);
  }

  async setGroupMembers(userId: string, groupIds: readonly string[]): Promise<void> {
    await this.update('x:Account', userId, { memberGroupIds: set(groupIds) });
  }

  async account(id: string): Promise<MailboxAccount | null> {
    const [record] = await this.get('x:Account', [id], ACCOUNT_PROPERTIES);
    return record ? toMailboxAccount(record) : null;
  }

  async findAccount(name: string, domain: string): Promise<MailboxAccount | null> {
    const domainId = await this.domainId(domain);
    const match = (await this.query('x:Account', { name, domainId }, ACCOUNT_PROPERTIES)).find(
      (record) =>
        String(record['name']).toLowerCase() === name.toLowerCase() &&
        String(record['domainId']) === domainId,
    );
    return match ? toMailboxAccount(match) : null;
  }

  async setQuota(id: string, quotaBytes: number): Promise<void> {
    await this.update('x:Account', id, { quotas: quotaBytes > 0 ? { maxDiskQuota: quotaBytes } : {} });
  }

  async setPassword(id: string, password: string): Promise<void> {
    await this.update('x:Account', id, {
      credentials: objectList([{ '@type': 'Password', secret: password }]),
    });
  }

  async setAliases(
    id: string,
    aliases: readonly { name: string; domain: string; description?: string }[],
  ): Promise<void> {
    const entries = [];
    for (const alias of aliases) {
      entries.push({
        name: alias.name,
        domainId: await this.domainId(alias.domain),
        enabled: true,
        description: alias.description ?? null,
      });
    }
    await this.update('x:Account', id, { aliases: objectList(entries) });
  }

  async suspend(id: string): Promise<void> {
    await this.update('x:Account', id, {
      permissions: {
        '@type': 'Merge',
        enabledPermissions: {},
        disabledPermissions: set(SUSPENDED_PERMISSIONS),
      },
    });
  }

  async resume(id: string): Promise<void> {
    await this.update('x:Account', id, { permissions: { '@type': 'Inherit' } });
  }

  /**
   * Sets the withdrawn permissions to exactly what suspension and legal hold require together, so
   * lifting one never lifts the other.
   */
  async setRestrictions(id: string, restrictions: { suspended: boolean; legalHold: boolean }): Promise<void> {
    const withdrawn = [
      ...(restrictions.suspended ? SUSPENDED_PERMISSIONS : []),
      ...(restrictions.legalHold ? LEGAL_HOLD_PERMISSIONS : []),
    ];
    if (withdrawn.length === 0) return this.resume(id);
    await this.update('x:Account', id, {
      permissions: { '@type': 'Merge', enabledPermissions: {}, disabledPermissions: set(withdrawn) },
    });
  }

  /**
   * Sets after how many milliseconds the server empties Trash and Junk Mail by itself, or switches that off
   * (`null`). It is the global `DataRetention.expungeTrashAfter` of Stalwart 0.16, not a per-account setting.
   */
  async setTrashExpungeAfter(milliseconds: number | null): Promise<void> {
    await this.update('x:DataRetention', 'singleton', { expungeTrashAfter: milliseconds });
  }

  async deleteAccount(id: string): Promise<void> {
    await this.destroy('x:Account', [id]);
  }

  // Distribution lists

  async createMailingList(
    name: string,
    domain: string,
    recipients: readonly string[],
    description?: string,
  ): Promise<string> {
    const created = await this.create('x:MailingList', {
      name,
      domainId: await this.domainId(domain),
      recipients: set(recipients),
      aliases: {},
      description: description ?? null,
    });
    return String(created.id);
  }

  async setMailingListRecipients(id: string, recipients: readonly string[]): Promise<void> {
    await this.update('x:MailingList', id, { recipients: set(recipients) });
  }

  async deleteMailingList(id: string): Promise<void> {
    await this.destroy('x:MailingList', [id]);
  }

  // App passwords are created by the account itself; the administrator can list and revoke them.

  async createAppPassword(
    login: { username: string; password: string } | { token: string },
    description: string,
  ): Promise<{ id: string; secret: string }> {
    const auth: StalwartAuth =
      'token' in login ? { type: 'bearer', token: login.token } : { type: 'basic', ...login };
    const created = await this.create(
      'x:AppPassword',
      { description: description.slice(0, 100), permissions: { '@type': 'Inherit' }, allowedIps: {} },
      auth,
    );
    if (typeof created['secret'] !== 'string' || created['secret'].length === 0) {
      throw new StalwartError('Mail server did not return the app password', 'protocol');
    }
    return { id: String(created.id), secret: created['secret'] };
  }

  async revokeAppPassword(
    login: { username: string; password: string } | { token: string },
    id: string,
  ): Promise<void> {
    const auth: StalwartAuth =
      'token' in login ? { type: 'bearer', token: login.token } : { type: 'basic', ...login };
    await this.destroy('x:AppPassword', [id], auth);
  }

  // Sending limits of organizations and mailboxes

  /**
   * Enforces the given limits next to the platform defaults: daily recipients as throttles owned by
   * this method (found by description), message size and recipients per message as extra rules of the
   * plan's expressions. Rules are tried in order, so a mailbox rule precedes its organization's.
   */
  async applySendingLimits(rules: readonly SendingLimitRule[]): Promise<void> {
    const throttles = await this.get('x:MtaInboundThrottle', null, ['description']);
    await this.destroy(
      'x:MtaInboundThrottle',
      throttles
        .filter((throttle) => text(throttle['description']).startsWith(SENDING_LIMIT_PREFIX))
        .map((throttle) => String(throttle.id)),
    );
    for (const rule of rules) {
      if (rule.dailyRecipients === null) continue;
      await this.create('x:MtaInboundThrottle', {
        description: `${SENDING_LIMIT_PREFIX}${rule.label}, ${rule.dailyRecipients} recipients per day`,
        enable: true,
        // No key: all senders matching the rule share one counter, which is the limit of an organization.
        key: {},
        match: { else: `${rule.condition} && !is_empty(rcpt)` },
        rate: { count: rule.dailyRecipients, period: 24 * 60 * 60 * 1000 },
      });
    }
    await this.overrideExpression(
      'x:MtaStageRcpt',
      'maxRecipients',
      rules.flatMap((rule): [string, string][] =>
        rule.maxRecipients === null ? [] : [[rule.condition, String(rule.maxRecipients)]],
      ),
    );
    await this.overrideExpression(
      'x:MtaStageData',
      'maxMessageSize',
      rules.flatMap((rule): [string, string][] =>
        rule.maxMessageBytes === null ? [] : [[rule.condition, String(rule.maxMessageBytes)]],
      ),
    );
  }

  /** Keeps the platform default (`else`) of a singleton's expression and replaces its conditional rules. */
  private async overrideExpression(
    type: string,
    property: string,
    rules: readonly [condition: string, value: string][],
  ): Promise<void> {
    const record = await this.singleton(type);
    const fallback = asRecord(record[property])['else'];
    if (typeof fallback !== 'string')
      throw new StalwartError(`Mail server has no default for ${type}.${property}`, 'protocol');
    const match = Object.fromEntries(
      rules.map(([condition, value], index) => [String(index), { if: condition, then: value }]),
    );
    await this.update(type, record.id ?? 'singleton', { [property]: { else: fallback, match } });
  }

  // Lookup lists (new-account throttling, blocklists)

  async lookupKeys(namespace: string): Promise<{ id: string; key: string }[]> {
    const records = await this.query('x:MemoryLookupKey', { namespace }, ['namespace', 'key']);
    return records
      .filter((record) => record['namespace'] === namespace)
      .map((record) => ({ id: String(record.id), key: String(record['key']) }));
  }

  async addLookupKey(namespace: string, key: string): Promise<void> {
    if ((await this.lookupKeys(namespace)).some((entry) => entry.key === key)) return;
    try {
      await this.create('x:MemoryLookupKey', { namespace, key, isGlobPattern: false });
    } catch (error) {
      if (!(error instanceof StalwartError && error.isAlreadyExists)) throw error;
    }
  }

  async removeLookupKey(namespace: string, key: string): Promise<void> {
    const ids = (await this.lookupKeys(namespace))
      .filter((entry) => entry.key === key)
      .map((entry) => entry.id);
    await this.destroy('x:MemoryLookupKey', ids);
  }

  /** Lookup list changes take effect only after the stores are reloaded. */
  async reloadLookupStores(): Promise<void> {
    await this.create('x:Action', { '@type': 'ReloadLookupStores' });
  }

  async reloadSettings(): Promise<void> {
    await this.create('x:Action', { '@type': 'ReloadSettings' });
  }

  async reloadCertificates(): Promise<void> {
    await this.create('x:Action', { '@type': 'ReloadTlsCertificates' });
  }

  // DKIM

  async listDkimKeys(
    domain: string,
  ): Promise<{ id: string; selector: string; stage: string; algorithm: string; dnsPublicKey: string }[]> {
    const domainId = await this.domainId(domain);
    const records = await this.query('x:DkimSignature', { domainId }, [
      '@type',
      'selector',
      'stage',
      'domainId',
      'publicKey',
    ]);
    return records
      .filter((record) => String(record['domainId']) === domainId)
      .map((record) => ({
        id: String(record.id),
        selector: String(record['selector']),
        stage: String(record['stage']),
        algorithm: record['@type'] === 'Dkim1RsaSha256' ? 'rsa-sha256' : 'ed25519-sha256',
        dnsPublicKey: text(record['publicKey']),
      }));
  }

  async createDkimKey(input: DkimKeyInput): Promise<string> {
    const created = await this.create('x:DkimSignature', {
      '@type': input.algorithm === 'rsa-sha256' ? 'Dkim1RsaSha256' : 'Dkim1Ed25519Sha256',
      selector: input.selector,
      domainId: await this.domainId(input.domain),
      stage: input.stage,
      privateKey: { '@type': 'Text', secret: input.privateKeyPem },
    });
    return String(created.id);
  }

  async setDkimStage(id: string, stage: DkimKeyInput['stage']): Promise<void> {
    await this.update('x:DkimSignature', id, { stage });
  }

  async deleteDkimKey(id: string): Promise<void> {
    await this.destroy('x:DkimSignature', [id]);
  }

  // Queue

  async queuedMessages(): Promise<QueuedMessageSummary[]> {
    const records = await this.query('x:QueuedMessage', {}, [
      'returnPath',
      'size',
      'createdAt',
      'nextRetry',
      'recipients',
    ]);
    return records.map((record) => ({
      id: String(record.id),
      returnPath: text(record['returnPath']),
      size: Number(record['size'] ?? 0),
      createdAt: text(record['createdAt']),
      nextRetry: typeof record['nextRetry'] === 'string' ? record['nextRetry'] : null,
      recipients: asRecord(record['recipients']),
    }));
  }

  async cancelQueuedMessage(id: string): Promise<void> {
    await this.destroy('x:QueuedMessage', [id]);
  }

  // Messages

  /**
   * Destroys every message of the account received before `before`, `batchSize` messages per
   * request, and returns how many were destroyed. Messages that vanished meanwhile are not an error;
   * a server that keeps answering with the same messages stops the loop with a protocol error.
   */
  async destroyEmailsBefore(accountId: string, before: Date, batchSize: number): Promise<number> {
    let destroyed = 0;
    let previous = '';
    for (;;) {
      const query = StalwartAdminClient.response(
        await this.transport.call(
          [['Email/query', { accountId, filter: { before: before.toISOString() }, limit: batchSize }]],
          undefined,
          MAIL_CAPABILITIES,
        ),
        'Email/query',
      );
      const ids = Array.isArray(query['ids']) ? query['ids'].map(String) : [];
      if (ids.length === 0) return destroyed;
      const batch = ids.join(',');
      if (batch === previous) {
        throw new StalwartError(`Mail server keeps returning the same messages of ${accountId}`, 'protocol');
      }
      previous = batch;
      const result = StalwartAdminClient.response(
        await this.transport.call([['Email/set', { accountId, destroy: ids }]], undefined, MAIL_CAPABILITIES),
        'Email/set',
      );
      const failures = Object.entries(asRecord(result['notDestroyed']));
      for (const [id, failure] of failures) {
        if (asRecord(failure)['type'] !== 'notFound') {
          throw writeError(failure, `Could not delete message ${id} of ${accountId}`);
        }
      }
      destroyed += ids.length - failures.length;
    }
  }

  /**
   * Returns to the Inbox, unread, the messages of the account's `Snoozed` folder whose wake-up time has passed,
   * and returns how many it moved. The time is in the message's keywords, in the format the clients write
   * (`$snooze-RRRRMMDDTGGMMZ`, UTC); `$snoozed` and the time keyword are removed. At most `limit` messages per call.
   */
  async wakeSnoozedEmails(accountId: string, now: Date, limit: number): Promise<number> {
    const folders = StalwartAdminClient.response(
      await this.mail([['Mailbox/get', { accountId, ids: null, properties: ['id', 'name', 'parentId'] }]]),
      'Mailbox/get',
    );
    const listed = (Array.isArray(folders['list']) ? folders['list'] : []).map(asRecord);
    const snoozed = listed.find(
      (folder) => !folder['parentId'] && text(folder['name']).toLowerCase() === SNOOZED_FOLDER.toLowerCase(),
    );
    const inbox = listed.length > 0 ? await this.roleMailbox(accountId, 'inbox') : null;
    if (!snoozed || inbox === null) return 0;
    const snoozedId = text(snoozed['id']);
    const responses = await this.mail([
      ['Email/query', { accountId, filter: { inMailbox: snoozedId }, limit }],
      [
        'Email/get',
        {
          accountId,
          '#ids': { resultOf: 'c0', name: 'Email/query', path: '/ids' },
          properties: ['id', 'keywords'],
        },
      ],
    ]);
    const update: Record<string, Record<string, unknown>> = {};
    for (const entry of asArray(StalwartAdminClient.response(responses, 'Email/get')['list'])) {
      const email = asRecord(entry);
      const keywords = Object.keys(asRecord(email['keywords']));
      const wake = snoozeWakeTime(keywords);
      if (wake === null || wake > now) continue;
      update[text(email['id'])] = {
        [`mailboxIds/${snoozedId}`]: null,
        [`mailboxIds/${inbox}`]: true,
        'keywords/$seen': null,
        ...Object.fromEntries(
          keywords.filter(isSnoozeKeyword).map((keyword) => [`keywords/${keyword}`, null]),
        ),
      };
    }
    if (Object.keys(update).length === 0) return 0;
    const result = StalwartAdminClient.response(
      await this.mail([['Email/set', { accountId, update }]]),
      'Email/set',
    );
    const failures = Object.entries(asRecord(result['notUpdated']));
    for (const [id, failure] of failures) {
      if (asRecord(failure)['type'] !== 'notFound') {
        throw writeError(failure, `Could not wake message ${id} of ${accountId}`);
      }
    }
    return Object.keys(update).length - failures.length;
  }

  // Report mailboxes and mailbox export

  /** Oldest messages of the account with an attachment and without `keyword`, attachments described only. */
  async attachedEmailsWithout(accountId: string, keyword: string, limit: number): Promise<AttachedEmail[]> {
    const responses = await this.mail([
      [
        'Email/query',
        {
          accountId,
          filter: { hasAttachment: true, notKeyword: keyword },
          sort: [{ property: 'receivedAt', isAscending: true }],
          limit,
        },
      ],
      [
        'Email/get',
        {
          accountId,
          '#ids': { resultOf: 'c0', name: 'Email/query', path: '/ids' },
          properties: ['id', 'receivedAt', 'subject', 'attachments'],
        },
      ],
    ]);
    const list = StalwartAdminClient.response(responses, 'Email/get')['list'];
    return (Array.isArray(list) ? list : []).map((entry) => {
      const email = asRecord(entry);
      const attachments = Array.isArray(email['attachments']) ? email['attachments'] : [];
      return {
        id: text(email['id']),
        receivedAt: text(email['receivedAt']),
        subject: text(email['subject']),
        attachments: attachments.map((part) => {
          const attachment = asRecord(part);
          return {
            blobId: text(attachment['blobId']),
            name: text(attachment['name']) || 'attachment',
            type: text(attachment['type']) || 'application/octet-stream',
            size: Number(attachment['size'] ?? 0),
          };
        }),
      };
    });
  }

  /** Sets a keyword on messages, which is how processed report messages are told apart from new ones. */
  async addKeyword(accountId: string, emailIds: readonly string[], keyword: string): Promise<void> {
    if (emailIds.length === 0) return;
    const update = Object.fromEntries(emailIds.map((id) => [id, { [`keywords/${keyword}`]: true }]));
    const result = StalwartAdminClient.response(
      await this.mail([['Email/set', { accountId, update }]]),
      'Email/set',
    );
    for (const [id, failure] of Object.entries(asRecord(result['notUpdated']))) {
      throw writeError(failure, `Could not mark message ${id} of ${accountId}`);
    }
  }

  async downloadBlob(
    accountId: string,
    blob: Pick<AttachedEmail['attachments'][number], 'blobId' | 'name' | 'type'>,
    maxBytes: number,
  ): Promise<Buffer> {
    return this.transport.download({ accountId, ...blob, maxBytes });
  }

  /** Folder names of the account by id, parents joined with `/`, for the export of a mailbox. */
  async folderPaths(accountId: string): Promise<Map<string, string>> {
    const result = StalwartAdminClient.response(
      await this.mail([['Mailbox/get', { accountId, ids: null, properties: ['id', 'name', 'parentId'] }]]),
      'Mailbox/get',
    );
    const folders = new Map<string, { name: string; parentId: string }>();
    for (const entry of Array.isArray(result['list']) ? result['list'] : []) {
      const folder = asRecord(entry);
      folders.set(text(folder['id']), { name: text(folder['name']), parentId: text(folder['parentId']) });
    }
    const path = (id: string, depth = 0): string => {
      const folder = folders.get(id);
      if (!folder) return '';
      const parent = depth < 16 && folder.parentId ? path(folder.parentId, depth + 1) : '';
      return parent ? `${parent}/${folder.name}` : folder.name;
    };
    return new Map([...folders.keys()].map((id) => [id, path(id)]));
  }

  /** A page of the account's messages oldest first; `total` is the count at the time of the query. */
  async emailPage(accountId: string, position: number, limit: number): Promise<EmailPage> {
    const responses = await this.mail([
      [
        'Email/query',
        {
          accountId,
          sort: [{ property: 'receivedAt', isAscending: true }],
          position,
          limit,
          calculateTotal: true,
        },
      ],
      [
        'Email/get',
        {
          accountId,
          '#ids': { resultOf: 'c0', name: 'Email/query', path: '/ids' },
          properties: ['id', 'blobId', 'receivedAt', 'mailboxIds', 'keywords'],
        },
      ],
    ]);
    const total = Number(StalwartAdminClient.response(responses, 'Email/query')['total'] ?? 0);
    const list = StalwartAdminClient.response(responses, 'Email/get')['list'];
    const emails = (Array.isArray(list) ? list : []).map((entry) => {
      const email = asRecord(entry);
      return {
        id: text(email['id']),
        blobId: text(email['blobId']),
        receivedAt: text(email['receivedAt']),
        mailboxIds: Object.keys(asRecord(email['mailboxIds'])),
        keywords: Object.keys(asRecord(email['keywords'])),
      };
    });
    return { emails, total };
  }

  // Quarantine (the Junk folder)

  private async mail(calls: [string, Record<string, unknown>][]): Promise<MethodResponse[]> {
    return this.transport.call(calls, undefined, MAIL_CAPABILITIES);
  }

  /** Identifier of the account's folder with the given RFC 8621 role, `null` when it has none. */
  private async roleMailbox(accountId: string, role: string): Promise<string | null> {
    const query = StalwartAdminClient.response(
      await this.mail([['Mailbox/query', { accountId, filter: { role } }]]),
      'Mailbox/query',
    );
    const ids = Array.isArray(query['ids']) ? query['ids'].map(String) : [];
    return ids[0] ?? null;
  }

  /** Newest messages of the account's Junk folder: headers only, never the body. */
  async listJunkEmails(accountId: string, limit: number): Promise<JunkEmailSummary[]> {
    const junk = await this.roleMailbox(accountId, 'junk');
    if (junk === null) return [];
    const responses = await this.mail([
      [
        'Email/query',
        {
          accountId,
          filter: { inMailbox: junk },
          sort: [{ property: 'receivedAt', isAscending: false }],
          limit,
        },
      ],
      [
        'Email/get',
        {
          accountId,
          '#ids': { resultOf: 'c0', name: 'Email/query', path: '/ids' },
          properties: ['id', 'from', 'subject', 'receivedAt', SPAM_SCORE_HEADER, SPAM_STATUS_HEADER],
        },
      ],
    ]);
    const list = StalwartAdminClient.response(responses, 'Email/get')['list'];
    return (Array.isArray(list) ? list : []).map((entry) => {
      const email = asRecord(entry);
      const from = Array.isArray(email['from']) ? asRecord(email['from'][0]) : {};
      return {
        id: text(email['id']),
        from: text(from['email']),
        subject: text(email['subject']),
        receivedAt: text(email['receivedAt']),
        spamScore: spamScore(email[SPAM_SCORE_HEADER], email[SPAM_STATUS_HEADER]),
      };
    });
  }

  /** Folder ids of a message that must be in the Junk folder; otherwise it is not quarantined. */
  private async junkEmail(accountId: string, emailId: string): Promise<string> {
    const junk = await this.roleMailbox(accountId, 'junk');
    const found = StalwartAdminClient.response(
      await this.mail([['Email/get', { accountId, ids: [emailId], properties: ['mailboxIds'] }]]),
      'Email/get',
    );
    const email = Array.isArray(found['list']) ? asRecord(found['list'][0]) : {};
    if (junk === null || asRecord(email['mailboxIds'])[junk] !== true) {
      throw new StalwartError(`Message ${emailId} of ${accountId} is not in quarantine`, 'notFound', 404);
    }
    return junk;
  }

  /** Moves a quarantined message to the Inbox and marks it as not junk. */
  async releaseJunkEmail(accountId: string, emailId: string): Promise<void> {
    await this.junkEmail(accountId, emailId);
    const inbox = await this.roleMailbox(accountId, 'inbox');
    if (inbox === null) throw new StalwartError(`Account ${accountId} has no Inbox`, 'notFound', 404);
    const result = StalwartAdminClient.response(
      await this.mail([
        [
          'Email/set',
          {
            accountId,
            update: {
              [emailId]: { mailboxIds: { [inbox]: true }, 'keywords/$junk': null, 'keywords/$notjunk': true },
            },
          },
        ],
      ]),
      'Email/set',
    );
    const failure = asRecord(result['notUpdated'])[emailId];
    if (failure !== undefined)
      throw writeError(failure, `Could not release message ${emailId} of ${accountId}`);
  }

  // Shared mailboxes (RFC 4314 ACLs exposed through JMAP `shareWith`)

  /**
   * Gives `principalId` the rights on every folder of the account, or withdraws them with `null`,
   * and returns how many folders changed. Granting on an account without folders is refused, so no
   * grant is ever recorded that shares nothing. Folders created later do not inherit the rights.
   */
  async shareFolders(accountId: string, principalId: string, rights: ShareRights | null): Promise<number> {
    const listed = StalwartAdminClient.response(
      await this.transport.call(
        [['Mailbox/get', { accountId, ids: null, properties: ['id'] }]],
        undefined,
        SHARE_CAPABILITIES,
      ),
      'Mailbox/get',
    );
    const ids = (Array.isArray(listed['list']) ? listed['list'] : [])
      .map((entry) => text(asRecord(entry)['id']))
      .filter((id) => id.length > 0);
    if (ids.length === 0) {
      if (rights === null) return 0;
      throw new StalwartError(`Account ${accountId} has no folders to share`, 'noFolders', 409);
    }
    const value = rights === null ? null : SHARE_RIGHTS[rights];
    const update = Object.fromEntries(ids.map((id) => [id, { [`shareWith/${principalId}`]: value }]));
    const result = StalwartAdminClient.response(
      await this.transport.call([['Mailbox/set', { accountId, update }]], undefined, SHARE_CAPABILITIES),
      'Mailbox/set',
    );
    for (const [id, failure] of Object.entries(asRecord(result['notUpdated']))) {
      throw writeError(failure, `Could not share folder ${id} of ${accountId}`);
    }
    return ids.length;
  }

  /** Destroys a quarantined message. */
  async destroyJunkEmail(accountId: string, emailId: string): Promise<void> {
    await this.junkEmail(accountId, emailId);
    const result = StalwartAdminClient.response(
      await this.mail([['Email/set', { accountId, destroy: [emailId] }]]),
      'Email/set',
    );
    const failure = asRecord(result['notDestroyed'])[emailId];
    if (failure !== undefined)
      throw writeError(failure, `Could not delete message ${emailId} of ${accountId}`);
  }
}

/**
 * Spam score header added by Stalwart 0.16, e.g. `spam, score=7.35` (its X-Spam-Status carries only
 * `Yes`/`No`); X-Spam-Status with a score, as written by other filters, is the fallback.
 */
const SPAM_SCORE_HEADER = 'header:X-Spam-Score:asText';
const SPAM_STATUS_HEADER = 'header:X-Spam-Status:asText';

/** Access to a shared mailbox: reading it, or reading it and sending on its behalf. */
export type ShareRights = 'read' | 'read-send';

const READ_RIGHTS = { mayReadItems: true, maySetSeen: true, maySetKeywords: true } as const;

/** JMAP sharing rights of each access level; `maySubmit` lets the delegate send as the mailbox. */
export const SHARE_RIGHTS: Record<ShareRights, Record<string, boolean>> = {
  read: { ...READ_RIGHTS },
  'read-send': { ...READ_RIGHTS, mayAddItems: true, mayRemoveItems: true, maySubmit: true },
};

const SHARE_CAPABILITIES = [...MAIL_CAPABILITIES, 'urn:ietf:params:jmap:mail:share'] as const;

export interface AttachedEmail {
  id: string;
  receivedAt: string;
  subject: string;
  attachments: { blobId: string; name: string; type: string; size: number }[];
}

export interface EmailPage {
  emails: { id: string; blobId: string; receivedAt: string; mailboxIds: string[]; keywords: string[] }[];
  total: number;
}

export interface JunkEmailSummary {
  id: string;
  /** First sender address. */
  from: string;
  subject: string;
  receivedAt: string;
  /** Spam score from the X-Spam-Score (or X-Spam-Status) header; `null` when neither carries one. */
  spamScore: number | null;
}

/** First `score=` value found in the given header values. */
export function spamScore(...headers: unknown[]): number | null {
  for (const header of headers) {
    const match = typeof header === 'string' ? /score=(-?\d+(?:\.\d+)?)/i.exec(header) : null;
    if (match) return Number(match[1]);
  }
  return null;
}
