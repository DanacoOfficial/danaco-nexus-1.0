// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/message-list-gestures.test.tsx
// Responsibility:   Implements message-list-gestures.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageList, type MessageListProps, type MessageRow } from './message-list.js';
import { fixtureTokens } from './test-support/tokens.js';
import { SWIPE_TRIGGER } from './swipe-row.js';
import { createNativeTheme, ThemeProvider } from './theme.js';

interface PanConfig {
  onPanResponderRelease: (event: unknown, gesture: { dx: number; dy: number }) => void;
}

/** What the mocked list and gesture system record: the props of the list and the handlers of every swipe row. */
const recorded = vi.hoisted(() => ({
  list: null as null | Record<string, unknown>,
  pans: [] as PanConfig[],
}));

vi.mock('react-native', async () => {
  const stub = await import('./test-support/react-native-stub.js');
  const { createElement } = await import('react');
  return {
    ...stub,
    FlatList: (props: Record<string, unknown>) => {
      recorded.list = props;
      return createElement(stub.FlatList as never, props);
    },
    PanResponder: {
      create: (config: PanConfig) => {
        recorded.pans.push(config);
        return { panHandlers: {} };
      },
    },
  };
});

beforeEach(() => {
  recorded.list = null;
  recorded.pans.length = 0;
});

afterEach(() => {
  cleanup();
});

const labels = {
  list: 'Wiadomości',
  noSubject: '(bez tematu)',
  unread: 'Nieprzeczytana',
  flagged: 'Oznaczona',
  attachment: 'Z załącznikiem',
  empty: 'Pusto',
};

const message = (id: string): MessageRow => ({
  id,
  sender: `Nadawca ${id}`,
  subject: `Temat ${id}`,
  preview: 'Treść',
  dateLabel: '10:00',
  unread: false,
  flagged: false,
  hasAttachment: false,
});

function renderList(props: Partial<MessageListProps>) {
  const theme = createNativeTheme('light', fixtureTokens('light'));
  return render(
    <ThemeProvider theme={theme}>
      <MessageList
        messages={[message('m1'), message('m2')]}
        labels={labels}
        onOpen={() => undefined}
        {...props}
      />
    </ThemeProvider>,
  );
}

const swipe = (row: number, dx: number) => {
  const config = recorded.pans[row];
  if (!config) throw new Error(`The row ${String(row)} is not swipeable`);
  config.onPanResponderRelease({}, { dx, dy: 0 });
};

describe('MessageList paging and refreshing', () => {
  it('hands the end of the list and the refresh to the list when the application wants them', () => {
    const onEndReached = vi.fn();
    const onRefresh = vi.fn();
    renderList({ onEndReached, onRefresh, refreshing: true });
    (recorded.list?.['onEndReached'] as () => void)();
    (recorded.list?.['onRefresh'] as () => void)();
    expect(onEndReached).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(recorded.list).toMatchObject({ refreshing: true });
  });

  it('is not refreshing unless told so, and offers neither paging nor refresh when not asked', () => {
    renderList({ onRefresh: vi.fn() });
    expect(recorded.list).toMatchObject({ refreshing: false });
    cleanup();
    renderList({});
    expect(recorded.list).not.toHaveProperty('onEndReached');
    expect(recorded.list).not.toHaveProperty('onRefresh');
  });
});

describe('MessageList swipe actions', () => {
  const archive = { id: 'archive', label: 'Archiwizuj' };
  const remove = { id: 'delete', label: 'Usuń', tone: 'danger' as const };

  it('runs the action of the direction on the message of the row', () => {
    const onAction = vi.fn();
    renderList({ rowActions: { start: archive, end: remove, onAction } });
    expect(recorded.pans).toHaveLength(2);
    swipe(0, SWIPE_TRIGGER + 10);
    swipe(1, -(SWIPE_TRIGGER + 10));
    expect(onAction.mock.calls).toEqual([
      ['archive', 'm1'],
      ['delete', 'm2'],
    ]);
  });

  it('swipes with one action only', () => {
    const onAction = vi.fn();
    renderList({ rowActions: { end: remove, onAction } });
    swipe(0, SWIPE_TRIGGER + 10);
    expect(onAction).not.toHaveBeenCalled();
    swipe(0, -(SWIPE_TRIGGER + 10));
    expect(onAction).toHaveBeenCalledWith('delete', 'm1');
    cleanup();
    recorded.pans.length = 0;
    const onStart = vi.fn();
    renderList({ rowActions: { start: archive, onAction: onStart } });
    swipe(0, -(SWIPE_TRIGGER + 10));
    expect(onStart).not.toHaveBeenCalled();
    swipe(0, SWIPE_TRIGGER + 10);
    expect(onStart).toHaveBeenCalledWith('archive', 'm1');
  });

  it('leaves the rows still while messages are selected and when no action is offered', () => {
    const onAction = vi.fn();
    renderList({
      rowActions: { start: archive, onAction },
      selection: {
        selectedIds: new Set(['m1']),
        onToggle: vi.fn(),
        onClear: vi.fn(),
        actions: [],
        onAction: vi.fn(),
        labels: { count: (count) => String(count), clear: 'Wyczyść', select: 'Zaznacz', deselect: 'Odznacz' },
      },
    });
    expect(recorded.pans).toHaveLength(0);
    cleanup();
    renderList({ rowActions: { onAction } });
    expect(recorded.pans).toHaveLength(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
