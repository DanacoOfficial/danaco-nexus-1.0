'use client';

import { formatAddress } from '@nexus-mail/domain';
import { useEffect, useState } from 'react';
import type { UnifiedEntry } from '../client/unified-inbox';
import type { MessageKey } from '../i18n/messages';

export interface UnifiedPanelProps {
  t: Record<MessageKey, string>;
  load: () => Promise<{ entries: UnifiedEntry[]; failed: string[] }>;
  /** Opens the account a message belongs to. */
  onOpenAccount: (accountId: string) => void;
  onClose: () => void;
}

/** The newest messages of every inbox the user can read, in one list. */
export function UnifiedPanel({ t, load, onOpenAccount, onClose }: UnifiedPanelProps) {
  const [result, setResult] = useState<{ entries: UnifiedEntry[]; failed: string[] } | null>(null);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    load().then(setResult, () => {
      setProblem(true);
    });
  }, [load]);

  return (
    <section
      role="dialog"
      aria-labelledby="nm-unified-title"
      className="nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(620px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl"
    >
      <h2 id="nm-unified-title" className="text-lg font-semibold">
        {t.allInboxes}
      </h2>
      {!result && !problem ? <p className="text-muted">{t.loading}</p> : null}
      {problem ? (
        <p role="alert" className="text-danger">
          {t.error}
        </p>
      ) : null}
      {result?.failed.length ? (
        <p role="status" className="text-muted">
          {t.accountsUnavailable} {result.failed.join(', ')}
        </p>
      ) : null}
      {result?.entries.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
      <ul className="flex flex-col gap-1">
        {(result?.entries ?? []).map((entry) => (
          <li key={`${entry.accountId}:${entry.email.id}`}>
            <button
              type="button"
              className="flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-hover"
              onClick={() => {
                onOpenAccount(entry.accountId);
              }}
            >
              <span className="text-muted">
                {entry.account} · {(entry.email.from ?? []).map(formatAddress).join(', ')}
              </span>
              <span className="font-semibold">{entry.email.subject || t.noSubject}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="self-end rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}
