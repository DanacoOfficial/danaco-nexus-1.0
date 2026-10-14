import { JmapNetworkError } from '@nexus-mail/jmap-client';
import type { MailBackend } from '@nexus-mail/sync';

/**
 * Stands in for the mail server when the app starts without a connection: every request fails the way a
 * missing network does, so the repository answers from the local replica and keeps changes in the queue.
 */
export function offlineBackend(accountId: string): MailBackend & {
  conversation: () => Promise<never>;
} {
  const down = () => Promise.reject(new JmapNetworkError(new Error('no connection')));
  return {
    accountId,
    mailboxes: down,
    mailboxChanges: down,
    emails: down,
    emailChanges: down,
    page: down,
    updateEmails: down,
    destroyEmails: down,
    conversation: down,
  };
}
