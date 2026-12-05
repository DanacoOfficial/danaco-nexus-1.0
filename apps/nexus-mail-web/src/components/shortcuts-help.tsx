// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/shortcuts-help.tsx
// Responsibility:   Implements shortcuts-help.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { SHORTCUT_ACTIONS, type ShortcutAction } from '@nexus-mail/domain';
import type { MessageKey } from '../i18n/messages';
import { Dialog } from './dialog';

/** Keys that work regardless of the bindings. */
export const FIXED_KEYS: readonly { keys: string; action: MessageKey }[] = [
  { keys: '↑ ↓', action: 'shortcutMove' },
  { keys: 'Enter', action: 'shortcutOpen' },
  { keys: 'Shift + ↑ ↓', action: 'shortcutSelect' },
  { keys: 'Delete', action: 'delete' },
  { keys: 'Ctrl + Enter', action: 'send' },
  { keys: 'Esc', action: 'close' },
];

export function shortcutLabel(action: ShortcutAction): MessageKey {
  return `shortcut_${action}` as MessageKey;
}

/** The binding as it is read: `g i` is "G, then I". */
export function bindingText(binding: string): string {
  return binding
    .split(' ')
    .map((token) => token.replace(/\+/g, ' + '))
    .join(', ');
}

export interface ShortcutsHelpProps {
  t: Record<MessageKey, string>;
  bindings: Readonly<Record<ShortcutAction, string>>;
  onClose: () => void;
}

/** Overlay listing the keyboard shortcuts (opened with "?"). */
export function ShortcutsHelp({ t, bindings, onClose }: ShortcutsHelpProps) {
  return (
    <Dialog title={t.shortcuts} closeLabel={t.close} onClose={onClose}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {SHORTCUT_ACTIONS.map((action) => (
          <div key={action} className="contents">
            <dt>
              <kbd className="rounded bg-subtle px-2 py-0.5 font-mono text-sm">
                {bindingText(bindings[action])}
              </kbd>
            </dt>
            <dd>{t[shortcutLabel(action)]}</dd>
          </div>
        ))}
        {FIXED_KEYS.map((shortcut) => (
          <div key={shortcut.keys} className="contents">
            <dt>
              <kbd className="rounded bg-subtle px-2 py-0.5 font-mono text-sm">{shortcut.keys}</kbd>
            </dt>
            <dd>{t[shortcut.action]}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
