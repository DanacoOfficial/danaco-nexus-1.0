// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/settings.ts
// Responsibility:   Implements settings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Locale } from '@nexus-mail/i18n';
import { THEME_NAMES, type ThemeChoice } from './appearance';

export interface Settings {
  theme: ThemeChoice;
  locale: Locale | 'system';
  /** Notifications about new mail (without sender or subject). */
  notifications: boolean;
  /** Ask for the fingerprint or face when the app comes back after a while. */
  biometricLock: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  locale: 'system',
  notifications: true,
  biometricLock: false,
};

export interface KeyValueStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const KEY = 'nexus-mail.settings';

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
      theme === 'system' || THEME_NAMES.includes(theme as (typeof THEME_NAMES)[number])
        ? (theme as ThemeChoice)
        : DEFAULT_SETTINGS.theme,
    locale: locale === 'system' || locale === 'pl' || locale === 'en' ? locale : DEFAULT_SETTINGS.locale,
    notifications:
      typeof saved.notifications === 'boolean' ? saved.notifications : DEFAULT_SETTINGS.notifications,
    biometricLock:
      typeof saved.biometricLock === 'boolean' ? saved.biometricLock : DEFAULT_SETTINGS.biometricLock,
  };
}

export function saveSettings(store: KeyValueStore, settings: Settings): void {
  try {
    store.setItem(KEY, JSON.stringify(settings));
  } catch {
    // The settings then last until the app is closed.
  }
}

export function effectiveLocale(
  settings: Pick<Settings, 'locale'>,
  deviceLanguageTag: string | undefined,
): Locale {
  if (settings.locale !== 'system') return settings.locale;
  return deviceLanguageTag?.toLowerCase().startsWith('en') ? 'en' : 'pl';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
