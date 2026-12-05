// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/lib/use-wide-layout.test.tsx
// Responsibility:   Implements use-wide-layout.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useWideLayout, WIDE_LAYOUT_QUERY } from './use-wide-layout';

const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');

afterEach(() => {
  if (original) Object.defineProperty(window, 'matchMedia', original);
});

function stubScreen(matches: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const queries: string[] = [];
  window.matchMedia = ((query: string) => {
    queries.push(query);
    return {
      matches,
      media: query,
      addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.add(listener);
      },
      removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.delete(listener);
      },
    } as unknown as MediaQueryList;
  }) as typeof window.matchMedia;
  return { listeners, queries };
}

describe('useWideLayout', () => {
  it('starts with what the screen is and asks for the width the portal switches at', () => {
    const wide = stubScreen(true);
    expect(renderHook(() => useWideLayout()).result.current).toBe(true);
    expect(wide.queries).toEqual([WIDE_LAYOUT_QUERY]);
    expect(renderHook(() => useWideLayout()).result.current).toBe(true);
    stubScreen(false);
    expect(renderHook(() => useWideLayout()).result.current).toBe(false);
  });

  it('follows the screen when it is resized and stops listening when it is no longer used', () => {
    const screen = stubScreen(false);
    const { result, unmount } = renderHook(() => useWideLayout());
    expect(result.current).toBe(false);
    expect(screen.listeners.size).toBe(1);
    act(() => {
      for (const listener of screen.listeners) listener({ matches: true } as MediaQueryListEvent);
    });
    expect(result.current).toBe(true);
    act(() => {
      for (const listener of screen.listeners) listener({ matches: false } as MediaQueryListEvent);
    });
    expect(result.current).toBe(false);
    unmount();
    expect(screen.listeners.size).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
