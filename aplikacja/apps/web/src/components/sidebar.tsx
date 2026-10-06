'use client';

import type { Mailbox } from '@nexus-mail/jmap-client';
import type { MessageKey } from '../i18n/messages';

const ORDER = ['inbox', 'drafts', 'sent', 'archive', 'junk', 'trash'];

function rank(mailbox: Mailbox): number {
  const index = mailbox.role ? ORDER.indexOf(mailbox.role) : -1;
  return index === -1 ? ORDER.length : index;
}

export interface SidebarProps {
  t: Record<MessageKey, string>;
  mailboxes: readonly Mailbox[];
  current: string | null;
  onOpen: (id: string) => void;
  onCompose: () => void;
  onDrop: (ids: string[], target: string) => void;
}

/** Folder list: system folders first in a fixed order, then the user's folders alphabetically. */
export function Sidebar({ t, mailboxes, current, onOpen, onCompose, onDrop }: SidebarProps) {
  const sorted = [...mailboxes].sort(
    (a, b) => rank(a) - rank(b) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );
  return (
    <nav className="flex min-h-0 flex-col gap-2 p-3 max-lg:hidden" aria-label={t.folders}>
      <button
        type="button"
        onClick={onCompose}
        className="mb-2 rounded-xl bg-accent px-4 py-3 font-semibold text-on-accent"
      >
        {t.compose}
      </button>
      <ul className="flex flex-col gap-0.5 overflow-y-auto">
        {sorted.map((mailbox) => (
          <li key={mailbox.id}>
            <button
              type="button"
              aria-current={mailbox.id === current ? 'page' : undefined}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-hover ${mailbox.id === current ? 'bg-selected font-semibold' : ''}`}
              onClick={() => {
                onOpen(mailbox.id);
              }}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes('application/x-nexus-emails')) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                const ids: unknown = JSON.parse(
                  event.dataTransfer.getData('application/x-nexus-emails') || '[]',
                );
                if (Array.isArray(ids))
                  onDrop(
                    ids.filter((id): id is string => typeof id === 'string'),
                    mailbox.id,
                  );
              }}
            >
              <span className="truncate">{mailbox.name}</span>
              {mailbox.unreadEmails > 0 ? <span className="text-muted">{mailbox.unreadEmails}</span> : null}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
