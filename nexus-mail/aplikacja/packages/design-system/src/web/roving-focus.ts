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
