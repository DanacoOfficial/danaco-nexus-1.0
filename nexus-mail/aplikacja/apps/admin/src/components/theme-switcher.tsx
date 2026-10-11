'use client';

import { useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';

export const THEMES = ['light', 'dark', 'amoled', 'midnight'] as const;
export type Theme = (typeof THEMES)[number];

const LABELS: Record<Theme, MessageKey> = {
  light: 'themeLight',
  dark: 'themeDark',
  amoled: 'themeAmoled',
  midnight: 'themeMidnight',
};

/** Storage key shared with the webmail and the administration portal, so one choice follows the person. */
export const THEME_STORAGE_KEY = 'nm-theme';

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset['theme'] = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the theme then lasts for this page only.
  }
}

/** The four themes of the design system as one control; the choice is remembered in the browser. */
export function ThemeSwitcher({ t }: { t: Record<MessageKey, string> }) {
  const [theme, setTheme] = useState<Theme>('light');
  useEffect(() => {
    const current = document.documentElement.dataset['theme'];
    if (THEMES.includes(current as Theme)) setTheme(current as Theme);
  }, []);
  return (
    <label className="flex items-center gap-2">
      <span className="text-muted">{t.theme}</span>
      <select
        value={theme}
        className="rounded-lg border border-line bg-surface px-2 py-1"
        onChange={(event) => {
          const next = event.target.value as Theme;
          setTheme(next);
          applyTheme(next);
        }}
      >
        {THEMES.map((option) => (
          <option key={option} value={option}>
            {t[LABELS[option]]}
          </option>
        ))}
      </select>
    </label>
  );
}
