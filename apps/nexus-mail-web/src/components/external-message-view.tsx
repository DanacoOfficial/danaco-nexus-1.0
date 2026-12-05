// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/external-message-view.tsx
// Responsibility:   Implements external-message-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useEffect, useState } from 'react';
import type { ExternalDetail } from '../client/external-accounts';
import type { UnifiedEntry } from '@nexus-mail/client-core';
import type { MessageKey } from '../i18n/messages';

export interface ExternalMessageViewProps {
  t: Record<MessageKey, string>;
  entry: UnifiedEntry;
  read: (entry: UnifiedEntry) => Promise<ExternalDetail>;
  send: (entry: UnifiedEntry, message: ExternalDetail, text: string) => Promise<void>;
  onBack: () => void;
}

/**
 * A message of an account at another provider, as plain text: HTML from such a provider is never put
 * into the page, so nothing in it can run or load remote content. A short reply goes from the same account.
 */
export function ExternalMessageView({ t, entry, read, send, onBack }: ExternalMessageViewProps) {
  const [message, setMessage] = useState<ExternalDetail | null>(null);
  const [problem, setProblem] = useState(false);
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  useEffect(() => {
    let cancelled = false;
    read(entry).then(
      (loaded) => {
        if (!cancelled) setMessage(loaded);
      },
      () => {
        if (!cancelled) setProblem(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [entry, read]);

  async function submit(loaded: ExternalDetail) {
    setStatus('sending');
    try {
      await send(entry, loaded, reply.trim());
      setReply('');
      setStatus('sent');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <article className="flex flex-col gap-3" aria-label={entry.subject || t.noSubject}>
      <button type="button" className="self-start rounded-lg px-2 py-1 hover:bg-hover" onClick={onBack}>
        {t.unifiedBack}
      </button>
      <h3 className="text-base font-semibold">{entry.subject || t.noSubject}</h3>
      <p className="text-sm text-muted">
        {entry.account} · {entry.from} · {entry.receivedAt.slice(0, 16).replace('T', ' ')}
      </p>
      {problem ? (
        <p role="alert" className="text-danger">
          {t.error}
        </p>
      ) : null}
      {!message && !problem ? <p className="text-muted">{t.loading}</p> : null}
      {message ? (
        <>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-canvas p-3 font-sans">
            {message.text}
          </pre>
          {message.attachments.length > 0 ? (
            <p className="text-sm text-muted">
              {t.attachment}: {message.attachments.map((attachment) => attachment.name).join(', ')}
            </p>
          ) : null}
        </>
      ) : null}
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (message && reply.trim()) void submit(message);
        }}
      >
        <label className="flex flex-col gap-1">
          {t.unifiedReply}
          <textarea
            rows={4}
            className="rounded-lg border border-line bg-canvas px-3 py-2"
            value={reply}
            onChange={(event) => {
              setReply(event.target.value);
              setStatus('idle');
            }}
          />
        </label>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-lg bg-accent px-3 py-2 text-on-accent disabled:opacity-50"
            disabled={!message || reply.trim() === '' || status === 'sending'}
          >
            {t.send}
          </button>
          {status === 'sent' ? <span role="status">{t.unifiedReplySent}</span> : null}
          {status === 'failed' ? <span role="alert">{t.sendFailed}</span> : null}
        </div>
      </form>
    </article>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
