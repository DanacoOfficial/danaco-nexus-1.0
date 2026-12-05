// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/composer.ts
// Responsibility:   Implements composer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { forwardDraft, formatAddress, parseAddressList, replyDraft } from '@nexus-mail/domain';
import type { DraftInput, Identity, Importance, MailApi } from '@nexus-mail/jmap-client';
import { ComposeError } from './errors.js';
import type { Protection } from './crypto/types.js';
import type { ClientTranslator } from './messages.js';
import type { MessageView } from './message-view.js';

/** Seconds a sent message waits in the server queue so "Undo" can still cancel it, unless the person chose another time. */
export const UNDO_SECONDS = 10;

export interface ComposerOptions {
  /** Seconds the server holds a sent message so it can be cancelled (the setting of the person); 0 sends at once. */
  undoSeconds?: number;
}

export type AttachmentRef = NonNullable<DraftInput['attachments']>[number];

/** The form of a message being written, as the compose screens edit it. */
export interface ComposeFields {
  identityId: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  text: string;
  inReplyTo: string[];
  references: string[];
  attachments: AttachmentRef[];
  /** Where replies go when it is not the sender address. */
  replyTo?: string;
  /** The body as HTML (the HTML editor); `text` then holds its plain-text alternative. */
  html?: string | undefined;
  inlineImages?: NonNullable<DraftInput['inlineImages']>;
  importance?: Importance;
  readReceipt?: boolean;
  /** End-to-end protection chosen for this message (OpenPGP or S/MIME); absent for an ordinary message. */
  protection?: Protection | undefined;
  /** The `Autocrypt` header of an ordinary message (the public key), set when the person agreed to send it. */
  autocrypt?: string | undefined;
}

export function emptyFields(identityId: string): ComposeFields {
  return {
    identityId,
    to: '',
    cc: '',
    bcc: '',
    subject: '',
    text: '',
    inReplyTo: [],
    references: [],
    attachments: [],
  };
}

/** Signature appended below the cursor of a new message. */
function withSignature(text: string, identity: Pick<Identity, 'textSignature'> | undefined): string {
  const signature = identity?.textSignature.trim();
  return signature ? `${text}\n\n-- \n${signature}` : text;
}

export function newFields(identity: Identity): ComposeFields {
  return { ...emptyFields(identity.id), text: withSignature('', identity) };
}

export function replyFields(
  original: MessageView,
  identity: Identity,
  all: boolean,
  t: ClientTranslator,
): ComposeFields {
  const own = [identity.email];
  const draft = replyDraft(
    {
      from: original.from ? [original.from] : null,
      replyTo: original.replyTo.length > 0 ? original.replyTo : null,
      to: original.to,
      cc: original.cc,
      subject: original.subject,
      messageId: original.messageId,
      references: original.references,
      sentAt: original.sentAt,
      receivedAt: original.receivedAt,
    },
    own,
    all,
    original.text,
    (sender, date) => t.t('compose.quoteHeader', { sender, date: t.formatDate(date, 'dateTime') }),
  );
  return {
    ...emptyFields(identity.id),
    to: draft.to.map(formatAddress).join(', '),
    cc: draft.cc.map(formatAddress).join(', '),
    subject: draft.subject,
    text: withSignature(draft.quotedText, identity),
    inReplyTo: draft.inReplyTo,
    references: draft.references,
  };
}

export function forwardFields(original: MessageView, identity: Identity, t: ClientTranslator): ComposeFields {
  const forwarded = forwardDraft(
    {
      from: original.from ? [original.from] : null,
      to: original.to,
      subject: original.subject,
      sentAt: original.sentAt,
      receivedAt: original.receivedAt,
    },
    original.text,
    ({ from, to, date, subject }) =>
      t.t('compose.forwardHeader', { from, to, date: t.formatDate(date, 'dateTime'), subject }),
  );
  return {
    ...emptyFields(identity.id),
    subject: forwarded.subject,
    text: withSignature(forwarded.text, identity),
    attachments: original.attachments.map((attachment) => ({
      blobId: attachment.blobId,
      type: attachment.type,
      name: attachment.name,
      size: attachment.size,
    })),
  };
}

/** Pre-filled fields of a `mailto:` link (RFC 6068). */
export function mailtoFields(url: string, identity: Identity): ComposeFields | null {
  const parsed = URL.parse(url);
  if (parsed?.protocol !== 'mailto:') return null;
  const header = (name: string) => parsed.searchParams.get(name) ?? '';
  const list = (...values: string[]) => values.filter((value) => value !== '').join(', ');
  return {
    ...emptyFields(identity.id),
    to: list(decodeURIComponent(parsed.pathname), header('to')),
    cc: header('cc'),
    bcc: header('bcc'),
    subject: header('subject'),
    text: withSignature(header('body'), identity),
  };
}

/**
 * Validates the form and turns it into a JMAP draft; throws what the person has to fix. A draft being saved
 * (`forDraft`) may be incomplete: it needs no recipients and keeps the valid ones when some are mistyped.
 */
export function toDraftInput(
  fields: ComposeFields,
  identities: readonly Identity[],
  options: { forDraft?: boolean } = {},
): DraftInput {
  const identity = identities.find((entry) => entry.id === fields.identityId);
  if (!identity) throw new ComposeError('no-identity');
  const to = parseAddressList(fields.to);
  const cc = parseAddressList(fields.cc);
  const bcc = parseAddressList(fields.bcc);
  const replyTo = parseAddressList(fields.replyTo ?? '');
  const invalid = [...to.invalid, ...cc.invalid, ...bcc.invalid, ...replyTo.invalid];
  if (!options.forDraft) {
    if (invalid.length > 0) throw new ComposeError('invalid-recipients', invalid);
    if (to.valid.length + cc.valid.length + bcc.valid.length === 0) throw new ComposeError('no-recipient');
  }
  return {
    identity: { name: identity.name, email: identity.email },
    to: to.valid,
    cc: cc.valid,
    bcc: bcc.valid,
    ...(replyTo.valid.length > 0 ? { replyTo: replyTo.valid } : {}),
    subject: fields.subject,
    textBody: fields.text,
    ...(fields.html !== undefined ? { htmlBody: fields.html } : {}),
    ...(fields.inlineImages?.length ? { inlineImages: fields.inlineImages } : {}),
    ...(fields.importance ? { importance: fields.importance } : {}),
    ...(fields.readReceipt ? { readReceipt: true } : {}),
    ...(fields.autocrypt ? { autocrypt: fields.autocrypt } : {}),
    ...(fields.inReplyTo.length > 0 ? { inReplyTo: fields.inReplyTo } : {}),
    ...(fields.references.length > 0 ? { references: fields.references } : {}),
    ...(fields.attachments.length > 0 ? { attachments: fields.attachments } : {}),
  };
}

/** A draft that nobody has typed anything into is not worth saving. */
export function isBlank(fields: ComposeFields): boolean {
  return (
    [fields.to, fields.cc, fields.bcc, fields.subject].every((value) => value.trim() === '') &&
    fields.attachments.length === 0 &&
    fields.text
      .trim()
      .replace(/^-- [\s\S]*$/, '')
      .trim() === ''
  );
}

export interface Folders {
  drafts: string;
  sent: string;
}

type ComposerApi = Pick<
  MailApi,
  'saveDraft' | 'submit' | 'cancelSubmission' | 'updateEmails' | 'destroyEmails'
> &
  Partial<Pick<MailApi, 'importDraft'>>;

/**
 * Saves drafts and sends. The server holds every submission for the undo window (or until the chosen
 * time), so cancelling still works when the app is closed right after "Send".
 */
export class Composer {
  private draftId: string | null = null;
  private readonly submitted = new Map<string, string>();
  private readonly undoSeconds: number;

  constructor(
    private readonly api: ComposerApi,
    private readonly folders: Folders,
    options: ComposerOptions = {},
    private readonly now: () => Date = () => new Date(),
  ) {
    this.undoSeconds = options.undoSeconds ?? UNDO_SECONDS;
  }

  get savedDraft(): string | null {
    return this.draftId;
  }

  /** Whether a sent message waits so that "Undo" can still take it back (the window is not switched off). */
  get canUndo(): boolean {
    return this.undoSeconds > 0;
  }

  /** Continues editing a draft that already exists on the server (opened from the Drafts folder). */
  adopt(draftId: string): void {
    this.draftId = draftId;
  }

  /** Called with the id of the draft as soon as the server has it; the outbox notes it for a retry. */
  onSaved: ((draftId: string) => Promise<void>) | null = null;

  async saveDraft(draft: DraftInput): Promise<string> {
    this.draftId = await this.api.saveDraft(draft, this.folders.drafts, this.draftId ?? undefined);
    await this.onSaved?.(this.draftId);
    return this.draftId;
  }

  /** Saves a message that was built as bytes (an encrypted or signed one) as the draft. */
  async saveRawDraft(raw: Uint8Array): Promise<string> {
    if (!this.api.importDraft) throw new Error('this connection cannot store a message built as bytes');
    this.draftId = await this.api.importDraft(raw, this.folders.drafts, this.draftId ?? undefined);
    await this.onSaved?.(this.draftId);
    return this.draftId;
  }

  /** Sends a message built as bytes; `recipients` are the addresses of the envelope, as the bytes do not say who is on Bcc. */
  async sendRaw(
    raw: Uint8Array,
    options: { identityId: string; from: string; recipients: readonly string[]; sendAt?: Date },
  ): Promise<{ submissionId: string; releaseAt: Date }> {
    const emailId = await this.saveRawDraft(raw);
    const hold = options.sendAt === undefined && this.undoSeconds > 0;
    const releaseAt = options.sendAt ?? new Date(this.now().getTime() + this.undoSeconds * 1000);
    const { from, recipients } = options;
    const submissionId = await this.api.submit({
      emailId,
      identityId: options.identityId,
      draftsMailboxId: this.folders.drafts,
      sentMailboxId: this.folders.sent,
      ...(options.sendAt
        ? { sendAt: { at: options.sendAt, from, recipients } }
        : hold
          ? { sendAt: { holdForSeconds: this.undoSeconds, from, recipients } }
          : { envelope: { from, recipients } }),
    });
    this.submitted.set(submissionId, emailId);
    this.draftId = null;
    return { submissionId, releaseAt };
  }

  /** Removes the saved draft, if any (the person discarded the message). */
  async discard(): Promise<void> {
    if (!this.draftId) return;
    const id = this.draftId;
    this.draftId = null;
    await this.api.destroyEmails([id]);
  }

  async send(
    draft: DraftInput,
    identityId: string,
    sendAt?: Date,
  ): Promise<{ submissionId: string; releaseAt: Date }> {
    const emailId = await this.saveDraft(draft);
    const hold = sendAt === undefined && this.undoSeconds > 0;
    const releaseAt = sendAt ?? new Date(this.now().getTime() + this.undoSeconds * 1000);
    const recipients = [...draft.to, ...(draft.cc ?? []), ...(draft.bcc ?? [])].map(
      (address) => address.email,
    );
    const from = draft.identity.email;
    const submissionId = await this.api.submit({
      emailId,
      identityId,
      draftsMailboxId: this.folders.drafts,
      sentMailboxId: this.folders.sent,
      ...(sendAt
        ? { sendAt: { at: sendAt, from, recipients } }
        : hold
          ? { sendAt: { holdForSeconds: this.undoSeconds, from, recipients } }
          : {}),
    });
    this.submitted.set(submissionId, emailId);
    this.draftId = null;
    return { submissionId, releaseAt };
  }

  /** Cancels a waiting submission and returns the message to Drafts (submitting had moved it to Sent). */
  async undo(submissionId: string): Promise<boolean> {
    if (!(await this.api.cancelSubmission(submissionId))) return false;
    const emailId = this.submitted.get(submissionId);
    if (emailId) {
      await this.api.updateEmails({
        [emailId]: {
          [`mailboxIds/${this.folders.sent}`]: null,
          [`mailboxIds/${this.folders.drafts}`]: true,
          'keywords/$draft': true,
        },
      });
      this.draftId = emailId;
    }
    return true;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
