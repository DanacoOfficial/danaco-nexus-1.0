// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/app-header.tsx
// Responsibility:   Implements app-header.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { cx } from './internal.js';
import { ThemeSwitcher, type ThemeSwitcherLabels } from './theme-switcher.js';

export interface AppHeaderProps {
  /** Name of the application, the page's `h1`. */
  title: string;
  /** Who is signed in. */
  user: string;
  /** The brand mark; absent while none was generated. */
  logo?: ReactNode;
  themeLabels: ThemeSwitcherLabels;
  className?: string;
}

/** Top bar of the portals: mark and title on the left, the signed-in person and the theme choice on the right. */
export function AppHeader({ title, user, logo, themeLabels, className }: AppHeaderProps) {
  return (
    <header className={cx('nm-app-header', className)}>
      <div className="nm-app-header-brand">
        {logo ? <span className="nm-app-header-logo">{logo}</span> : null}
        <h1 className="nm-app-header-title">{title}</h1>
      </div>
      <div className="nm-app-header-tools">
        <span className="nm-app-header-user">{user}</span>
        <ThemeSwitcher labels={themeLabels} />
      </div>
    </header>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
