// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/unified-panel.tsx
// Responsibility:   Implements unified-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExternalDetail } from '../client/external-accounts';
import {
  UNIFIED_START,
  type UnifiedAction,
  type UnifiedCursor,
  type UnifiedEntry,
  type UnifiedFilter,
  type UnifiedInbox,
  type UnifiedPage,
} from '@nexus-mail/client-core';
import type { MessageKey } from '../i18n/messages';
import { ExternalMessageView } from './external-message-view';

export interface UnifiedPanelProps {
  t: Record<MessageKey, string>;
  inbox: Pick<UnifiedInbox, 'accounts' | 'load' | 'act'>;
  /** Reads one message of an account at another provider. */
  readMessage: (entry: UnifiedEntry) => Promise<ExternalDetail>;
  /** Sends a reply from an account at another provider. */
  sendReply: (entry: UnifiedEntry, message: ExternalDetail, text: string) => Promise<void>;
  /** Opens a JMAP account (its inbox) in the main view. */
  onOpenAccount: (accountId: string) => void;
  onAddAccount: () => void;
  onClose: () => void;
}

const ALL = '*';
const button = 'rounded-lg border border-line px-2 py-1 hover:bg-hover disabled:opacity-50';

function merge(current: readonly UnifiedEntry[], added: readonly UnifiedEntry[]): UnifiedEntry[] {
  const byKey = new Map(current.map((entry) => [entry.key, entry]));
  for (const entry of added) byKey.set(entry.key, entry);
  return [...byKey.values()].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** The inboxes of every account, whatever its provider, in one list with filters, actions and paging. */
export function UnifiedPanel({
  t,
  inbox,
  readMessage,
  sendReply,
  onOpenAccount,
  onAddAccount,
  onClose,
}: UnifiedPanelProps) {
  const accounts = inbox.accounts();
  const [account, setAccount] = useState(ALL);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState<UnifiedEntry[]>([]);
  const [failed, setFailed] = useState<UnifiedPage['failed']>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState(false);
  const [actionProblem, setActionProblem] = useState(false);
  const [open, setOpen] = useState<UnifiedEntry | null>(null);
  const cursor = useRef<UnifiedCursor>(UNIFIED_START);
  const generation = useRef(0);

  const filter = useCallback(
    (): UnifiedFilter => ({
      accountIds: account === ALL ? null : [account],
      unreadOnly,
      search: search.trim(),
    }),
    [account, unreadOnly, search],
  );

  const fetchPage = useCallback(
    async (restart: boolean) => {
      const mine = ++generation.current;
      setLoading(true);
      setProblem(false);
      try {
        const page = await inbox.load(filter(), restart ? UNIFIED_START : cursor.current);
        if (mine !== generation.current) return;
        cursor.current = page.cursor;
        setEntries((current) => merge(restart ? [] : current, page.entries));
        setFailed(page.failed);
        setHasMore(page.hasMore);
      } catch {
        if (mine === generation.current) setProblem(true);
      } finally {
        if (mine === generation.current) setLoading(false);
      }
    },
    [inbox, filter],
  );

  useEffect(() => {
    const timer = setTimeout(
      () => {
        void fetchPage(true);
      },
      search ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [fetchPage, search]);

  async function act(entry: UnifiedEntry, action: UnifiedAction) {
    setActionProblem(false);
    try {
      await inbox.act([entry], action);
    } catch {
      setActionProblem(true);
      return;
    }
    setEntries((current) =>
      action === 'archive' || action === 'trash'
        ? current.filter((item) => item.key !== entry.key)
        : current.map((item) =>
            item.key === entry.key
              ? {
                  ...item,
                  unread: action === 'mark-read' ? false : action === 'mark-unread' ? true : item.unread,
                  flagged: action === 'flag' ? true : action === 'unflag' ? false : item.flagged,
                }
              : item,
          ),
    );
  }

  const reasons = {
    auth: t.accountReasonAuth,
    unreachable: t.accountReasonUnreachable,
    other: t.accountReasonOther,
  };

  return (
    <section
      role="dialog"
      aria-labelledby="nm-unified-title"
      className="nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(680px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="nm-unified-title" className="text-lg font-semibold">
          {t.allInboxes}
        </h2>
        <button type="button" className={button} onClick={onAddAccount}>
          {t.unifiedAddAccount}
        </button>
      </div>
      {open ? (
        <ExternalMessageView
          t={t}
          entry={open}
          read={readMessage}
          send={sendReply}
          onBack={() => {
            setOpen(null);
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2">
              <span>{t.unifiedFilterAccount}</span>
              <select
                className="rounded-lg border border-line bg-canvas px-2 py-1"
                value={account}
                onChange={(event) => {
                  setAccount(event.target.value);
                }}
              >
                <option value={ALL}>{t.unifiedAllAccounts}</option>
                {accounts.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                    {entry.needsSignIn ? ` — ${t.accountNeedsSignIn}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(event) => {
                  setUnreadOnly(event.target.checked);
                }}
              />
              {t.unifiedUnreadOnly}
            </label>
            <input
              type="search"
              aria-label={t.unifiedSearch}
              placeholder={t.unifiedSearch}
              className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 py-1"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
            />
          </div>
          {problem ? (
            <p role="alert" className="text-danger">
              {t.error}
            </p>
          ) : null}
          {actionProblem ? (
            <p role="alert" className="text-danger">
              {t.unifiedActionFailed}
            </p>
          ) : null}
          {failed.length > 0 ? (
            <p role="status" className="text-muted">
              {t.accountsUnavailable}{' '}
              {failed.map((entry) => `${entry.name} (${reasons[entry.reason]})`).join(', ')}
            </p>
          ) : null}
          {loading && entries.length === 0 ? <p className="text-muted">{t.loading}</p> : null}
          {!loading && !problem && entries.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
          <ul className="flex flex-col gap-1" aria-label={t.list}>
            {entries.map((entry) => (
              <li key={entry.key} className="flex items-start gap-2 rounded-lg px-2 py-1 hover:bg-hover">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col text-left"
                  onClick={() => {
                    if (entry.source === 'jmap') onOpenAccount(entry.accountId);
                    else setOpen(entry);
                  }}
                >
                  <span className="truncate text-muted">
                    {entry.account} · {entry.from}
                  </span>
                  <span className={entry.unread ? 'truncate font-semibold' : 'truncate'}>
                    {entry.subject || t.noSubject}
                    {entry.unread ? <span className="nm-sr-only"> ({t.unread})</span> : null}
                    {entry.flagged ? <span className="nm-sr-only"> ({t.flagged})</span> : null}
                  </span>
                  {entry.snippet ? (
                    <span className="truncate text-sm text-muted">{entry.snippet}</span>
                  ) : null}
                </button>
                <span className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      void act(entry, entry.unread ? 'mark-read' : 'mark-unread');
                    }}
                  >
                    {entry.unread ? t.unifiedMarkRead : t.markUnread}
                  </button>
                  <button
                    type="button"
                    className={button}
                    aria-pressed={entry.flagged}
                    onClick={() => {
                      void act(entry, entry.flagged ? 'unflag' : 'flag');
                    }}
                  >
                    {t.flag}
                  </button>
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      void act(entry, 'archive');
                    }}
                  >
                    {t.archive}
                  </button>
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      void act(entry, 'trash');
                    }}
                  >
                    {t.delete}
                  </button>
                </span>
              </li>
            ))}
          </ul>
          {hasMore ? (
            <button
              type="button"
              className={`${button} self-center`}
              disabled={loading}
              onClick={() => {
                void fetchPage(false);
              }}
            >
              {t.unifiedLoadMore}
            </button>
          ) : null}
        </>
      )}
      <button type="button" className="self-end rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
