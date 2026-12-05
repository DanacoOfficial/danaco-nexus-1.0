// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/message-list.test.tsx
// Responsibility:   Implements message-list.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Avatar, avatarColor, AVATAR_COLORS, initials } from './avatar.js';
import { fileSize, listDate, personLabel } from './format.js';
import { MessageList, type MessageSummary, rangeSelection } from './message-list.js';

afterEach(cleanup);

// jsdom has no layout; the list's viewport reports a desktop-sized box so rows are virtualised in.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 800 });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 480 });
  HTMLElement.prototype.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    bottom: 800,
    right: 480,
    width: 480,
    height: 800,
    toJSON: () => ({}),
  });
});

const labels = {
  list: 'Wiadomości',
  noSubject: '(bez tematu)',
  unread: 'nieprzeczytana',
  flagged: 'oznaczona',
  attachment: 'załącznik',
  empty: 'Brak wiadomości',
};

function message(id: string, overrides: Partial<MessageSummary> = {}): MessageSummary {
  return {
    id,
    threadId: `t-${id}`,
    from: [{ name: `Nadawca ${id}`, email: `${id}@example.com` }],
    subject: `Temat ${id}`,
    preview: `Podgląd ${id}`,
    receivedAt: '2026-09-30T08:00:00Z',
    keywords: { $seen: true },
    hasAttachment: false,
    ...overrides,
  };
}

const now = new Date('2026-09-30T12:00:00Z');

function setup(messages: MessageSummary[], selected = new Set<string>(), active: string | null = null) {
  const onOpen = vi.fn();
  const onSelectionChange = vi.fn();
  const onEndReached = vi.fn();
  const onDragStart = vi.fn();
  render(
    <MessageList
      messages={messages}
      selected={selected}
      active={active}
      now={now}
      locale="pl-PL"
      labels={labels}
      onOpen={onOpen}
      onSelectionChange={onSelectionChange}
      onEndReached={onEndReached}
      onDragStart={onDragStart}
    />,
  );
  return { onOpen, onSelectionChange, onEndReached, onDragStart };
}

describe('message list', () => {
  it('renders rows with sender, subject, preview, badges and accessible state', () => {
    setup([
      message('a', { keywords: {}, hasAttachment: true, threadSize: 3 }),
      message('b', { keywords: { $seen: true, $flagged: true }, subject: null }),
    ]);
    const rows = screen.getAllByRole('option');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.getAttribute('data-unread')).toBe('true');
    expect(rows[0]?.textContent).toContain('Nadawca a');
    expect(rows[0]?.textContent).toContain('3');
    expect(screen.getByLabelText('załącznik')).toBeTruthy();
    expect(screen.getByLabelText('oznaczona')).toBeTruthy();
    expect(rows[1]?.textContent).toContain('(bez tematu)');
    expect(screen.getByRole('listbox').getAttribute('aria-multiselectable')).toBe('true');
  });

  it('shows an empty state', () => {
    setup([]);
    expect(screen.getByRole('status').textContent).toBe('Brak wiadomości');
  });

  it('opens on click, toggles with Ctrl, extends with Shift and drags the selection', () => {
    const messages = ['a', 'b', 'c', 'd'].map((id) => message(id));
    const handlers = setup(messages, new Set(['a']), 'a');
    const rows = screen.getAllByRole('option');
    fireEvent.click(rows[0]!);
    expect(handlers.onOpen).toHaveBeenCalledWith('a');
    fireEvent.click(rows[2]!, { shiftKey: true });
    expect(handlers.onSelectionChange).toHaveBeenLastCalledWith(new Set(['a', 'b', 'c']));
    fireEvent.click(rows[1]!, { ctrlKey: true });
    expect(handlers.onSelectionChange).toHaveBeenLastCalledWith(new Set(['a', 'b']));
    fireEvent.click(rows[0]!, { metaKey: true });
    expect(handlers.onSelectionChange).toHaveBeenLastCalledWith(new Set());
    fireEvent.dragStart(rows[0]!);
    expect(handlers.onDragStart.mock.calls[0]?.[0]).toEqual(['a']);
    fireEvent.dragStart(rows[3]!);
    expect(handlers.onDragStart.mock.calls[1]?.[0]).toEqual(['d']);
    expect(handlers.onEndReached).toHaveBeenCalled();
  });

  it('navigates with the keyboard', () => {
    const messages = ['a', 'b', 'c'].map((id) => message(id));
    const handlers = setup(messages, new Set(['b']), 'b');
    const list = screen.getByRole('listbox');
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    expect(handlers.onOpen).toHaveBeenLastCalledWith('c');
    fireEvent.keyDown(list, { key: 'k' });
    expect(handlers.onOpen).toHaveBeenLastCalledWith('a');
    fireEvent.keyDown(list, { key: 'j', shiftKey: true });
    expect(handlers.onSelectionChange).toHaveBeenLastCalledWith(new Set(['b', 'c']));
    fireEvent.keyDown(list, { key: 'Home' });
    expect(handlers.onOpen).toHaveBeenLastCalledWith('a');
    fireEvent.keyDown(list, { key: 'End' });
    expect(handlers.onOpen).toHaveBeenLastCalledWith('c');
    fireEvent.keyDown(list, { key: 'ArrowUp' });
    fireEvent.keyDown(list, { key: 'x' });
    expect(handlers.onSelectionChange).toHaveBeenLastCalledWith(new Set());
    fireEvent.keyDown(list, { key: 'q' });
  });

  it('adds the active row with x and starts from the top without an active row', () => {
    const messages = ['a', 'b'].map((id) => message(id));
    const handlers = setup(messages, new Set(), 'a');
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'x' });
    expect(handlers.onSelectionChange).toHaveBeenLastCalledWith(new Set(['a']));
    cleanup();
    const fresh = setup(messages, new Set(), null);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' });
    expect(fresh.onOpen).toHaveBeenLastCalledWith('a');
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'x' });
  });

  it('computes range selections in list order', () => {
    const order = ['a', 'b', 'c', 'd'];
    expect(rangeSelection(order, 'c', 'a')).toEqual(new Set(['a', 'b', 'c']));
    expect(rangeSelection(order, null, 'b')).toEqual(new Set(['b']));
    expect(rangeSelection(order, 'z', 'b')).toEqual(new Set(['b']));
  });
});

describe('avatars and formatting', () => {
  it('derives stable colours and initials', () => {
    expect(avatarColor('Jan@Example.com')).toBe(avatarColor('jan@example.com'));
    expect(AVATAR_COLORS).toContain(avatarColor('x'));
    expect(initials('Jan Maria Kowalski', 'j@x')).toBe('JK');
    expect(initials('"Ola"', 'o@x')).toBe('O');
    expect(initials(null, 'anna@example.com')).toBe('A');
    expect(initials('', '')).toBe('?');
    render(<Avatar name="Jan Kowalski" email="jan@example.com" />);
    expect(document.querySelector('.nm-avatar')?.textContent).toBe('JK');
  });

  it('formats list dates relative to now', () => {
    expect(listDate('2026-09-30T08:05:00Z', now, 'pl-PL', 'UTC')).toBe('08:05');
    expect(listDate(new Date('2026-09-28T08:00:00Z'), now, 'en-US', 'UTC')).toBe('Mon');
    expect(listDate('2026-03-01T08:00:00Z', now, 'pl-PL', 'UTC')).toBe('1 mar');
    expect(listDate('2025-03-01T08:00:00Z', now, 'pl-PL', 'UTC')).toBe('1.03.2025');
    expect(listDate('2026-10-05T08:00:00Z', now, 'pl-PL')).toContain('paź');
  });

  it('formats sizes and names', () => {
    expect(fileSize(512, 'pl-PL')).toBe('512 B');
    expect(fileSize(1536, 'pl-PL')).toBe('1,5 KB');
    expect(fileSize(15 * 1024 * 1024, 'en-US')).toBe('15 MB');
    expect(fileSize(5 * 1024 ** 4, 'en-US')).toBe('5,120 GB');
    expect(personLabel({ name: ' ', email: 'a@x' })).toBe('a@x');
    expect(personLabel({ name: 'Ala', email: 'a@x' })).toBe('Ala');
    expect(personLabel(undefined)).toBe('');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
