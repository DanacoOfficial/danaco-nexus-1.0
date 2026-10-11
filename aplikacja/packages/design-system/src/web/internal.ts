import { type RefObject, useEffect } from 'react';

/** Joins class names, skipping falsy parts. */
export function cx(...parts: readonly (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** Visible, enabled tab stops inside a container, in document order. */
export function focusableWithin(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
    (element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true',
  );
}

export type RovingOrientation = 'horizontal' | 'vertical' | 'both';

/** Index a roving-focus group moves to for a key, or null when the key is not a movement key. */
export function nextRovingIndex(
  key: string,
  current: number,
  count: number,
  orientation: RovingOrientation,
): number | null {
  if (count === 0) return null;
  const forward =
    orientation === 'vertical'
      ? ['ArrowDown']
      : orientation === 'horizontal'
        ? ['ArrowRight']
        : ['ArrowRight', 'ArrowDown'];
  const backward =
    orientation === 'vertical'
      ? ['ArrowUp']
      : orientation === 'horizontal'
        ? ['ArrowLeft']
        : ['ArrowLeft', 'ArrowUp'];
  if (forward.includes(key)) return (current + 1) % count;
  if (backward.includes(key)) return (current - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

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
