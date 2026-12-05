// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/chip.tsx
// Responsibility:   Implements chip.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './internal.js';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'onChange'> {
  children: ReactNode;
  /** Toggle state for filter chips; omit for an action chip. */
  selected?: boolean;
  /** Called with the next state when the chip is toggled. */
  onSelectedChange?: (selected: boolean) => void;
  /** Adds a remove button with this accessible name (for example "Usuń filtr Faktury"). */
  removeLabel?: string;
  onRemove?: () => void;
}

/** Compact control for a filter, label or recipient. */
export function Chip({
  children,
  selected,
  onSelectedChange,
  removeLabel,
  onRemove,
  className,
  type = 'button',
  onClick,
  ...rest
}: ChipProps) {
  return (
    <span className={cx('nm-chip', selected && 'nm-chip-selected', className)}>
      <button
        {...rest}
        type={type}
        className="nm-chip-body"
        aria-pressed={selected}
        onClick={(event) => {
          onClick?.(event);
          if (selected !== undefined) onSelectedChange?.(!selected);
        }}
      >
        {children}
      </button>
      {removeLabel && onRemove ? (
        <button type="button" className="nm-chip-remove" aria-label={removeLabel} onClick={onRemove}>
          <span aria-hidden="true">×</span>
        </button>
      ) : null}
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
