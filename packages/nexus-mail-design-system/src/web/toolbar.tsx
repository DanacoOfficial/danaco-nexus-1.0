// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/toolbar.tsx
// Responsibility:   Implements toolbar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, type Ref, useRef } from 'react';
import { cx } from './internal.js';
import { useRovingFocus } from './roving-focus.js';

export interface ToolbarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onKeyDown' | 'onFocus' | 'role'> {
  /** Accessible name of the toolbar. */
  label: string;
  orientation?: 'horizontal' | 'vertical';
  children: ReactNode;
}

/** Group of related controls with one tab stop; the arrow keys, Home and End move between them. */
export function Toolbar({ label, orientation = 'horizontal', className, children, ...rest }: ToolbarProps) {
  const container = useRef<HTMLDivElement>(null);
  const roving = useRovingFocus(container, '[data-toolbar-item]', orientation);
  return (
    <div
      {...rest}
      ref={container}
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      className={cx('nm-toolbar', orientation === 'vertical' && 'nm-toolbar-vertical', className)}
      onKeyDown={roving.onKeyDown}
      onFocus={roving.onFocus}
    >
      {children}
    </div>
  );
}

export interface ToolbarButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Visible text; leave empty for an icon button and set `label`. */
  children: ReactNode;
  /** Accessible name when the content is only an icon. */
  label?: string;
  /** Toggle state; omit for a plain action. */
  pressed?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function ToolbarButton({
  label,
  pressed,
  className,
  children,
  type = 'button',
  ref,
  ...rest
}: ToolbarButtonProps) {
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      data-toolbar-item=""
      aria-label={label}
      aria-pressed={pressed}
      title={rest.title ?? label}
      className={cx('nm-toolbar-button', className)}
    >
      {children}
    </button>
  );
}

export function ToolbarSeparator() {
  return <span className="nm-toolbar-separator" role="separator" aria-orientation="vertical" />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
