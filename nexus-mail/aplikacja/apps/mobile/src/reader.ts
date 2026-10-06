import type { Email, MailApi } from '@nexus-mail/jmap-client';

/** A message opened on the phone: plain text only, so no remote content is ever loaded. */
export interface OpenedMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  receivedAt: string;
  text: string;
}

function addresses(list: Email['from']): string {
  return (list ?? [])
    .map((entry) => (entry.name ? `${entry.name} <${entry.email}>` : entry.email))
    .join(', ');
}

/** The text parts of the message, falling back to the preview when it has only HTML. */
export function plainText(email: Pick<Email, 'textBody' | 'bodyValues' | 'preview'>): string {
  const parts = email.textBody.map((part) =>
    part.partId ? email.bodyValues[part.partId]?.value : undefined,
  );
  const text = parts.filter((value): value is string => value !== undefined).join('\n');
  return text || email.preview;
}

/** Loads the message and marks it read. */
export async function openMessage(api: MailApi, id: string): Promise<OpenedMessage | null> {
  const { list } = await api.emails([id]);
  const email = list[0];
  if (!email) return null;
  if (!email.keywords.$seen) await api.updateEmails({ [id]: { 'keywords/$seen': true } });
  return {
    id,
    from: addresses(email.from),
    to: addresses(email.to),
    subject: email.subject ?? '',
    receivedAt: email.receivedAt,
    text: plainText(email),
  };
}
