// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/theme.ts
// Responsibility:   Implements theme.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { BrowserBridge, DarkVariant } from './browser-bridge.js';

const DARK_SCHEME = '(prefers-color-scheme: dark)';

let variant: DarkVariant = 'dark';

// Without data-nx-theme a page knows only light and plain dark; AMOLED and Midnight stay in the frame.
function paint(): void {
  const root = document.documentElement;
  if (globalThis.matchMedia(DARK_SCHEME).matches) root.dataset.nxTheme = variant;
  else delete root.dataset.nxTheme;
}

export function setThemeVariant(value: DarkVariant): void {
  variant = value;
  paint();
}

export async function applyTheme(bridge: BrowserBridge): Promise<void> {
  try {
    variant = await bridge.getDarkVariant();
  } catch {
    variant = 'dark';
  }
  paint();
  globalThis.matchMedia(DARK_SCHEME).addEventListener('change', paint);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
