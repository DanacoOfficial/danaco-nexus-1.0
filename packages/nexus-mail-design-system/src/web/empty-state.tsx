// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/empty-state.tsx
// Responsibility:   Implements empty-state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { cx } from './internal.js';

export interface EmptyStateProps {
  title: string;
  description?: string;
  /** Decorative illustration or icon above the title. */
  icon?: ReactNode;
  /** Next step for the user, usually a button. */
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <section className={cx('nm-empty', className)} aria-label={title}>
      {icon ? (
        <div className="nm-empty-icon" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <h2 className="nm-empty-title">{title}</h2>
      {description ? <p className="nm-empty-description">{description}</p> : null}
      {action ? <div className="nm-empty-action">{action}</div> : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
