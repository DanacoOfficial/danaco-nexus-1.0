// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/confirm-button.tsx
// Responsibility:   Implements confirm-button.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { ConfirmAction } from '@nexus-mail/design-system/web';
import type { Texts } from './panel';

/**
 * A button for an operation that cannot be taken back (delete, revoke, cancel a sending): the person
 * confirms it in a window whose action button names the operation (`ConfirmAction` of the design system).
 */
export function ConfirmButton({
  t,
  label,
  title,
  target,
  description,
  confirmLabel,
  onConfirm,
}: {
  t: Texts;
  /** Text of the button that opens the confirmation. */
  label: string;
  title: string;
  /** What is affected, for example an address; also names the opening button for assistive technology. */
  target: string;
  description?: string;
  /** Text of the action button of the window; defaults to `label`. */
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <ConfirmAction
      label={label}
      accessibleName={`${label} ${target}`}
      title={title}
      description={description ?? t.confirmIrreversible}
      target={target}
      confirmLabel={confirmLabel ?? label}
      cancelLabel={t.cancel}
      closeLabel={t.close}
      onConfirm={onConfirm}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
