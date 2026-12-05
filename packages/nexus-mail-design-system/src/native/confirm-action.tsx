// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/confirm-action.tsx
// Responsibility:   Implements confirm-action.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Text } from 'react-native';
import { Button, type ButtonSize, type ButtonVariant } from './button.js';
import { Dialog } from './dialog.js';
import { type NativeTheme, useStyles } from './theme.js';

export interface ConfirmActionProps {
  /** Text of the button that opens the confirmation; names the action, for example "Usuń regułę". */
  label: string;
  accessibilityLabel?: string;
  /** Heading of the confirmation window. */
  title: string;
  /** What the action does and that it cannot be taken back. */
  description?: string;
  /** What exactly is affected (an address, a name). */
  target?: string;
  /** Text of the button that carries the action out; names it, never "OK". */
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

function createStyles(theme: NativeTheme) {
  return {
    target: {
      color: theme.color.text,
      fontFamily: theme.fontFamily,
      fontSize: theme.fontSize.md,
      fontWeight: theme.fontWeight.semibold,
    },
  } as const;
}

/**
 * Button for an operation that cannot be undone (delete, revoke). It opens a confirmation window whose action
 * button names the action; the cancel button and the close button leave things as they were. Same contract as
 * the web `ConfirmAction`.
 */
export function ConfirmAction({
  label,
  accessibilityLabel,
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
}: ConfirmActionProps) {
  const styles = useStyles(createStyles);
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        title={label}
        variant={variant}
        size={size}
        {...(disabled !== undefined ? { disabled } : {})}
        {...(accessibilityLabel ? { accessibilityLabel } : {})}
        onPress={() => {
          setOpen(true);
        }}
      />
      <Dialog
        visible={open}
        onClose={close}
        title={title}
        {...(description ? { description } : {})}
        closeLabel={closeLabel}
        footer={
          <>
            <Button title={cancelLabel} variant="ghost" onPress={close} />
            <Button
              title={confirmLabel}
              variant="danger"
              onPress={() => {
                close();
                void onConfirm();
              }}
            />
          </>
        }
      >
        {target ? <Text style={styles.target}>{target}</Text> : null}
      </Dialog>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
