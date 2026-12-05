// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/theme-switcher.test.tsx
// Responsibility:   Implements theme-switcher.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_BOOT_SCRIPT, THEME_STORAGE_KEY, THEMES } from './theme-boot.js';
import { applyTheme, ThemeSwitcher } from './theme-switcher.js';

/** Runs a script the way the page does: as a script element of the document. */
function runInPage(source: string): void {
  const script = document.createElement('script');
  script.textContent = source;
  document.head.append(script);
  script.remove();
}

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

  it('boot script applies a stored known theme and ignores an unknown value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'midnight');
    runInPage(THEME_BOOT_SCRIPT);
    expect(document.documentElement.dataset['theme']).toBe('midnight');
    delete document.documentElement.dataset['theme'];
    localStorage.setItem(THEME_STORAGE_KEY, '<img onerror=x>');
    runInPage(THEME_BOOT_SCRIPT);
    expect(document.documentElement.dataset['theme']).toBeUndefined();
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
