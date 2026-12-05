// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/react/use-message-list.test.tsx
// Responsibility:   Implements use-message-list.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { Email, Mailbox, PageRequest } from '@nexus-mail/jmap-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import { useMessageList } from './use-message-list.js';

afterEach(cleanup);

const email = (id: string): Email => ({ id, keywords: {}, mailboxIds: { inbox: true } }) as unknown as Email;
const folders = [{ id: 'inbox', name: 'Inbox', role: 'inbox' }] as Mailbox[];
const query = { mailboxId: 'inbox', search: '', unreadOnly: false };

function backend(ids: string[]) {
  const requests: PageRequest[] = [];
  return {
    requests,
    source: {
      page: (request: PageRequest) => {
        requests.push(request);
        const list = ids.map(email);
        return Promise.resolve({
          query: {
            accountId: 'a',
            queryState: 'q',
            canCalculateChanges: false,
            position: 0,
            ids,
            total: ids.length,
          },
          emails: { accountId: 'a', state: 's', list, notFound: [] },
        });
      },
    },
    applyChange: vi.fn(() => Promise.resolve()),
  };
}

describe('useMessageList', () => {
  it('waits for the folders, then loads the first page', async () => {
    const mail = backend(['1', '2']);
    const { result, rerender } = renderHook(({ list }) => useMessageList(mail, list, query, 0), {
      initialProps: { list: [] as Mailbox[] },
    });
    expect(mail.requests).toHaveLength(0);
    rerender({ list: folders });
    await waitFor(() => {
      expect(result.current.state.items.map((item) => item.id)).toEqual(['1', '2']);
    });
    expect(result.current.state.loading).toBe(false);
    // A folder list asks twice: for the pinned block that stays on top, then for everything else.
    expect(mail.requests[0]).toMatchObject({
      filter: { operator: 'AND', conditions: [{ inMailbox: 'inbox' }, { hasKeyword: '$pinned' }] },
      position: 0,
    });
    expect(mail.requests[1]).toMatchObject({
      filter: { operator: 'AND', conditions: [{ inMailbox: 'inbox' }, { notKeyword: '$pinned' }] },
      position: 0,
    });
  });

  it('starts over when the query or the revision changes', async () => {
    const mail = backend(['1']);
    const { rerender } = renderHook(
      ({ revision, search }) => useMessageList(mail, folders, { ...query, search }, revision),
      { initialProps: { revision: 0, search: '' } },
    );
    // Each start of a folder list is two requests (the pinned block and the rest); a search has no pinned block.
    await waitFor(() => {
      expect(mail.requests).toHaveLength(2);
    });
    rerender({ revision: 1, search: '' });
    await waitFor(() => {
      expect(mail.requests).toHaveLength(4);
    });
    rerender({ revision: 1, search: 'from:anna' });
    await waitFor(() => {
      expect(mail.requests).toHaveLength(5);
    });
  });

  it('lists a folder as conversations unless the person switched that off, and a search as messages', async () => {
    const mail = backend(['1']);
    const { rerender } = renderHook(
      ({ conversations, search }) => useMessageList(mail, folders, { ...query, search, conversations }, 0),
      { initialProps: { conversations: true, search: '' } },
    );
    await waitFor(() => {
      expect(mail.requests).toHaveLength(2);
    });
    expect(mail.requests[1]).toMatchObject({ collapseThreads: true });
    rerender({ conversations: false, search: '' });
    await waitFor(() => {
      expect(mail.requests).toHaveLength(4);
    });
    expect(mail.requests[3]).toMatchObject({ collapseThreads: false });
    rerender({ conversations: true, search: 'from:anna' });
    await waitFor(() => {
      expect(mail.requests).toHaveLength(5);
    });
    expect(mail.requests[4]).toMatchObject({ collapseThreads: false });
  });

  it('shows a change at once, removes what leaves the folder and sends it', async () => {
    const mail = backend(['1', '2']);
    const { result } = renderHook(() => useMessageList(mail, folders, query, 0));
    await waitFor(() => {
      expect(result.current.state.items).toHaveLength(2);
    });
    await act(async () => {
      await result.current.apply({
        update: { '1': { 'keywords/$seen': true }, '2': { mailboxIds: { trash: true } } },
        destroy: [],
      });
    });
    expect(result.current.state.items.map((item) => item.id)).toEqual(['1']);
    expect(result.current.state.items[0]?.keywords).toEqual({ $seen: true });
    expect(mail.applyChange).toHaveBeenCalledTimes(1);
    await act(async () => {
      await result.current.apply({ update: {}, destroy: ['1'] });
    });
    expect(result.current.state.items).toEqual([]);
  });

  it('reloads and passes the error on when sending a change fails', async () => {
    const mail = backend(['1']);
    mail.applyChange.mockRejectedValueOnce(new Error('refused'));
    const { result } = renderHook(() => useMessageList(mail, folders, query, 0));
    await waitFor(() => {
      expect(result.current.state.items).toHaveLength(1);
    });
    await act(async () => {
      await expect(
        result.current.apply({ update: { '1': { 'keywords/$seen': true } }, destroy: [] }),
      ).rejects.toThrow('refused');
    });
    // The first load was two requests (pinned block and the rest), the reload after the refusal two more.
    await waitFor(() => {
      expect(mail.requests).toHaveLength(4);
    });
  });

  it('describes a failed load for the person and loads more only while there is more', async () => {
    const failing = {
      source: { page: () => Promise.reject(new JmapNetworkError(new Error('x'))) },
      applyChange: () => Promise.resolve(),
    };
    const { result } = renderHook(() => useMessageList(failing, folders, query, 0));
    await waitFor(() => {
      expect(result.current.state.error?.key).toBe('errors.network');
    });
    act(() => {
      result.current.loadMore();
    });
    const mail = backend(['1']);
    const second = renderHook(() => useMessageList(mail, folders, query, 0));
    await waitFor(() => {
      expect(second.result.current.state.exhausted).toBe(true);
    });
    act(() => {
      second.result.current.loadMore();
    });
    // Nothing more was asked for: only the pinned block and the first page.
    expect(mail.requests).toHaveLength(2);
  });

  it('can be reloaded by hand and ignores a change before the first page', async () => {
    const mail = backend(['1']);
    const { result } = renderHook(() => useMessageList(mail, [], query, 0));
    await act(async () => {
      await result.current.apply({ update: {}, destroy: [] });
    });
    expect(mail.applyChange).not.toHaveBeenCalled();
    const loaded = renderHook(() => useMessageList(mail, folders, query, 0));
    await waitFor(() => {
      expect(loaded.result.current.state.items).toHaveLength(1);
    });
    act(() => {
      loaded.result.current.reload();
    });
    await waitFor(() => {
      expect(mail.requests.length).toBeGreaterThanOrEqual(2);
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
