// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, THEME_STORAGE_KEY, THEMES, ThemeSwitcher } from './theme-switcher.js';

const labels = { theme: 'Motyw', light: 'Jasny', dark: 'Ciemny', amoled: 'AMOLED', midnight: 'Midnight' };

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset['theme'];
});
afterEach(cleanup);

describe('ThemeSwitcher', () => {
  it('offers the four themes of the design system', () => {
    render(<ThemeSwitcher labels={labels} />);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Jasny',
      'Ciemny',
      'AMOLED',
      'Midnight',
    ]);
    expect(THEMES).toHaveLength(4);
  });

  it('applies and remembers the chosen theme under the key the other apps use', () => {
    render(<ThemeSwitcher labels={labels} />);
    fireEvent.change(screen.getByLabelText('Motyw'), { target: { value: 'amoled' } });
    expect(document.documentElement.dataset['theme']).toBe('amoled');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('amoled');
    expect(THEME_STORAGE_KEY).toBe('nm-theme');
  });

  it('starts on the theme the page already has', () => {
    document.documentElement.dataset['theme'] = 'midnight';
    render(<ThemeSwitcher labels={labels} />);
    expect((screen.getByLabelText('Motyw') as HTMLSelectElement).value).toBe('midnight');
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
