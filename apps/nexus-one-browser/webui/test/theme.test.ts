// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/theme.test.ts
// Responsibility:   Implements theme.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, setThemeVariant } from '../src/theme.js';
import { FakeBridge } from './support.js';

type Listener = () => void;

/** A matchMedia whose dark scheme can be switched, as the system does. */
function fakeScheme(dark: boolean) {
  const listeners: Listener[] = [];
  const state = { dark };
  vi.spyOn(window, 'matchMedia').mockImplementation(
    () =>
      ({
        get matches() {
          return state.dark;
        },
        addEventListener: (_: string, listener: Listener) => listeners.push(listener),
      }) as unknown as MediaQueryList,
  );
  return {
    change(next: boolean) {
      state.dark = next;
      for (const listener of listeners) listener();
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  delete document.documentElement.dataset.nxTheme;
});

describe('theme variants on pages', () => {
  it('applies the dark variant of the browser when the system scheme is dark', async () => {
    fakeScheme(true);
    const bridge = new FakeBridge();
    bridge.darkVariant = 'amoled';
    await applyTheme(bridge);
    expect(document.documentElement.dataset.nxTheme).toBe('amoled');
  });

  it('leaves the light theme alone and follows the system scheme', async () => {
    const scheme = fakeScheme(false);
    const bridge = new FakeBridge();
    bridge.darkVariant = 'midnight';
    await applyTheme(bridge);
    expect(document.documentElement.dataset.nxTheme).toBeUndefined();
    scheme.change(true);
    expect(document.documentElement.dataset.nxTheme).toBe('midnight');
    scheme.change(false);
    expect(document.documentElement.dataset.nxTheme).toBeUndefined();
  });

  it('falls back to plain dark when the browser cannot tell the variant', async () => {
    fakeScheme(true);
    const bridge = new FakeBridge();
    bridge.getDarkVariant.mockRejectedValueOnce(new Error('prefs'));
    await applyTheme(bridge);
    expect(document.documentElement.dataset.nxTheme).toBe('dark');
  });

  it('repaints at once when the user picks another variant', () => {
    fakeScheme(true);
    setThemeVariant('midnight');
    expect(document.documentElement.dataset.nxTheme).toBe('midnight');
    setThemeVariant('dark');
    expect(document.documentElement.dataset.nxTheme).toBe('dark');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
