import { parseAddressList } from '@nexus-mail/domain';
import type { DraftInput, Identity, MailApi } from '@nexus-mail/jmap-client';

/** Seconds a sent message waits in the server queue so "Undo" can still cancel it. */
export const UNDO_SECONDS = 10;

export interface ComposeFields {
  identityId: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  text: string;
  html?: string;
  inReplyTo?: string[];
  references?: string[];
  attachments?: DraftInput['attachments'];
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
  const invalid = [...to.invalid, ...cc.invalid, ...bcc.invalid];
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
      subject: fields.subject,
      textBody: fields.text,
      ...(fields.html !== undefined ? { htmlBody: fields.html } : {}),
      ...(fields.inReplyTo ? { inReplyTo: fields.inReplyTo } : {}),
      ...(fields.references ? { references: fields.references } : {}),
      ...(fields.attachments ? { attachments: fields.attachments } : {}),
    },
  };
}

export interface Folders {
  drafts: string;
  sent: string;
}

/**
 * Saves drafts and sends. Every message is released by the server only after the undo window (or
 * at the chosen later time): the submission waits in the queue (`HOLDFOR`/`HOLDUNTIL`), so cancelling
 * works even if this tab is closed right after "Send".
 */
export class Composer {
  private draftId: string | null = null;
  private readonly submitted = new Map<string, string>();

  constructor(
    private readonly api: Pick<MailApi, 'saveDraft' | 'submit' | 'cancelSubmission' | 'updateEmails'>,
    private readonly folders: Folders,
    private readonly now: () => Date = () => new Date(),
  ) {}

  get savedDraft(): string | null {
    return this.draftId;
  }

  async saveDraft(draft: DraftInput): Promise<string> {
    this.draftId = await this.api.saveDraft(draft, this.folders.drafts, this.draftId ?? undefined);
    return this.draftId;
  }

  async send(
    draft: DraftInput,
    identityId: string,
    sendAt?: Date,
  ): Promise<{ submissionId: string; releaseAt: Date }> {
    const emailId = await this.saveDraft(draft);
    const releaseAt = sendAt ?? new Date(this.now().getTime() + UNDO_SECONDS * 1000);
    const recipients = [...draft.to, ...(draft.cc ?? []), ...(draft.bcc ?? [])].map(
      (address) => address.email,
    );
    const submissionId = await this.api.submit({
      emailId,
      identityId,
      draftsMailboxId: this.folders.drafts,
      sentMailboxId: this.folders.sent,
      sendAt: sendAt
        ? { at: sendAt, from: draft.identity.email, recipients }
        : { holdForSeconds: UNDO_SECONDS, from: draft.identity.email, recipients },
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
