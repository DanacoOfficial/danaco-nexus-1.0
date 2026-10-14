'use client';

import { useEffect, useState } from 'react';
import { Select } from './select.js';
import { THEME_STORAGE_KEY, THEMES, type Theme } from './theme-boot.js';

/** Sets the theme on the page and remembers it in the browser; without storage it lasts for this page only. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset['theme'] = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode).
  }
}

export interface ThemeSwitcherLabels {
  theme: string;
  light: string;
  dark: string;
  amoled: string;
  midnight: string;
}

/** The four themes of the design system as one control; the choice is remembered in the browser. */
export function ThemeSwitcher({ labels }: { labels: ThemeSwitcherLabels }) {
  const [theme, setTheme] = useState<Theme>('light');
  useEffect(() => {
    const current = document.documentElement.dataset['theme'];
    if (THEMES.includes(current as Theme)) setTheme(current as Theme);
  }, []);
  return (
    <Select
      label={labels.theme}
      value={theme}
      options={THEMES.map((value) => ({ value, label: labels[value] }))}
      onChange={(event) => {
        const next = event.target.value as Theme;
        setTheme(next);
        applyTheme(next);
      }}
    />
  );
}
