'use client';

import { formatAddress, MESSAGE_FRAME_SANDBOX } from '@nexus-mail/domain';
import type { Email, MailApi } from '@nexus-mail/jmap-client';
import { useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';

/** Plain text of a message: its text parts joined, as fetched with `fetchTextBodyValues`. */
export function bodyText(email: Pick<Email, 'textBody' | 'bodyValues' | 'preview'>): string {
  const parts = email.textBody.map((part) =>
    part.partId ? email.bodyValues[part.partId]?.value : undefined,
  );
  const text = parts.filter((value): value is string => value !== undefined).join('\n');
  return text || email.preview;
}

export function currentTheme(): 'light' | 'dark' {
  const theme = document.documentElement.dataset['theme'];
  return theme === 'dark' || theme === 'amoled' || theme === 'midnight' ? 'dark' : 'light';
}

export interface ReaderPaneProps {
  t: Record<MessageKey, string>;
  email: Email;
  api: Pick<MailApi, 'emails' | 'accountId' | 'conversation'>;
  onArchive: () => void;
  onDelete: () => void;
  onSpam: () => void;
  onFlag: () => void;
  onUnread: () => void;
  onReply: (full: Email, all: boolean) => void;
  onForward: (full: Email) => void;
  /** Opens the assistant on this conversation (oldest first); absent when no assistant is deployed. */
  onAssistant?: (conversation: Email[]) => void;
}

/**
 * Message reader. The body is rendered by the BFF (`/api/render`, ADR-0020) into a sandboxed frame
 * without scripts; remote images stay blocked until the reader asks for them.
 */
export function ReaderPane({
  t,
  email,
  api,
  onArchive,
  onDelete,
  onSpam,
  onFlag,
  onUnread,
  onReply,
  onForward,
  onAssistant,
}: ReaderPaneProps) {
  const [full, setFull] = useState<Email | null>(null);
  const [remote, setRemote] = useState(false);
  const [blocked, setBlocked] = useState(0);
  const [thread, setThread] = useState<Email[]>([]);
  const src = `/api/render?account=${encodeURIComponent(api.accountId)}&email=${encodeURIComponent(email.id)}&theme=${currentTheme()}${remote ? '&remote=1' : ''}`;

  useEffect(() => {
    let cancelled = false;
    setFull(null);
    setRemote(false);
    void api.emails([email.id]).then((response) => {
      if (!cancelled) setFull(response.list[0] ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [api, email.id]);

  useEffect(() => {
    let cancelled = false;
    setThread([]);
    void api.conversation(email.threadId).then((messages) => {
      if (!cancelled) setThread(messages.filter((message) => message.id !== email.id));
    });
    return () => {
      cancelled = true;
    };
  }, [api, email.id, email.threadId]);

  useEffect(() => {
    let cancelled = false;
    setBlocked(0);
    void fetch(src, { method: 'HEAD' }).then((response) => {
      if (!cancelled) setBlocked(Number(response.headers.get('x-nexus-blocked-remote') ?? '0'));
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  const action = 'rounded-lg px-3 py-1.5 hover:bg-hover disabled:opacity-50';
  return (
    <article className="flex min-h-0 flex-1 flex-col bg-surface" aria-labelledby="nm-reader-subject">
      <div className="flex flex-wrap gap-1 border-b border-line px-4 py-2" role="toolbar" aria-label={t.list}>
        <button
          type="button"
          className={action}
          disabled={!full}
          onClick={() => {
            if (full) onReply(full, false);
          }}
        >
          {t.reply}
        </button>
        <button
          type="button"
          className={action}
          disabled={!full}
          onClick={() => {
            if (full) onReply(full, true);
          }}
        >
          {t.replyAll}
        </button>
        <button
          type="button"
          className={action}
          disabled={!full}
          onClick={() => {
            if (full) onForward(full);
          }}
        >
          {t.forward}
        </button>
        {onAssistant ? (
          <button
            type="button"
            className={action}
            disabled={!full}
            onClick={() => {
              if (full)
                onAssistant([...thread, full].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)));
            }}
          >
            {t.assistant}
          </button>
        ) : null}
        <button type="button" className={action} onClick={onArchive}>
          {t.archive}
        </button>
        <button type="button" className={action} onClick={onSpam}>
          {t.spam}
        </button>
        <button type="button" className={action} onClick={onDelete}>
          {t.delete}
        </button>
        <button
          type="button"
          className={action}
          aria-pressed={Boolean(email.keywords['$flagged'])}
          onClick={onFlag}
        >
          {t.flag}
        </button>
        <button type="button" className={action} onClick={onUnread}>
          {t.markUnread}
        </button>
      </div>
      <header className="flex flex-col gap-1 px-6 pt-5 pb-3">
        <h1 id="nm-reader-subject" className="text-xl font-semibold">
          {email.subject || t.noSubject}
        </h1>
        <p>
          <span className="text-muted">{t.from}: </span>
          {(email.from ?? []).map(formatAddress).join(', ')}
        </p>
        <p className="text-muted">
          {t.to}: {(email.to ?? []).map(formatAddress).join(', ')}
          {email.cc?.length ? ` · ${t.cc}: ${email.cc.map(formatAddress).join(', ')}` : ''}
        </p>
      </header>
      {thread.length ? (
        <details className="mx-6 mb-2 rounded-lg border border-line">
          <summary className="cursor-pointer px-3 py-2 text-muted">
            {t.conversation} ({thread.length + 1})
          </summary>
          <ol className="flex flex-col divide-y divide-line">
            {thread.map((message) => (
              <li key={message.id} className="px-3 py-2">
                <p className="font-semibold">{(message.from ?? []).map(formatAddress).join(', ')}</p>
                <p className="whitespace-pre-wrap text-muted">{bodyText(message)}</p>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      {blocked > 0 && !remote ? (
        <p
          role="status"
          className="mx-6 mb-2 flex items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2"
        >
          <span>{t.loadImages}</span>
          <button
            type="button"
            className="font-semibold text-accent"
            onClick={() => {
              setRemote(true);
            }}
          >
            {t.showImages}
          </button>
        </p>
      ) : null}
      <iframe
        title={email.subject || t.noSubject}
        src={src}
        sandbox={MESSAGE_FRAME_SANDBOX}
        className="min-h-0 w-full flex-1 border-0 bg-surface"
      />
      {full?.attachments.length ? (
        <ul className="flex flex-wrap gap-2 border-t border-line px-6 py-3" aria-label={t.attachment}>
          {full.attachments.map((part) => (
            <li key={part.blobId ?? part.partId} className="rounded-lg border border-line px-3 py-1.5">
              <a
                href={`/jmap/download/${encodeURIComponent(api.accountId)}/${encodeURIComponent(part.blobId ?? '')}/${encodeURIComponent(part.name ?? 'attachment')}?accept=${encodeURIComponent(part.type)}`}
                download={part.name ?? true}
              >
                {part.name ?? part.type}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
