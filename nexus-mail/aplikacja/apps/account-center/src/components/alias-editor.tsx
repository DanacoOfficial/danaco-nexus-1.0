'use client';

import { useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { problemMessage } from '../lib/problems';

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

/** Aliases of one mailbox: add and remove addresses that deliver to it. */
export function AliasEditor({
  t,
  mailboxId,
  aliases,
  onChange,
}: {
  t: Record<MessageKey, string>;
  mailboxId: string;
  aliases: readonly string[];
  onChange: (aliases: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const [failure, setFailure] = useState<string | null>(null);

  async function save(next: string[]) {
    setFailure(null);
    const response = await fetch(withBasePath(`/api/mailboxes/${encodeURIComponent(mailboxId)}/aliases`), {
      method: 'PUT',
      headers: HEADERS,
      body: JSON.stringify({ aliases: next }),
    });
    if (!response.ok) {
      setFailure(await problemMessage(response, t));
      return;
    }
    const body = (await response.json().catch(() => ({}))) as { aliases?: string[] };
    setDraft('');
    onChange(body.aliases ?? next);
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      <span className="text-muted">{t.aliases}</span>
      <ul className="flex flex-wrap gap-2">
        {aliases.map((alias) => (
          <li key={alias} className="flex items-center gap-1 rounded-full bg-subtle px-3 py-1">
            <span>{alias}</span>
            <button
              type="button"
              aria-label={`${t.removeAlias} ${alias}`}
              onClick={() => void save(aliases.filter((entry) => entry !== alias))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim()) void save([...aliases, draft.trim()]);
        }}
      >
        <label className="flex flex-1 flex-col">
          <span className="nm-sr-only">{t.newAlias}</span>
          <input
            className="rounded-lg border border-line bg-canvas px-3 py-1"
            value={draft}
            placeholder={t.newAlias}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="rounded-lg px-3 py-1 text-accent">
          {t.addAlias}
        </button>
      </form>
      {failure ? (
        <p role="alert" className="text-danger">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
