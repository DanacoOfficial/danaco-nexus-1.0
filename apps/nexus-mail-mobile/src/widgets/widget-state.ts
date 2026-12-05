// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/widgets/widget-state.ts
// Responsibility:   Implements widget-state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Name of the Android widget (`app.json`, plugin `react-native-android-widget`) and of the iOS widget kind. */
export const ANDROID_WIDGET = 'UnreadMail';
export const IOS_WIDGET = 'UnreadMail';
/** App group shared by the app and the iOS widget extension. */
export const IOS_APP_GROUP = 'group.pl.danaco-core.nexus-mail';

export interface WidgetState {
  /** Unread messages of the inbox; a count only: the widget shows no sender and no subject. */
  unread: number;
  labels: { unread: string; compose: string };
}

export const COMPOSE_LINK = 'pl.danaco-core.nexus-mail://compose';
export const INBOX_LINK = 'pl.danaco-core.nexus-mail://mail';

const KEY = 'widget.state';

export interface WidgetStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function readWidgetState(storage: WidgetStorage, fallback: WidgetState): WidgetState {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WidgetState>;
    return {
      unread: typeof parsed.unread === 'number' && parsed.unread >= 0 ? Math.floor(parsed.unread) : 0,
      labels: {
        unread: parsed.labels?.unread ?? fallback.labels.unread,
        compose: parsed.labels?.compose ?? fallback.labels.compose,
      },
    };
  } catch {
    return fallback;
  }
}

export function writeWidgetState(storage: WidgetStorage, state: WidgetState): void {
  storage.setItem(KEY, JSON.stringify(state));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
