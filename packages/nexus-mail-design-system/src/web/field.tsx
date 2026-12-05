// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/field.tsx
// Responsibility:   Implements field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { cx } from './internal.js';

export interface FieldMessages {
  hint?: string | undefined;
  error?: string | undefined;
}

/** Attributes that tie a control to its hint and error text for assistive technology. */
export function fieldControlProps(
  id: string,
  { hint, error }: FieldMessages,
): { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true } {
  const described = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return {
    id,
    ...(described ? { 'aria-describedby': described } : {}),
    ...(error ? { 'aria-invalid': true as const } : {}),
  };
}

export interface FieldProps extends FieldMessages {
  id: string;
  label: string;
  required?: boolean | undefined;
  /** Keeps the label for assistive technology only, for a field whose purpose is clear from its row. */
  labelHidden?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
}

/** Label, control slot, hint and error of one form field. */
export function Field({
  id,
  label,
  hint,
  error,
  required = false,
  labelHidden = false,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cx('nm-field', error && 'nm-field-invalid', className)}>
      <label className={cx('nm-field-label', labelHidden && 'nm-sr-only')} htmlFor={id}>
        {label}
        {required ? (
          <span className="nm-field-required" aria-hidden="true">
            {' *'}
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p className="nm-field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="nm-field-error" id={`${id}-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
