import type { MailApi } from '@nexus-mail/jmap-client';

export interface Outgoing {
  to: string;
  subject: string;
  text: string;
}

export type SendResult =
  { sent: true } | { sent: false; reason: 'no-recipient' | 'no-identity' | 'no-mailbox' };

const ADDRESS = /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/;

/** Recipients typed as a comma- or semicolon-separated list; invalid entries are dropped. */
export function recipients(value: string): string[] {
  return value
    .split(/[,;]/)
    .map((entry) => entry.trim())
    .filter((entry) => ADDRESS.test(entry));
}

/** Saves the message as a draft and submits it with the user's first identity. */
export async function send(api: MailApi, message: Outgoing): Promise<SendResult> {
  const to = recipients(message.to);
  if (to.length === 0) return { sent: false, reason: 'no-recipient' };
  const [{ list: identities }, { list: mailboxes }] = await Promise.all([api.identities(), api.mailboxes()]);
  const identity = identities[0];
  if (!identity) return { sent: false, reason: 'no-identity' };
  const drafts = mailboxes.find((mailbox) => mailbox.role === 'drafts');
  const sent = mailboxes.find((mailbox) => mailbox.role === 'sent');
  if (!drafts || !sent) return { sent: false, reason: 'no-mailbox' };
  const emailId = await api.saveDraft(
    {
      identity,
      to: to.map((email) => ({ email })),
      subject: message.subject,
      textBody: message.text,
    },
    drafts.id,
  );
  await api.submit({ emailId, identityId: identity.id, draftsMailboxId: drafts.id, sentMailboxId: sent.id });
  return { sent: true };
}
