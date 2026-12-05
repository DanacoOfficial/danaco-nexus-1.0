// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/confirm-action.tsx
// Responsibility:   Implements confirm-action.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useState } from 'react';
import { Button, type ButtonSize, type ButtonVariant } from './button.js';
import { Dialog } from './dialog.js';
import { cx } from './internal.js';

export interface ConfirmActionProps {
  /** Text of the button that opens the confirmation; names the action, for example "Usuń grupę". */
  label: string;
  /** Accessible name of the opening button when it must name the target, for example "Usuń grupę rodzina@firma.pl". */
  accessibleName?: string;
  /** Heading and name of the confirmation window. */
  title: string;
  /** What the action does and that it cannot be taken back. */
  description?: string;
  /** What exactly is affected (an address, a name); shown in the window and read out with the heading. */
  target?: string;
  /** Text of the button that carries the action out; names it, never "OK" or "Potwierdź". */
  confirmLabel: string;
  cancelLabel: string;
  /** Accessible name of the close button of the window. */
  closeLabel: string;
  /** Runs once the person confirmed; the window closes first, and the opening button gets focus back. */
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/**
 * Button for an operation that cannot be undone (delete, revoke, cancel a sending). Pressing it opens a
 * confirmation window (`Dialog`) whose action button names the action; Escape and the cancel button
 * leave things as they were. Focus returns to the opening button because the `Dialog` does so.
 */
export function ConfirmAction({
  label,
  accessibleName,
  title,
  description,
  target,
  confirmLabel,
  cancelLabel,
  closeLabel,
  onConfirm,
  disabled,
  variant = 'secondary',
  size = 'md',
  className,
}: ConfirmActionProps) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={cx('nm-confirm-trigger', className)}
        disabled={disabled}
        aria-label={accessibleName}
        aria-haspopup="dialog"
        onClick={(event) => {
          // Some browsers (Safari) do not focus a button on click; the dialog gives focus back to the element
          // that was focused when it opened, so the button takes focus first.
          event.currentTarget.focus();
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={title}
        {...(description ? { description } : {})}
        closeLabel={closeLabel}
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              {cancelLabel}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                close();
                void onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </>
        }
      >
        {target ? <p className="nm-confirm-target">{target}</p> : null}
      </Dialog>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
