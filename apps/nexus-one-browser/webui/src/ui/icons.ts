// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/ui/icons.ts
// Responsibility:   Implements icons.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { svg, type TemplateResult } from 'lit';

/** Line icons of Nexus One pages: 24 px grid, 1.6 px stroke, colour from `currentColor`. */
const PATHS = {
  account: svg`<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>`,
  plan: svg`<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M3 10h18M7 15h3"/>`,
  sync: svg`<path d="M20 11a8 8 0 0 0-14.5-4.2L4 9M4 5v4h4M4 13a8 8 0 0 0 14.5 4.2L20 15M20 19v-4h-4"/>`,
  assistant: svg`<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>`,
  language: svg`<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>`,
  appearance: svg`<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>`,
  layout: svg`<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>`,
  backup: svg`<path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>`,
  protection: svg`<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>`,
  browser: svg`<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18"/>`,
  version: svg`<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>`,
  history: svg`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
  note: svg`<path d="M7 3h8l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M9 12h7M9 16h5"/>`,
  collection: svg`<path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>`,
  workspace: svg`<rect x="3" y="5" width="8" height="6" rx="1.5"/><rect x="13" y="5" width="8" height="6" rx="1.5"/><rect x="3" y="13" width="18" height="6" rx="1.5"/>`,
  search: svg`<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`,
  trash: svg`<path d="M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13"/>`,
  external: svg`<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>`,
  check: svg`<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  attach: svg`<path d="M20 11.5l-7.6 7.6a4.5 4.5 0 0 1-6.4-6.4l8-8a3 3 0 0 1 4.3 4.3l-8 8a1.5 1.5 0 0 1-2.1-2.1l7.4-7.4"/>`,
  warning: svg`<path d="M12 3l9.5 17h-19z"/><path d="M12 10v5M12 18v.01"/>`,
} as const;

export type IconName = keyof typeof PATHS;

export function icon(name: IconName): TemplateResult {
  return svg`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
