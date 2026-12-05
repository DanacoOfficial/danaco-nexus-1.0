// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/editor.tsx
// Responsibility:   Implements editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { KeyboardEvent, ReactNode, SyntheticEvent } from 'react';
import { cx } from './internal.js';

export interface EditorProps {
  label: string;
  fields: ReactNode;
  toolbar?: ReactNode;
  /** The editable surface; the editing engine stays in the application. */
  children: ReactNode;
  footer: ReactNode;
  /** Save state such as "Zapisano szkic", announced politely. */
  status?: string;
  /** Called on submit and on Ctrl or Cmd with Enter. */
  onSubmit: () => void;
  className?: string;
}

export function Editor({
  label,
  fields,
  toolbar,
  children,
  footer,
  status,
  onSubmit,
  className,
}: EditorProps) {
  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  const shortcut = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      onSubmit();
    }
  };
  return (
    <form
      className={cx('nm-editor', className)}
      aria-label={label}
      onSubmit={submit}
      onKeyDown={shortcut}
      noValidate
    >
      <div className="nm-editor-fields">{fields}</div>
      {toolbar ? <div className="nm-editor-toolbar">{toolbar}</div> : null}
      <div className="nm-editor-surface">{children}</div>
      <div className="nm-editor-footer">
        <div className="nm-editor-actions">{footer}</div>
        <p className="nm-editor-status" role="status">
          {status ?? ''}
        </p>
      </div>
    </form>
  );
}

export interface EditorRowProps {
  label: string;
  htmlFor: string;
  children: ReactNode;
}

export function EditorRow({ label, htmlFor, children }: EditorRowProps) {
  return (
    <div className="nm-editor-row">
      <label className="nm-editor-row-label" htmlFor={htmlFor}>
        {label}
      </label>
      <div className="nm-editor-row-control">{children}</div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
