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
  className?: string | undefined;
  children: ReactNode;
}

/** Label, control slot, hint and error of one form field. */
export function Field({ id, label, hint, error, required = false, className, children }: FieldProps) {
  return (
    <div className={cx('nm-field', error && 'nm-field-invalid', className)}>
      <label className="nm-field-label" htmlFor={id}>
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
