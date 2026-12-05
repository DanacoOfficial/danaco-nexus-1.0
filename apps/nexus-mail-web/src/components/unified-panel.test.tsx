// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/unified-panel.test.tsx
// Responsibility:   Implements unified-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExternalDetail } from '../client/external-accounts';
import { UNIFIED_START, type UnifiedEntry, type UnifiedPage } from '@nexus-mail/client-core';
import { messages } from '../i18n/messages';
import { UnifiedPanel, type UnifiedPanelProps } from './unified-panel';

const t = messages('pl');

const entry = (over: Partial<UnifiedEntry> = {}): UnifiedEntry => ({
  key: 'a1:1',
  source: 'jmap',
  accountId: 'a1',
  account: 'jan@example.com',
  id: '1',
  folderId: 'inbox',
  subject: 'Plan',
  from: 'Anna',
  receivedAt: '2026-09-30T08:00:00Z',
  snippet: 'Podgląd planu',
  unread: true,
  flagged: false,
  hasAttachments: false,
  ...over,
});

const external = entry({
  key: 'x1:9',
  source: 'external',
  accountId: 'x1',
  account: 'ewa@example.org',
  id: '9',
  folderId: 'INBOX',
  subject: 'Z zewnątrz',
  receivedAt: '2026-09-30T09:00:00Z',
});

const detail: ExternalDetail = {
  id: '9',
  folderId: 'INBOX',
  subject: 'Z zewnątrz',
  from: { name: 'Ewa', email: 'ewa@example.org' },
  to: [],
  receivedAt: '2026-09-30T09:00:00Z',
  snippet: '',
  unread: true,
  flagged: false,
  hasAttachments: true,
  cc: [],
  messageId: '<m@example.org>',
  text: 'Treść wiadomości',
  html: '<script>alert(1)</script>',
  attachments: [{ name: 'umowa.pdf', contentType: 'application/pdf', size: 10 }],
};

function page(entries: UnifiedEntry[], overrides: Partial<UnifiedPage> = {}): UnifiedPage {
  return {
    entries,
    failed: [],
    cursor: { jmap: { a1: null }, external: null },
    hasMore: false,
    ...overrides,
  };
}

function setup(pages: UnifiedPage[], overrides: Partial<UnifiedPanelProps> = {}) {
  const load = vi.fn<(filter: unknown, cursor: unknown) => Promise<UnifiedPage>>(() =>
    Promise.resolve(pages.shift() ?? page([])),
  );
  const act = vi.fn<(entries: unknown, action: unknown) => Promise<void>>(() => Promise.resolve());
  const props: UnifiedPanelProps = {
    t,
    inbox: {
      accounts: () => [
        { id: 'a1', name: 'jan@example.com', source: 'jmap', needsSignIn: false },
        { id: 'x1', name: 'ewa@example.org', source: 'external', needsSignIn: true },
      ],
      load: load as never,
      act: act as never,
    },
    readMessage: vi.fn(() => Promise.resolve(detail)),
    sendReply: vi.fn(() => Promise.resolve()),
    onOpenAccount: vi.fn(),
    onAddAccount: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<UnifiedPanel {...props} />);
  return { props, load, act };
}

afterEach(cleanup);

describe('UnifiedPanel', () => {
  it('lists messages of every account, reports unavailable ones and opens a JMAP account', async () => {
    const { props } = setup([
      page([entry(), entry({ key: 'a1:2', id: '2', subject: '', unread: false })], {
        failed: [{ accountId: 'x1', name: 'ewa@example.org', reason: 'auth' }],
      }),
    ]);
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText('Plan')).toBeTruthy();
    expect(screen.getByText(t.noSubject)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain(`ewa@example.org (${t.accountReasonAuth})`);
    fireEvent.click(screen.getByText('Plan'));
    expect(props.onOpenAccount).toHaveBeenCalledWith('a1');
    fireEvent.click(screen.getByText(t.unifiedAddAccount));
    expect(props.onAddAccount).toHaveBeenCalled();
    fireEvent.click(screen.getAllByText(t.close)[0]!);
    expect(props.onClose).toHaveBeenCalled();
  });

  it('shows an empty list and a failure, and marks an account that needs a new sign-in', async () => {
    const { load } = setup([page([])]);
    expect(await screen.findByText(t.empty)).toBeTruthy();
    expect(screen.getByText(`ewa@example.org — ${t.accountNeedsSignIn}`)).toBeTruthy();
    cleanup();
    const failing = vi.fn(() => Promise.reject(new Error('down')));
    render(
      <UnifiedPanel
        t={t}
        inbox={{ accounts: () => [], load: failing as never, act: vi.fn() as never }}
        readMessage={vi.fn()}
        sendReply={vi.fn()}
        onOpenAccount={vi.fn()}
        onAddAccount={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('asks again with the chosen account, the unread filter and the search text', async () => {
    const { load } = setup([page([entry()]), page([entry()]), page([entry()]), page([entry()])]);
    await screen.findByText('Plan');
    fireEvent.change(screen.getByLabelText(t.unifiedFilterAccount), { target: { value: 'a1' } });
    await waitFor(() => {
      expect(load).toHaveBeenLastCalledWith(
        { accountIds: ['a1'], unreadOnly: false, search: '' },
        UNIFIED_START,
      );
    });
    fireEvent.click(screen.getByLabelText(t.unifiedUnreadOnly));
    await waitFor(() => {
      expect(load).toHaveBeenLastCalledWith(
        { accountIds: ['a1'], unreadOnly: true, search: '' },
        UNIFIED_START,
      );
    });
    fireEvent.change(screen.getByLabelText(t.unifiedSearch), { target: { value: ' faktura ' } });
    await waitFor(() => {
      expect(load).toHaveBeenLastCalledWith(
        { accountIds: ['a1'], unreadOnly: true, search: 'faktura' },
        UNIFIED_START,
      );
    });
  });

  it('loads older messages from where each source stopped and keeps the list sorted without repeats', async () => {
    const cursor = { jmap: { a1: 1 }, external: 'c2' };
    const { load } = setup([
      page([entry()], { hasMore: true, cursor }),
      page([
        entry(),
        entry({ key: 'a1:3', id: '3', subject: 'Starszy', receivedAt: '2026-09-01T08:00:00Z' }),
      ]),
    ]);
    fireEvent.click(await screen.findByText(t.unifiedLoadMore));
    expect(await screen.findByText('Starszy')).toBeTruthy();
    expect(load).toHaveBeenLastCalledWith({ accountIds: null, unreadOnly: false, search: '' }, cursor);
    expect(screen.getAllByText('Plan')).toHaveLength(1);
    expect(screen.queryByText(t.unifiedLoadMore)).toBeNull();
  });

  it('applies actions to a message and removes archived and deleted ones', async () => {
    const { act } = setup([
      page([entry(), entry({ key: 'a1:2', id: '2', subject: 'Drugi', unread: false })]),
    ]);
    await screen.findByText('Plan');
    const row = screen.getByText('Plan').closest('li')!;
    fireEvent.click(within(row, t.unifiedMarkRead));
    await waitFor(() => {
      expect(act).toHaveBeenLastCalledWith([expect.objectContaining({ id: '1' })], 'mark-read');
    });
    await waitFor(() => {
      expect(within(row, t.markUnread)).toBeTruthy();
    });
    fireEvent.click(within(row, t.flag));
    await waitFor(() => {
      expect(within(row, t.flag).getAttribute('aria-pressed')).toBe('true');
    });
    fireEvent.click(within(row, t.flag));
    await waitFor(() => {
      expect(within(row, t.flag).getAttribute('aria-pressed')).toBe('false');
    });
    fireEvent.click(within(row, t.markUnread));
    await waitFor(() => {
      expect(act).toHaveBeenLastCalledWith([expect.objectContaining({ id: '1' })], 'mark-unread');
    });
    fireEvent.click(within(row, t.archive));
    await waitFor(() => {
      expect(screen.queryByText('Plan')).toBeNull();
    });
    fireEvent.click(within(screen.getByText('Drugi').closest('li')!, t.delete));
    await waitFor(() => {
      expect(screen.queryByText('Drugi')).toBeNull();
    });
  });

  it('keeps the list and says so when an action fails', async () => {
    const { act } = setup([page([entry()])]);
    act.mockRejectedValueOnce(new Error('refused'));
    await screen.findByText('Plan');
    fireEvent.click(within(screen.getByText('Plan').closest('li')!, t.archive));
    expect((await screen.findByText(t.unifiedActionFailed)).getAttribute('role')).toBe('alert');
    expect(screen.getByText('Plan')).toBeTruthy();
  });

  it('opens a message of an account at another provider as plain text and replies from it', async () => {
    const { props } = setup([page([external])]);
    fireEvent.click(await screen.findByText('Z zewnątrz'));
    expect(await screen.findByText('Treść wiadomości')).toBeTruthy();
    expect(document.querySelector('script')).toBeNull();
    expect(screen.getByText(/umowa\.pdf/)).toBeTruthy();
    expect(props.readMessage).toHaveBeenCalledWith(expect.objectContaining({ id: '9', accountId: 'x1' }));
    expect(screen.getByText(t.send).hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText(t.unifiedReply), { target: { value: ' Dziękuję ' } });
    fireEvent.click(screen.getByText(t.send));
    expect(await screen.findByText(t.unifiedReplySent)).toBeTruthy();
    expect(props.sendReply).toHaveBeenCalledWith(expect.objectContaining({ id: '9' }), detail, 'Dziękuję');
    fireEvent.click(screen.getByText(t.unifiedBack));
    expect(await screen.findByText('Z zewnątrz')).toBeTruthy();
  });

  it('reports a message that cannot be read and a reply that cannot be sent', async () => {
    const { props } = setup([page([external])], {
      readMessage: vi.fn(() => Promise.reject(new Error('gone'))),
    });
    fireEvent.click(await screen.findByText('Z zewnątrz'));
    expect((await screen.findByRole('alert')).textContent).toBe(t.error);
    expect(props.sendReply).not.toHaveBeenCalled();
    cleanup();
    const failing = setup([page([external])], { sendReply: vi.fn(() => Promise.reject(new Error('smtp'))) });
    fireEvent.click(await screen.findByText('Z zewnątrz'));
    await screen.findByText('Treść wiadomości');
    fireEvent.change(screen.getByLabelText(t.unifiedReply), { target: { value: 'Tak' } });
    fireEvent.submit(screen.getByLabelText(t.unifiedReply).closest('form')!);
    expect((await screen.findByText(t.sendFailed)).getAttribute('role')).toBe('alert');
    expect(failing.props.sendReply).toHaveBeenCalled();
  });
});

function within(row: HTMLElement, label: string): HTMLElement {
  const found = [...row.querySelectorAll('button')].find((button) => button.textContent === label);
  if (!found) throw new Error(`no button ${label}`);
  return found;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
