// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
'use client';

import { useEffect, useState } from 'react';

/** The width from which the portal shows its sections as a column beside the content (Tailwind `lg`). */
export const WIDE_LAYOUT_QUERY = '(min-width: 64rem)';

/** True while the window is wide enough for the sections to stand in a column. */
export function useWideLayout(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(WIDE_LAYOUT_QUERY);
    setWide(query.matches);
    const change = (event: MediaQueryListEvent) => {
      setWide(event.matches);
    };
    query.addEventListener('change', change);
    return () => {
      query.removeEventListener('change', change);
    };
  }, []);
  return wide;
}
