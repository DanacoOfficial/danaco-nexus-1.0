// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/settings.ts
// Responsibility:   Implements settings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { isValidBinding } from '@nexus-mail/domain';
import type { Locale } from '@nexus-mail/i18n';

export const THEMES = ['light', 'dark', 'amoled', 'midnight'] as const;
export type ThemeName = (typeof THEMES)[number];

export interface Settings {
  /** `system` follows the colour scheme of the operating system. */
  theme: ThemeName | 'system';
  locale: Locale | 'system';
  /** Closing the main window keeps the app in the tray. */
  closeToTray: boolean;
  /** Notifications about new mail while the window is hidden or unfocused. */
  notifications: boolean;
  /** Keys the person changed, by action; the others keep their default (`DEFAULT_SHORTCUTS`). */
  shortcuts: Record<string, string>;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  locale: 'system',
  closeToTray: true,
  notifications: true,
  shortcuts: {},
};

export interface KeyValueStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const KEY = 'nexus-mail.settings';

function savedShortcuts(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string' && isValidBinding(entry[1]),
    ),
  );
}

/** Settings from storage; every field that is missing or has an unknown value falls back to its default. */
export function loadSettings(store: KeyValueStore): Settings {
  let saved: Partial<Record<keyof Settings, unknown>> = {};
  try {
    const raw = store.getItem(KEY);
    if (raw) saved = JSON.parse(raw) as typeof saved;
  } catch {
    saved = {};
  }
  const theme = saved.theme;
  const locale = saved.locale;
  return {
    theme:
      theme === 'system' || THEMES.includes(theme as ThemeName)
        ? (theme as Settings['theme'])
        : DEFAULT_SETTINGS.theme,
    locale: locale === 'system' || locale === 'pl' || locale === 'en' ? locale : DEFAULT_SETTINGS.locale,
    closeToTray: typeof saved.closeToTray === 'boolean' ? saved.closeToTray : DEFAULT_SETTINGS.closeToTray,
    notifications:
      typeof saved.notifications === 'boolean' ? saved.notifications : DEFAULT_SETTINGS.notifications,
    shortcuts: savedShortcuts(saved.shortcuts),
  };
}

export function saveSettings(store: KeyValueStore, settings: Settings): void {
  try {
    store.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage can be full or blocked; the settings then last until the app is closed.
  }
}

export function effectiveTheme(settings: Pick<Settings, 'theme'>, systemPrefersDark: boolean): ThemeName {
  if (settings.theme === 'system') return systemPrefersDark ? 'dark' : 'light';
  return settings.theme;
}

export function effectiveLocale(settings: Pick<Settings, 'locale'>, requested: readonly string[]): Locale {
  if (settings.locale !== 'system') return settings.locale;
  const language = requested[0]?.toLowerCase().split(/[-_]/)[0];
  return language === 'en' ? 'en' : 'pl';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
