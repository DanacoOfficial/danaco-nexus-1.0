import type { JmapClient } from './client.js';
import {
  CAPABILITIES,
  type Email,
  type GetResponse,
  type Id,
  type Mailbox,
  type QueryResponse,
  type SetResponse,
} from './types.js';

/** A note: a plain-text message kept in the account's notes folder, as IMAP notes clients do. */
export interface Note {
  id: Id;
  title: string;
  text: string;
  updatedAt: string;
}

/** Name of the folder holding notes (the one Apple Notes and Thunderbird use over IMAP). */
export const NOTES_MAILBOX = 'Notes';

function toNote(
  email: Pick<Email, 'id' | 'subject' | 'receivedAt' | 'textBody' | 'bodyValues' | 'preview'>,
): Note {
  const part = email.textBody[0]?.partId;
  return {
    id: email.id,
    title: email.subject ?? '',
    text: (part ? email.bodyValues[part]?.value : undefined) ?? email.preview,
    updatedAt: email.receivedAt,
  };
}

/** Notes stored as messages in the notes folder, created on first use. */
export class NotesApi {
  private folder: Id | null = null;

  constructor(
    private readonly client: JmapClient,
    readonly accountId: Id,
  ) {}

  static async open(client: JmapClient): Promise<NotesApi> {
    return new NotesApi(client, await client.accountId(CAPABILITIES.mail));
  }

  /** The notes folder, created when the account has none yet. */
  async mailbox(): Promise<Id> {
    if (this.folder) return this.folder;
    const mailboxes = await this.client.call<GetResponse<Mailbox>>('Mailbox/get', {
      accountId: this.accountId,
      ids: null,
      properties: ['id', 'name', 'parentId'],
    });
    const existing = mailboxes.list.find((entry) => entry.name === NOTES_MAILBOX && !entry.parentId);
    if (existing) return (this.folder = existing.id);
    const created = await this.client.call<SetResponse<Mailbox>>('Mailbox/set', {
      accountId: this.accountId,
      create: { notes: { name: NOTES_MAILBOX, parentId: null } },
    });
    const id = (created.created?.['notes'] as { id: Id } | undefined)?.id;
    if (!id) throw new Error(created.notCreated?.['notes']?.type ?? 'notes folder not created');
    return (this.folder = id);
  }

  /** Notes, most recently changed first. */
  async list(limit = 200): Promise<Note[]> {
    const mailboxId = await this.mailbox();
    const batch = this.client.batch();
    const query = batch.call<QueryResponse>('Email/query', {
      accountId: this.accountId,
      filter: { inMailbox: mailboxId },
      sort: [{ property: 'receivedAt', isAscending: false }],
      limit,
    });
    const emails = batch.call<GetResponse<Email>>('Email/get', {
      accountId: this.accountId,
      '#ids': query.ref('/ids'),
      properties: ['id', 'subject', 'receivedAt', 'textBody', 'bodyValues', 'preview'],
      fetchTextBodyValues: true,
    });
    await batch.send();
    return emails.result().list.map(toNote);
  }

  /**
   * Saves a note. Messages are immutable in JMAP, so an edit stores a new message and removes the
   * previous one in the same request.
   */
  async save(title: string, text: string, replaces?: Id): Promise<Id> {
    const mailboxId = await this.mailbox();
    const response = await this.client.call<SetResponse<Email>>('Email/set', {
      accountId: this.accountId,
      create: {
        note: {
          mailboxIds: { [mailboxId]: true },
          keywords: { $seen: true },
          subject: title,
          bodyValues: { body: { value: text } },
          textBody: [{ partId: 'body', type: 'text/plain' }],
        },
      },
    });
    const id = (response.created?.['note'] as { id: Id } | undefined)?.id;
    if (!id) throw new Error(response.notCreated?.['note']?.type ?? 'note not saved');
    // The old version goes only once the new one exists (as with drafts in MailApi.saveDraft); a
    // version already gone elsewhere does not turn a saved note into an error.
    if (replaces) {
      await this.client.call<SetResponse<Email>>('Email/set', {
        accountId: this.accountId,
        destroy: [replaces],
      });
    }
    return id;
  }

  async remove(id: Id): Promise<void> {
    const response = await this.client.call<SetResponse<Email>>('Email/set', {
      accountId: this.accountId,
      destroy: [id],
    });
    const failure = response.notDestroyed?.[id];
    if (failure) throw new Error(failure.description ?? failure.type);
  }
}
