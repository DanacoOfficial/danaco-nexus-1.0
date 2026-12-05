// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/react/use-message-list.ts
// Responsibility:   Implements use-message-list.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { Email, Mailbox } from '@nexus-mail/jmap-client';
import { applyLocally, type MessageChange } from '../actions.js';
import { describeError, type HumanError } from '../errors.js';
import { type ListQuery, listFilters, MessagePager, type PageSource } from '../pager.js';

export interface MessageListState {
  items: readonly Email[];
  loading: boolean;
  exhausted: boolean;
  error: HumanError | null;
}

export interface MessageListBackend {
  /** Pages of the list; keep the object stable between renders (`useMemo`). */
  source: PageSource;
  /** Sends a change to the server (or queues it); the list has shown it already. */
  applyChange: (change: MessageChange) => Promise<unknown>;
}

/**
 * The message list of a folder or a search: pages load as the person scrolls, changes show at once and are
 * sent to the server, and the list loads again when the query changes or `revision` grows (new mail).
 */
export function useMessageList(
  backend: MessageListBackend,
  mailboxes: readonly Mailbox[],
  query: ListQuery,
  revision: number,
  /** Turns the name in a `label:` search into the keyword of the category; omit it and `label:` finds nothing. */
  labelKeyword?: (name: string) => string | undefined,
) {
  const pager = useRef<MessagePager | null>(null);
  const status = useRef<{ loading: boolean; error: HumanError | null }>({ loading: true, error: null });
  const [, redraw] = useReducer((value: number) => value + 1, 0);
  const latest = useRef({ query, mailboxes, labelKeyword });
  latest.current = { query, mailboxes, labelKeyword };
  const collapse = query.conversations !== false && query.search.trim() === '';
  const filterKey = `${query.mailboxId ?? ''}|${query.search}|${String(query.unreadOnly)}|${String(collapse)}`;
  const foldersKnown = mailboxes.length > 0;
  const { source, applyChange } = backend;

  const run = useCallback(async (target: MessagePager) => {
    status.current = { loading: true, error: null };
    redraw();
    try {
      await target.loadMore();
      if (pager.current === target) status.current = { loading: false, error: null };
    } catch (error) {
      if (pager.current === target) status.current = { loading: false, error: describeError(error) };
    }
    redraw();
  }, []);

  /** Starts the list over from the first page. */
  const restart = useCallback(() => {
    const { query: wanted, mailboxes: folders } = latest.current;
    const { filter, pinned } = listFilters(wanted, folders, new Date(), latest.current.labelKeyword);
    const wantedCollapse = wanted.conversations !== false && wanted.search.trim() === '';
    const next = new MessagePager(source, filter, undefined, pinned, wantedCollapse);
    pager.current = next;
    void run(next);
  }, [source, run]);

  useEffect(() => {
    // The first page waits for the folder list: it turns a search such as `in:praca` into folder ids.
    if (foldersKnown) restart();
  }, [restart, filterKey, revision, foldersKnown]);

  const loadMore = useCallback(() => {
    const current = pager.current;
    if (current && !current.exhausted && !status.current.loading) void run(current);
  }, [run]);

  /** Applies a change to the loaded messages first, then to the server; the list starts over if the server refuses. */
  const apply = useCallback(
    async (change: MessageChange) => {
      const current = pager.current;
      if (!current) return;
      const folder = latest.current.query.mailboxId;
      for (const [id, patch] of Object.entries(change.update)) {
        const target = patch['mailboxIds'] as Record<string, true> | undefined;
        if (target && folder !== null && !(folder in target)) current.remove([id]);
        else current.patch(id, (email) => applyLocally(email, patch));
      }
      current.remove(change.destroy);
      redraw();
      try {
        await applyChange(change);
      } catch (error) {
        restart();
        throw error;
      }
    },
    [applyChange, restart],
  );

  const current = pager.current;
  const state: MessageListState = {
    items: current?.items ?? [],
    loading: status.current.loading,
    exhausted: current?.exhausted ?? false,
    error: status.current.error,
  };
  return { state, loadMore, apply, reload: restart };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
