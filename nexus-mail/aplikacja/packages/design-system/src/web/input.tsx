import { type InputHTMLAttributes, type Ref, type TextareaHTMLAttributes, useId } from 'react';
import { Field, fieldControlProps } from './field.js';
import { cx } from './internal.js';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  /** The label is read out but not shown. */
  labelHidden?: boolean;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Single-line text field with a visible label, optional hint and error text. */
export function Input({ label, labelHidden, hint, error, id, className, required, ref, ...rest }: InputProps) {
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
      <input
        {...rest}
        {...fieldControlProps(controlId, { hint, error })}
        ref={ref}
        required={required}
        className="nm-input"
      />
    </Field>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  /** The label is read out but not shown. */
  labelHidden?: boolean;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/** Multi-line text field; rows default to three. */
export function Textarea({
  label,
  labelHidden,
  hint,
  error,
  id,
  className,
  required,
  rows = 3,
  ref,
  ...rest
}: TextareaProps) {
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
      <textarea
        {...rest}
        {...fieldControlProps(controlId, { hint, error })}
        ref={ref}
        required={required}
        rows={rows}
        className={cx('nm-input', 'nm-input-multiline')}
      />
    </Field>
  );
}
