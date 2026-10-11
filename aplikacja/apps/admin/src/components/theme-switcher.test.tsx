// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { applyTheme, THEME_STORAGE_KEY, THEMES, ThemeSwitcher } from './theme-switcher';

const t = messages('pl');

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset['theme'];
});
afterEach(cleanup);

describe('theme switcher', () => {
  it('offers the four themes of the design system', () => {
    render(<ThemeSwitcher t={t} />);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      t.themeLight,
      t.themeDark,
      t.themeAmoled,
      t.themeMidnight,
    ]);
    expect(THEMES).toHaveLength(4);
  });

  it('applies and remembers the chosen theme under the key the other apps use', () => {
    render(<ThemeSwitcher t={t} />);
    fireEvent.change(screen.getByLabelText(t.theme), { target: { value: 'amoled' } });
    expect(document.documentElement.dataset['theme']).toBe('amoled');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('amoled');
    expect(THEME_STORAGE_KEY).toBe('nm-theme');
  });

  it('starts on the theme the page already has', () => {
    document.documentElement.dataset['theme'] = 'midnight';
    render(<ThemeSwitcher t={t} />);
    expect((screen.getByLabelText(t.theme) as HTMLSelectElement).value).toBe('midnight');
  });

  it('still switches when storage is unavailable', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    try {
      applyTheme('dark');
      expect(document.documentElement.dataset['theme']).toBe('dark');
    } finally {
      blocked.mockRestore();
    }
  });
});
