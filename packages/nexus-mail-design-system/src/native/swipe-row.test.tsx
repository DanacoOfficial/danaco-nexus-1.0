// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/swipe-row.test.tsx
// Responsibility:   Implements swipe-row.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNativeTheme, ThemeProvider } from './theme.js';
import { fixtureTokens } from './test-support/tokens.js';
import { SWIPE_TRIGGER, SwipeRow, type SwipeRowProps } from './swipe-row.js';

interface Gesture {
  dx: number;
  dy: number;
}

interface PanConfig {
  onMoveShouldSetPanResponder: (event: unknown, gesture: Gesture) => boolean;
  onPanResponderMove: (event: unknown, gesture: Gesture) => void;
  onPanResponderRelease: (event: unknown, gesture: Gesture) => void;
  onPanResponderTerminate: () => void;
}

/** What the mocked gesture system records: the latest handlers, the animated values and the springs started. */
const recorded = vi.hoisted(() => ({
  config: null as null | PanConfig,
  values: [] as { value: number }[],
  springs: [] as { toValue: number }[],
}));

vi.mock('react-native', async () => {
  const stub = await import('./test-support/react-native-stub.js');
  class RecordedValue {
    value = 0;
    constructor() {
      recorded.values.push(this);
    }
    setValue(value: number) {
      this.value = value;
    }
  }
  return {
    ...stub,
    PanResponder: {
      create: (config: PanConfig) => {
        recorded.config = config;
        return { panHandlers: {} };
      },
    },
    Animated: {
      ...stub.Animated,
      Value: RecordedValue,
      spring: (_value: unknown, config: { toValue: number }) => {
        recorded.springs.push(config);
        return { start: () => undefined };
      },
    },
  };
});

beforeEach(() => {
  recorded.config = null;
  recorded.values.length = 0;
  recorded.springs.length = 0;
});

afterEach(() => {
  cleanup();
});

function renderRow(props: Omit<SwipeRowProps, 'children'>) {
  const theme = createNativeTheme('light', fixtureTokens('light'));
  const ui = (next: Omit<SwipeRowProps, 'children'>) => (
    <ThemeProvider theme={theme}>
      <SwipeRow {...next}>
        <span>Wiersz</span>
      </SwipeRow>
    </ThemeProvider>
  );
  const view = render(ui(props));
  return {
    rerender: (next: Omit<SwipeRowProps, 'children'>) => {
      view.rerender(ui(next));
    },
  };
}

const handlers = () => {
  if (!recorded.config) throw new Error('The row did not register its gesture handlers');
  return recorded.config;
};
const position = () => recorded.values[0]?.value;

describe('SwipeRow', () => {
  it('shows the label of each action that is given and the content on top', () => {
    renderRow({
      start: { label: 'Przeczytane', tone: 'accent', onTrigger: vi.fn() },
      end: { label: 'Usuń', tone: 'danger', onTrigger: vi.fn() },
    });
    expect(screen.getByText('Przeczytane')).toBeTruthy();
    expect(screen.getByText('Usuń')).toBeTruthy();
    expect(screen.getByText('Wiersz')).toBeTruthy();
    cleanup();
    renderRow({});
    expect(screen.queryByText('Przeczytane')).toBeNull();
    expect(screen.getByText('Wiersz')).toBeTruthy();
  });

  it('takes over only a mostly horizontal drag', () => {
    renderRow({});
    const { onMoveShouldSetPanResponder } = handlers();
    expect(onMoveShouldSetPanResponder({}, { dx: 40, dy: 2 })).toBe(true);
    expect(onMoveShouldSetPanResponder({}, { dx: -40, dy: 2 })).toBe(true);
    expect(onMoveShouldSetPanResponder({}, { dx: 8, dy: 2 })).toBe(false);
    expect(onMoveShouldSetPanResponder({}, { dx: 40, dy: 30 })).toBe(false);
  });

  it('follows the finger toward an action, no further than the limit, and stays still toward none', () => {
    renderRow({
      start: { label: 'Przeczytane', tone: 'accent', onTrigger: vi.fn() },
    });
    const { onPanResponderMove } = handlers();
    onPanResponderMove({}, { dx: 50, dy: 0 });
    expect(position()).toBe(50);
    onPanResponderMove({}, { dx: 400, dy: 0 });
    expect(position()).toBe(140);
    onPanResponderMove({}, { dx: -60, dy: 0 });
    expect(position()).toBe(0);
  });

  it('follows a drag to the left toward the end action', () => {
    renderRow({ end: { label: 'Usuń', tone: 'danger', onTrigger: vi.fn() } });
    handlers().onPanResponderMove({}, { dx: -400, dy: 0 });
    expect(position()).toBe(-140);
  });

  it('triggers the action of the direction when the row travelled far enough, and springs back', () => {
    const start = vi.fn();
    const end = vi.fn();
    renderRow({
      start: { label: 'Przeczytane', tone: 'accent', onTrigger: start },
      end: { label: 'Usuń', tone: 'danger', onTrigger: end },
    });
    const { onPanResponderRelease } = handlers();
    onPanResponderRelease({}, { dx: SWIPE_TRIGGER + 4, dy: 0 });
    expect(start).toHaveBeenCalledTimes(1);
    expect(end).not.toHaveBeenCalled();
    onPanResponderRelease({}, { dx: -(SWIPE_TRIGGER + 4), dy: 0 });
    expect(end).toHaveBeenCalledTimes(1);
    expect(recorded.springs).toEqual([
      { toValue: 0, useNativeDriver: true },
      { toValue: 0, useNativeDriver: true },
    ]);
  });

  it('does not trigger a short drag or a drag toward a side without an action, but still springs back', () => {
    const start = vi.fn();
    renderRow({ start: { label: 'Przeczytane', tone: 'accent', onTrigger: start } });
    const { onPanResponderRelease } = handlers();
    onPanResponderRelease({}, { dx: SWIPE_TRIGGER - 1, dy: 0 });
    onPanResponderRelease({}, { dx: -(SWIPE_TRIGGER + 40), dy: 0 });
    expect(start).not.toHaveBeenCalled();
    expect(recorded.springs).toHaveLength(2);
  });

  it('springs back when the system takes the gesture away', () => {
    renderRow({});
    handlers().onPanResponderTerminate();
    expect(recorded.springs).toEqual([{ toValue: 0, useNativeDriver: true }]);
  });

  it('uses the actions of the latest render', () => {
    const first = vi.fn();
    const second = vi.fn();
    const view = renderRow({ start: { label: 'A', tone: 'accent', onTrigger: first } });
    view.rerender({ start: { label: 'B', tone: 'accent', onTrigger: second } });
    handlers().onPanResponderRelease({}, { dx: SWIPE_TRIGGER, dy: 0 });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
