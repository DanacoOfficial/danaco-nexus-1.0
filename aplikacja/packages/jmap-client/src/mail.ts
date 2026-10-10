import type { JmapClient } from './client.js';
import {
  CAPABILITIES,
  type ChangesResponse,
  type Comparator,
  type Email,
  type EmailFilterCondition,
  type EmailSubmission,
  type Filter,
  type GetResponse,
  type Id,
  type Identity,
  type Mailbox,
  type QueryResponse,
  type SetResponse,
  type SieveScript,
  type Thread,
  type VacationResponse,
} from './types.js';

/** Properties a message list needs; bodies are fetched only when a message is opened. */
export const LIST_PROPERTIES = [
  'id',
  'threadId',
  'mailboxIds',
  'keywords',
  'size',
  'receivedAt',
  'from',
  'to',
  'subject',
  'preview',
  'hasAttachment',
] as const;

export const READER_PROPERTIES = [
  ...LIST_PROPERTIES,
  'blobId',
  'messageId',
  'inReplyTo',
  'references',
  'sender',
  'cc',
  'bcc',
  'replyTo',
  'sentAt',
  'bodyValues',
  'textBody',
  'htmlBody',
  'attachments',
] as const;

const SUBMIT = [CAPABILITIES.mail, CAPABILITIES.submission];

export interface PageRequest {
  filter?: Filter<EmailFilterCondition>;
  sort?: Comparator[];
  position?: number;
  limit: number;
  collapseThreads?: boolean;
}

export interface DraftInput {
  identity: Pick<Identity, 'name' | 'email'>;
  to: { name?: string | null; email: string }[];
  cc?: { name?: string | null; email: string }[];
  bcc?: { name?: string | null; email: string }[];
  subject: string;
  textBody: string;
  htmlBody?: string;
  inReplyTo?: string[];
  references?: string[];
  attachments?: { blobId: Id; type: string; name: string; size: number }[];
}

/**
 * Mail operations of RFC 8621 used by Nexus clients. Each method is one HTTP request; queries that
 * need several calls chain them with result references so the list arrives in one round trip.
 */
export class MailApi {
  constructor(
    private readonly client: JmapClient,
    readonly accountId: Id,
  ) {}

  static async open(client: JmapClient): Promise<MailApi> {
    return new MailApi(client, await client.accountId(CAPABILITIES.mail));
  }

  async mailboxes(): Promise<GetResponse<Mailbox>> {
    return this.client.call('Mailbox/get', { accountId: this.accountId, ids: null });
  }

  async mailboxChanges(sinceState: string): Promise<ChangesResponse> {
    return this.client.call('Mailbox/changes', { accountId: this.accountId, sinceState });
  }

  async setMailboxes(changes: {
    create?: Record<string, Partial<Mailbox>>;
    update?: Record<Id, Partial<Mailbox>>;
    destroy?: Id[];
    onDestroyRemoveEmails?: boolean;
  }): Promise<SetResponse<Mailbox>> {
    return this.client.call('Mailbox/set', { accountId: this.accountId, ...changes });
  }

  /** A page of the message list with its metadata, in one request (query + get by reference). */
  async page(request: PageRequest): Promise<{ query: QueryResponse; emails: GetResponse<Email> }> {
    const batch = this.client.batch();
    const query = batch.call<QueryResponse>('Email/query', {
      accountId: this.accountId,
      filter: request.filter ?? null,
      sort: request.sort ?? [{ property: 'receivedAt', isAscending: false }],
      position: request.position ?? 0,
      limit: request.limit,
      collapseThreads: request.collapseThreads ?? false,
      calculateTotal: true,
    });
    const emails = batch.call<GetResponse<Email>>('Email/get', {
      accountId: this.accountId,
      '#ids': query.ref('/ids'),
      properties: LIST_PROPERTIES,
    });
    await batch.send();
    return { query: query.result(), emails: emails.result() };
  }

  async emails(
    ids: readonly Id[],
    properties: readonly string[] = READER_PROPERTIES,
  ): Promise<GetResponse<Email>> {
    return this.client.call('Email/get', {
      accountId: this.accountId,
      ids,
      properties,
      fetchHTMLBodyValues: true,
      fetchTextBodyValues: true,
      maxBodyValueBytes: 1_048_576,
    });
  }

  async emailChanges(sinceState: string, maxChanges = 500): Promise<ChangesResponse> {
    return this.client.call('Email/changes', { accountId: this.accountId, sinceState, maxChanges });
  }

  async threads(ids: readonly Id[]): Promise<GetResponse<Thread>> {
    return this.client.call('Thread/get', { accountId: this.accountId, ids });
  }

  /** All messages of a conversation, oldest first, in one request (Thread/get + Email/get by reference). */
  async conversation(threadId: Id): Promise<Email[]> {
    const batch = this.client.batch();
    const thread = batch.call<GetResponse<Thread>>('Thread/get', {
      accountId: this.accountId,
      ids: [threadId],
    });
    const emails = batch.call<GetResponse<Email>>('Email/get', {
      accountId: this.accountId,
      '#ids': thread.ref('/list/*/emailIds'),
      properties: READER_PROPERTIES,
      fetchHTMLBodyValues: true,
      fetchTextBodyValues: true,
      maxBodyValueBytes: 1_048_576,
    });
    await batch.send();
    const order = thread.result().list[0]?.emailIds ?? [];
    const byId = new Map(emails.result().list.map((email) => [email.id, email]));
    return order.flatMap((id) => {
      const email = byId.get(id);
      return email ? [email] : [];
    });
  }

  /** Keyword and mailbox changes use JSON pointer patches so concurrent edits of other keys survive. */
  async updateEmails(update: Record<Id, Record<string, unknown>>): Promise<SetResponse<Email>> {
    return this.client.call('Email/set', { accountId: this.accountId, update });
  }

  async destroyEmails(ids: readonly Id[]): Promise<SetResponse<Email>> {
    return this.client.call('Email/set', { accountId: this.accountId, destroy: ids });
  }

  async identities(): Promise<GetResponse<Identity>> {
    return this.client.call('Identity/get', { accountId: this.accountId, ids: null }, SUBMIT);
  }

  static draftObject(input: DraftInput, draftsMailboxId: Id): Record<string, unknown> {
    const address = (entry: { name?: string | null; email: string }) => ({
      name: entry.name ?? null,
      email: entry.email,
    });
    const bodyValues: Record<string, { value: string }> = { text: { value: input.textBody } };
    if (input.htmlBody !== undefined) bodyValues['html'] = { value: input.htmlBody };
    return {
      mailboxIds: { [draftsMailboxId]: true },
      keywords: { $draft: true, $seen: true },
      from: [address(input.identity)],
      to: input.to.map(address),
      cc: (input.cc ?? []).map(address),
      bcc: (input.bcc ?? []).map(address),
      subject: input.subject,
      ...(input.inReplyTo ? { inReplyTo: input.inReplyTo } : {}),
      ...(input.references ? { references: input.references } : {}),
      bodyValues,
      textBody: [{ partId: 'text', type: 'text/plain' }],
      ...(input.htmlBody !== undefined ? { htmlBody: [{ partId: 'html', type: 'text/html' }] } : {}),
      attachments: (input.attachments ?? []).map((attachment) => ({
        blobId: attachment.blobId,
        type: attachment.type,
        name: attachment.name,
        size: attachment.size,
        disposition: 'attachment',
      })),
    };
  }

  /**
   * Saves a draft as a new message; the previous version goes only after the new one exists. In one
   * `Email/set` the server destroys `replaces` even when the create fails, losing the draft.
   */
  async saveDraft(input: DraftInput, draftsMailboxId: Id, replaces?: Id): Promise<Id> {
    const result = await this.client.call<SetResponse<Email>>('Email/set', {
      accountId: this.accountId,
      create: { draft: MailApi.draftObject(input, draftsMailboxId) },
    });
    const created = result.created?.['draft'];
    if (!created) throw new Error(`Draft not saved: ${result.notCreated?.['draft']?.type ?? 'unknown'}`);
    if (replaces) {
      await this.client.call<SetResponse<Email>>('Email/set', {
        accountId: this.accountId,
        destroy: [replaces],
      });
    }
    return created.id;
  }

  /**
   * Submits a saved draft. `sendAt` holds it in the server queue (SMTP FUTURERELEASE, RFC 4865),
   * which backs "undo send". A chosen time goes as `HOLDUNTIL`, the undo window as `HOLDFOR`
   * seconds counted by the server clock. The draft then moves to Sent without `$draft`.
   */
  async submit(options: {
    emailId: Id;
    identityId: Id;
    draftsMailboxId: Id;
    sentMailboxId: Id;
    sendAt?: { from: string; recipients: readonly string[] } & ({ at: Date } | { holdForSeconds: number });
  }): Promise<Id> {
    const submission: Record<string, unknown> = { identityId: options.identityId, emailId: options.emailId };
    if (options.sendAt) {
      const hold =
        'at' in options.sendAt
          ? { HOLDUNTIL: options.sendAt.at.toISOString() }
          : { HOLDFOR: String(options.sendAt.holdForSeconds) };
      submission['envelope'] = {
        mailFrom: { email: options.sendAt.from, parameters: hold },
        rcptTo: options.sendAt.recipients.map((email) => ({ email, parameters: null })),
      };
    }
    const result = await this.client.call<SetResponse<EmailSubmission>>(
      'EmailSubmission/set',
      {
        accountId: this.accountId,
        create: { submission },
        onSuccessUpdateEmail: {
          '#submission': {
            [`mailboxIds/${options.draftsMailboxId}`]: null,
            [`mailboxIds/${options.sentMailboxId}`]: true,
            'keywords/$draft': null,
          },
        },
      },
      SUBMIT,
    );
    const created = result.created?.['submission'];
    if (!created)
      throw new Error(`Message not submitted: ${result.notCreated?.['submission']?.type ?? 'unknown'}`);
    return created.id;
  }

  async cancelSubmission(submissionId: Id): Promise<boolean> {
    const result = await this.client.call<SetResponse<EmailSubmission>>(
      'EmailSubmission/set',
      { accountId: this.accountId, update: { [submissionId]: { undoStatus: 'canceled' } } },
      SUBMIT,
    );
    return Boolean(result.updated && submissionId in result.updated);
  }

  async vacation(): Promise<VacationResponse | undefined> {
    const result = await this.client.call<GetResponse<VacationResponse>>(
      'VacationResponse/get',
      { accountId: this.accountId, ids: ['singleton'] },
      [CAPABILITIES.mail, CAPABILITIES.vacationResponse],
    );
    return result.list[0];
  }

  /** Uploads a file (attachment, inline image) to the account; the blob is referenced by a draft. */
  async upload(data: Blob, name: string): Promise<{ blobId: Id; type: string; name: string; size: number }> {
    const type = data.type || 'application/octet-stream';
    const result = await this.client.upload(this.accountId, data, type);
    return { blobId: result.blobId, type, name, size: result.size };
  }

  /** Text of the account's Sieve script with the given name (RFC 9661), or null when absent. */
  async sieveScript(name: string): Promise<{ id: Id; content: string } | null> {
    const scripts = await this.client.call<GetResponse<SieveScript>>(
      'SieveScript/get',
      { accountId: this.accountId, ids: null },
      [CAPABILITIES.sieve],
    );
    const script = scripts.list.find((entry) => entry.name === name);
    if (!script) return null;
    const response = await this.client.download(
      this.accountId,
      script.blobId,
      `${name}.siv`,
      'application/sieve',
    );
    return { id: script.id, content: await response.text() };
  }

  /**
   * Stores a Sieve script under a name and makes it the active one: the text is uploaded as a
   * blob, then created or replaced in one SieveScript/set that also activates it.
   */
  async saveSieveScript(name: string, content: string): Promise<void> {
    const { blobId } = await this.client.upload(
      this.accountId,
      new TextEncoder().encode(content),
      'application/sieve',
    );
    const existing = await this.client.call<GetResponse<SieveScript>>(
      'SieveScript/get',
      { accountId: this.accountId, ids: null, properties: ['name'] },
      [CAPABILITIES.sieve],
    );
    const current = existing.list.find((entry) => entry.name === name);
    const result = await this.client.call<SetResponse<SieveScript>>(
      'SieveScript/set',
      {
        accountId: this.accountId,
        ...(current
          ? { update: { [current.id]: { blobId } }, onSuccessActivateScript: current.id }
          : { create: { rules: { name, blobId } }, onSuccessActivateScript: '#rules' }),
      },
      [CAPABILITIES.sieve],
    );
    const failure = current ? result.notUpdated?.[current.id] : result.notCreated?.['rules'];
    if (failure)
      throw new Error(
        `Sieve script not saved: ${failure.type}${failure.description ? ` (${failure.description})` : ''}`,
      );
  }

  async setVacation(patch: Partial<Omit<VacationResponse, 'id'>>): Promise<void> {
    const result = await this.client.call<SetResponse<VacationResponse>>(
      'VacationResponse/set',
      { accountId: this.accountId, update: { singleton: patch } },
      [CAPABILITIES.mail, CAPABILITIES.vacationResponse],
    );
    const failure = result.notUpdated?.['singleton'];
    if (failure) throw new Error(`Vacation response not saved: ${failure.type}`);
  }
}
