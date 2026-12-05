// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/select.tsx
// Responsibility:   Implements select.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Ref, type SelectHTMLAttributes, useId } from 'react';
import { Field, fieldControlProps } from './field.js';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'size'> {
  label: string;
  /** The label is read out but not shown. */
  labelHidden?: boolean;
  options: readonly SelectOption[];
  /** Text of an empty first option; without it the field always holds one of the options. */
  placeholder?: string;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLSelectElement>;
}

/** Native select with the same label, hint and error handling as the text fields; the platform supplies the keyboard and touch behaviour. */
export function Select({
  label,
  labelHidden,
  options,
  placeholder,
  hint,
  error,
  id,
  className,
  required,
  ref,
  ...rest
}: SelectProps) {
  const generated = useId();
  const controlId = id ?? generated;
  return (
    <Field
      id={controlId}
      label={label}
      labelHidden={labelHidden}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <span className="nm-select">
        <select
          {...rest}
          {...fieldControlProps(controlId, { hint, error })}
          ref={ref}
          required={required}
          className="nm-select-control"
        >
          {placeholder === undefined ? null : <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="nm-select-chevron" aria-hidden="true" />
      </span>
    </Field>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
