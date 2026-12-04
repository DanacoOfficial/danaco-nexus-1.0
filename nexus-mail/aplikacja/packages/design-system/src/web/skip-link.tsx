// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import type { ReactNode } from 'react';

/** First tab stop of a page: hidden until focused, then jumps over the navigation to the content. */
export function SkipLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="nm-skip-link" href={href}>
      {children}
    </a>
  );
}
