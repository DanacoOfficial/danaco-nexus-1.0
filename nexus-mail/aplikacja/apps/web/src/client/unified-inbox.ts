import type { Email, MailApi, Mailbox } from '@nexus-mail/jmap-client';

/** A message of the combined inbox, with the account it lives in. */
export interface UnifiedEntry {
  accountId: string;
  account: string;
  email: Email;
}

/**
 * The newest messages of several inboxes as one list: each account's inbox is queried in one
 * request of its own, and the pages are merged by arrival time. An account that cannot be read
 * (network, permissions) is left out rather than hiding the others.
 */
export async function unifiedInbox(
  accounts: { api: Pick<MailApi, 'accountId' | 'mailboxes' | 'page'>; name: string }[],
  limit = 50,
): Promise<{ entries: UnifiedEntry[]; failed: string[] }> {
  const failed: string[] = [];
  const pages = await Promise.all(
    accounts.map(async ({ api, name }) => {
      try {
        const inbox = (await api.mailboxes()).list.find((mailbox: Mailbox) => mailbox.role === 'inbox');
        if (!inbox) return [];
        const page = await api.page({ filter: { inMailbox: inbox.id }, limit });
        return page.emails.list.map((email) => ({ accountId: api.accountId, account: name, email }));
      } catch {
        failed.push(name);
        return [];
      }
    }),
  );
  const entries = pages
    .flat()
    .sort((a, b) => b.email.receivedAt.localeCompare(a.email.receivedAt))
    .slice(0, limit);
  return { entries, failed };
}
