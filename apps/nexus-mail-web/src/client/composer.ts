// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/composer.ts
// Responsibility:   Implements composer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Protection } from '@nexus-mail/client-core';
import { parseAddressList } from '@nexus-mail/domain';
import type { DraftInput, Identity, Importance, MailApi } from '@nexus-mail/jmap-client';

/** Default seconds a sent message waits in the server queue so "Undo" can still cancel it. */
export const UNDO_SECONDS = 10;

export interface ComposeFields {
  identityId: string;
  to: string;
  cc: string;
  bcc: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  inReplyTo?: string[];
  references?: string[];
  attachments?: DraftInput['attachments'];
  inlineImages?: DraftInput['inlineImages'];
  importance?: Importance;
  readReceipt?: boolean;
  /** End-to-end protection chosen for this message (OpenPGP or S/MIME); absent for an ordinary message. */
  protection?: Protection | undefined;
  /** The `Autocrypt` header of an ordinary message (the public key), set when the person agreed to send it. */
  autocrypt?: string | undefined;
}

export type ComposeProblem = 'no-recipients' | 'invalid-recipients' | 'no-identity' | 'no-folders';

export interface ComposeCheck {
  problem: ComposeProblem | null;
  invalid: string[];
  draft: DraftInput | null;
}

/** Validates the form and turns it into a JMAP draft. */
export function checkCompose(fields: ComposeFields, identities: readonly Identity[]): ComposeCheck {
  const identity = identities.find((entry) => entry.id === fields.identityId);
  if (!identity) return { problem: 'no-identity', invalid: [], draft: null };
  const to = parseAddressList(fields.to);
  const cc = parseAddressList(fields.cc);
  const bcc = parseAddressList(fields.bcc);
  const replyTo = parseAddressList(fields.replyTo ?? '');
  const invalid = [...to.invalid, ...cc.invalid, ...bcc.invalid, ...replyTo.invalid];
  if (invalid.length > 0) return { problem: 'invalid-recipients', invalid, draft: null };
  if (to.valid.length + cc.valid.length + bcc.valid.length === 0)
    return { problem: 'no-recipients', invalid: [], draft: null };
  return {
    problem: null,
    invalid: [],
    draft: {
      identity: { name: identity.name, email: identity.email },
      to: to.valid,
      cc: cc.valid,
      bcc: bcc.valid,
      ...(replyTo.valid.length > 0 ? { replyTo: replyTo.valid } : {}),
      subject: fields.subject,
      textBody: fields.text,
      ...(fields.html !== undefined ? { htmlBody: fields.html } : {}),
      ...(fields.inReplyTo ? { inReplyTo: fields.inReplyTo } : {}),
      ...(fields.references ? { references: fields.references } : {}),
      ...(fields.attachments ? { attachments: fields.attachments } : {}),
      ...(fields.inlineImages?.length ? { inlineImages: fields.inlineImages } : {}),
      ...(fields.importance ? { importance: fields.importance } : {}),
      ...(fields.readReceipt ? { readReceipt: true } : {}),
      ...(fields.autocrypt ? { autocrypt: fields.autocrypt } : {}),
    },
  };
}

export interface Folders {
  drafts: string;
  sent: string;
}

export interface ComposerOptions {
  /** Seconds the server holds a sent message so it can be cancelled; 0 sends at once. */
  undoSeconds?: number;
  /** A draft the composer continues (opened from the Drafts folder): saving replaces it. */
  draftId?: string;
}

/**
 * Saves drafts and sends. A message is released by the server only after the undo window (or at
 * the chosen later time): the submission waits in the queue (`HOLDFOR`/`HOLDUNTIL`), so cancelling
 * works even if this tab is closed right after "Send".
 */
export class Composer {
  private draftId: string | null;
  private readonly undoSeconds: number;
  private readonly submitted = new Map<string, string>();

  constructor(
    private readonly api: Pick<
      MailApi,
      'saveDraft' | 'submit' | 'cancelSubmission' | 'updateEmails' | 'destroyEmails'
    > &
      Partial<Pick<MailApi, 'importDraft'>>,
    private readonly folders: Folders,
    options: ComposerOptions = {},
    private readonly now: () => Date = () => new Date(),
  ) {
    this.draftId = options.draftId ?? null;
    this.undoSeconds = options.undoSeconds ?? UNDO_SECONDS;
  }

  get savedDraft(): string | null {
    return this.draftId;
  }

  get canUndo(): boolean {
    return this.undoSeconds > 0;
  }

  /** Called with the id of the draft as soon as the server has it; the outbox notes it for a retry. */
  onSaved: ((draftId: string) => Promise<void>) | null = null;

  async saveDraft(draft: DraftInput): Promise<string> {
    this.draftId = await this.api.saveDraft(draft, this.folders.drafts, this.draftId ?? undefined);
    await this.onSaved?.(this.draftId);
    return this.draftId;
  }

  /** Saves a message built as bytes (an encrypted or signed one) as the draft. */
  async saveRawDraft(raw: Uint8Array): Promise<string> {
    if (!this.api.importDraft) throw new Error('this connection cannot store a message built as bytes');
    this.draftId = await this.api.importDraft(raw, this.folders.drafts, this.draftId ?? undefined);
    await this.onSaved?.(this.draftId);
    return this.draftId;
  }

  /** Sends a message built as bytes; `recipients` name the envelope, as the bytes do not say who is on Bcc. */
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

  /** Deletes the saved draft, if any (the person discarded the message). */
  async discard(): Promise<void> {
    if (!this.draftId) return;
    await this.api.destroyEmails([this.draftId]);
    this.draftId = null;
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
    // The sent message is no longer a draft of this composer; saving again must not replace it.
    this.draftId = null;
    return { submissionId, releaseAt };
  }

  /**
   * Cancels a waiting submission and returns the message to Drafts: submitting already moved it to
   * Sent, so the move and the `$draft` keyword are reverted.
   */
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
