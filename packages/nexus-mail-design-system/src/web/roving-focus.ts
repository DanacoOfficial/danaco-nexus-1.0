// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/roving-focus.ts
// Responsibility:   Implements roving-focus.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type RefObject, useEffect } from 'react';
import { nextRovingIndex, type RovingOrientation } from './internal.js';

/**
 * Roving tab stop for a group of controls: only the active item is in the tab order and the arrow
 * keys move between items. The attributes are set on the DOM because the items are caller content.
 */
export function useRovingFocus(
  container: RefObject<HTMLElement | null>,
  itemSelector: string,
  orientation: RovingOrientation,
  activeIndex: number | null = null,
): { onKeyDown: (event: React.KeyboardEvent) => void; onFocus: (event: React.FocusEvent) => void } {
  const items = (): HTMLElement[] =>
    container.current
      ? [...container.current.querySelectorAll<HTMLElement>(itemSelector)].filter(
          (item) => !item.hasAttribute('disabled'),
        )
      : [];

  useEffect(() => {
    const all = items();
    const start = activeIndex !== null && activeIndex < all.length ? activeIndex : 0;
    all.forEach((item, index) => {
      item.tabIndex = index === start ? 0 : -1;
    });
  });

  return {
    onKeyDown(event) {
      const all = items();
      const current = all.findIndex((item) => item === document.activeElement);
      if (current < 0) return;
      const next = nextRovingIndex(event.key, current, all.length, orientation);
      if (next === null) return;
      event.preventDefault();
      all[next]?.focus();
    },
    onFocus(event) {
      const all = items();
      const index = all.findIndex((item) => item === event.target);
      if (index < 0) return;
      all.forEach((item, position) => {
        item.tabIndex = position === index ? 0 : -1;
      });
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
