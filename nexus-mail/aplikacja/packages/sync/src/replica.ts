import type { Email } from '@nexus-mail/jmap-client';

export interface ReplicaQuery {
  /** Folder to list; null lists every message. */
  mailboxId: string | null;
  /** Matched against sender, subject and preview (offline search). */
  text?: string;
  /** One row per conversation, showing its newest message. */
  collapseThreads: boolean;
  /** Messages with this keyword come first. */
  pinnedKeyword?: string;
  position: number;
  limit: number;
}

export interface ReplicaPage {
  ids: string[];
  total: number;
  emails: Email[];
}

function matches(email: Email, text: string): boolean {
  const needle = text.toLowerCase();
  const people = (email.from ?? []).map((address) => `${address.name ?? ''} ${address.email}`).join(' ');
  return `${email.subject ?? ''} ${email.preview} ${people}`.toLowerCase().includes(needle);
}

/**
 * The list the server would give, computed from the messages the replica holds: shown before the
 * network answers, and instead of it while offline.
 */
export function readReplica(all: readonly Email[], query: ReplicaQuery): ReplicaPage {
  let rows = all.filter(
    (email) =>
      (query.mailboxId === null || email.mailboxIds[query.mailboxId]) &&
      (!query.text || matches(email, query.text)),
  );
  rows = [...rows].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt) || a.id.localeCompare(b.id));
  if (query.collapseThreads) {
    const seen = new Set<string>();
    rows = rows.filter((email) => {
      if (seen.has(email.threadId)) return false;
      seen.add(email.threadId);
      return true;
    });
  }
  const { pinnedKeyword } = query;
  if (pinnedKeyword) {
    const pinned = rows.filter((email) => email.keywords[pinnedKeyword]);
    rows = [...pinned, ...rows.filter((email) => !email.keywords[pinnedKeyword])];
  }
  const page = rows.slice(query.position, query.position + query.limit);
  return { ids: page.map((email) => email.id), total: rows.length, emails: page };
}
