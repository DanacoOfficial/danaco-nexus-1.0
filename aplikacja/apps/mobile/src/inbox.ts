import { bearer, type Email, JmapClient, MailApi } from '@nexus-mail/jmap-client';

/** One row of the message list on the phone. */
export interface InboxRow {
  id: string;
  from: string;
  subject: string;
  preview: string;
  receivedAt: string;
  unread: boolean;
}

export function toRow(
  email: Pick<Email, 'id' | 'from' | 'subject' | 'preview' | 'receivedAt' | 'keywords'>,
): InboxRow {
  const sender = email.from?.[0];
  return {
    id: email.id,
    from: sender?.name || sender?.email || '',
    subject: email.subject ?? '',
    preview: email.preview,
    receivedAt: email.receivedAt,
    unread: !email.keywords.$seen,
  };
}

/**
 * Opens the user's mail account with an access token from the session (bearer, RFC 6750). The
 * token source is asked again with `forceRefresh` after a 401; a null token means sign-in again.
 */
export async function openMail(
  sessionUrl: string,
  token: (forceRefresh: boolean) => Promise<string | null>,
  fetchImpl?: typeof fetch,
): Promise<MailApi> {
  const client = new JmapClient({
    sessionUrl,
    authorization: bearer(async (forceRefresh) => {
      const value = await token(forceRefresh);
      if (!value) throw new Error('signed out');
      return value;
    }),
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
  return MailApi.open(client);
}

/** The newest messages of the inbox. */
export async function inbox(api: MailApi, limit = 50): Promise<InboxRow[]> {
  const { list } = await api.mailboxes();
  const box = list.find((mailbox) => mailbox.role === 'inbox');
  if (!box) return [];
  const { emails } = await api.page({ filter: { inMailbox: box.id }, limit });
  return emails.list.map(toRow);
}
