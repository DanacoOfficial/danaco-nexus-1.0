// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-react/src/fields.tsx
// Responsibility:   Implements fields.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import type { SelectOption } from '@nexus/styles';

interface FieldBaseProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
}

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
}: FieldBaseProps & { id: string; children: ReactNode }) {
  return (
    <div className="nx-field" data-invalid={error ? '' : undefined}>
      <label className="nx-field__label" htmlFor={id}>
        {label}
        {required ? (
          <span className="nx-field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <span className="nx-field__error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="nx-field__hint" id={`${id}-hint`}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export interface TextFieldProps
  extends
    FieldBaseProps,
    Omit<
      InputHTMLAttributes<HTMLInputElement & HTMLTextAreaElement>,
      'onChange' | 'value' | 'className' | 'required'
    > {
  value?: string;
  multiline?: boolean;
  onValueChange?: (value: string) => void;
}

export function TextField({
  label,
  hint,
  error,
  required,
  multiline,
  value,
  onValueChange,
  id: givenId,
  ...rest
}: TextFieldProps) {
  const generated = useId();
  const id = givenId ?? generated;
  const common = {
    ...rest,
    id,
    className: 'nx-field__control',
    value,
    required,
    'aria-invalid': error ? true : false,
    'aria-describedby': describedBy(id, hint, error),
    onChange: (event: { target: { value: string } }) => onValueChange?.(event.target.value),
  };
  return (
    <Field id={id} label={label} hint={hint} error={error} required={required}>
      {multiline ? <textarea {...common} /> : <input type="text" {...common} />}
    </Field>
  );
}

export interface SelectProps extends FieldBaseProps {
  value: string;
  options: SelectOption[];
  name?: string;
  disabled?: boolean;
  onValueChange?: (value: string) => void;
}

export function Select({
  label,
  hint,
  error,
  required,
  value,
  options,
  name,
  disabled,
  onValueChange,
}: SelectProps) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} required={required}>
      <select
        id={id}
        className="nx-field__control"
        name={name}
        value={value}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : false}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(event) => onValueChange?.(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export interface ToggleProps {
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  name?: string;
  children: ReactNode;
}

export function Checkbox({
  checked,
  onCheckedChange,
  disabled,
  name,
  indeterminate = false,
  children,
}: ToggleProps & { indeterminate?: boolean }) {
  return (
    <label className="nx-checkbox">
      <input
        className="nx-checkbox__input"
        type="checkbox"
        name={name}
        checked={checked}
        disabled={disabled}
        ref={(input) => {
          if (input) input.indeterminate = indeterminate;
        }}
        onChange={(event) => onCheckedChange?.(event.target.checked)}
      />
      <span>{children}</span>
    </label>
  );
}

export function Switch({ checked, onCheckedChange, disabled, name, children }: ToggleProps) {
  return (
    <label className="nx-switch">
      <input
        className="nx-switch__input"
        type="checkbox"
        role="switch"
        name={name}
        checked={checked}
        aria-checked={checked}
        disabled={disabled}
        onChange={(event) => onCheckedChange?.(event.target.checked)}
      />
      <span>{children}</span>
    </label>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
