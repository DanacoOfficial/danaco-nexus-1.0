// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/widgets/widgets.test.tsx
// Responsibility:   Implements widgets.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WidgetState } from './widget-state';

const mocks = vi.hoisted(() => ({
  platform: { OS: 'android' as string },
  values: new Map<string, string>(),
  requestWidgetUpdate: vi.fn((_request: unknown) => Promise.resolve()),
  extension: { set: vi.fn(), reload: vi.fn(), group: '' },
}));

vi.mock('react-native', () => ({ Platform: mocks.platform }));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => mocks.values.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mocks.values.set(key, value),
  },
}));
vi.mock('react-native-android-widget', () => ({
  FlexWidget: 'FlexWidget',
  TextWidget: 'TextWidget',
  requestWidgetUpdate: mocks.requestWidgetUpdate,
}));
vi.mock('@bacons/apple-targets', () => ({
  ExtensionStorage: class {
    static reloadWidget = mocks.extension.reload;
    constructor(group: string) {
      mocks.extension.group = group;
    }
    set(key: string, value: unknown) {
      mocks.extension.set(key, value);
    }
  },
}));
vi.mock('@nexus-mail/design-system/native', () => ({
  themes: {
    light: {
      'theme.bg.surface': '#ffffff',
      'theme.text.secondary': '#555555',
      'theme.text.primary': '#111111',
      'theme.accent.fill': '#0a7d73',
      'theme.accent.onFill': '#ffffff',
    },
  },
}));

const { ANDROID_WIDGET, COMPOSE_LINK, INBOX_LINK, IOS_APP_GROUP, IOS_WIDGET, readWidgetState } = await import('./widget-state');
const { UnreadWidget } = await import('./unread-widget');
const { publishWidget } = await import('./publish-widget');
const { widgetTaskHandler } = await import('./widget-task-handler');

const state: WidgetState = { unread: 7, labels: { unread: 'Nieprzeczytane', compose: 'Napisz' } };

interface Node {
  type: unknown;
  props: { children?: ReactNode; [key: string]: unknown };
}
const children = (element: unknown): Node[] => {
  const value = (element as Node).props.children;
  return (Array.isArray(value) ? value : [value]) as Node[];
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.values.clear();
  mocks.platform.OS = 'android';
});

describe('widget on the home screen', () => {
  it('shows the unread count and a way to write, and opens the inbox or a new message when touched', () => {
    const tree = UnreadWidget({ state }) as ReactElement;
    expect(tree.props).toMatchObject({
      clickAction: 'OPEN_URI',
      clickActionData: { uri: INBOX_LINK },
      accessibilityLabel: 'Nieprzeczytane: 7',
    });
    const [label, count, compose] = children(tree);
    expect(label?.props['text']).toBe('Nieprzeczytane');
    expect(count?.props['text']).toBe('7');
    expect(compose?.props).toMatchObject({ clickActionData: { uri: COMPOSE_LINK }, accessibilityLabel: 'Napisz' });
    expect((children(compose)[0] as Node).props['text']).toBe('Napisz');
  });
});

describe('publishing the count', () => {
  it('saves the state for the widget and asks Android to draw it again', async () => {
    await publishWidget(state);
    expect(JSON.stringify([...mocks.values.values()])).toContain('Nieprzeczytane');
    const request = mocks.requestWidgetUpdate.mock.calls[0]![0] as unknown as { widgetName: string; renderWidget: () => ReactElement };
    expect(request.widgetName).toBe(ANDROID_WIDGET);
    expect(request.renderWidget().props).toMatchObject({ state });
  });

  it('hands the count and the labels to the widget extension on iOS and reloads it', async () => {
    mocks.platform.OS = 'ios';
    await publishWidget(state);
    expect(mocks.extension.group).toBe(IOS_APP_GROUP);
    expect(mocks.extension.set.mock.calls).toEqual([
      ['unread', 7],
      ['labelUnread', 'Nieprzeczytane'],
      ['labelCompose', 'Napisz'],
    ]);
    expect(mocks.extension.reload).toHaveBeenCalledWith(IOS_WIDGET);
    expect(mocks.requestWidgetUpdate).not.toHaveBeenCalled();
  });

  it('only saves the state on other platforms', async () => {
    mocks.platform.OS = 'web';
    await publishWidget(state);
    expect(mocks.values.size).toBeGreaterThan(0);
    expect(mocks.requestWidgetUpdate).not.toHaveBeenCalled();
    expect(mocks.extension.set).not.toHaveBeenCalled();
  });
});

describe('drawing the widget when Android asks', () => {
  const props = (action: string) => ({ widgetAction: action, renderWidget: vi.fn() }) as never as Parameters<typeof widgetTaskHandler>[0] & { renderWidget: ReturnType<typeof vi.fn> };

  it('draws the state the app saved', async () => {
    await publishWidget(state);
    const asked = props('WIDGET_UPDATE');
    await widgetTaskHandler(asked);
    const drawn = asked.renderWidget.mock.calls[0]![0] as ReactElement;
    expect(drawn.props).toMatchObject({ state: readWidgetState({ getItem: (key) => mocks.values.get(key) ?? null, setItem: () => undefined }, state) });
    expect((drawn.props as { state: WidgetState }).state.unread).toBe(7);
  });

  it('draws an empty widget before the app saved anything, and nothing when the widget was removed', async () => {
    const asked = props('WIDGET_ADDED');
    await widgetTaskHandler(asked);
    expect(((asked.renderWidget.mock.calls[0]![0] as ReactElement).props as { state: WidgetState }).state).toEqual({
      unread: 0,
      labels: { unread: 'Nexus Mail', compose: '+' },
    });
    const removed = props('WIDGET_DELETED');
    await widgetTaskHandler(removed);
    expect(removed.renderWidget).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
