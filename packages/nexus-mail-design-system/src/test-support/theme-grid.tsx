// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/test-support/theme-grid.tsx
// Responsibility:   Implements theme-grid.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CSSProperties, ReactNode } from 'react';
import { THEME_NAMES } from '../themes.js';

export interface ThemeGridProps {
  children: ReactNode;
  /** Height for components with fixed positioning (dialogs, toasts); each theme gets its own containing block. */
  contained?: number;
}

/** Renders the same content in all four themes side by side, for stories and visual tests. */
export function ThemeGrid({ children, contained }: ThemeGridProps) {
  const cell: CSSProperties = {
    background: 'var(--nm-theme-bg-canvas)',
    color: 'var(--nm-theme-text-primary)',
    border: '1px solid var(--nm-theme-border-default)',
    borderRadius: 12,
    padding: 16,
    fontFamily: 'var(--nm-font-family-sans)',
    ...(contained === undefined
      ? {}
      : { height: contained, position: 'relative', overflow: 'hidden', transform: 'translateZ(0)' }),
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(22rem, 1fr))', gap: 16 }}>
      {THEME_NAMES.map((name) => (
        <section key={name} data-theme={name} data-testid={`theme-${name}`} style={cell}>
          <p
            style={{
              margin: '0 0 12px',
              fontSize: 12,
              textTransform: 'uppercase',
              color: 'var(--nm-theme-text-secondary)',
            }}
          >
            {name}
          </p>
          {children}
        </section>
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
