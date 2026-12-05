// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/shortcuts-section.tsx
// Responsibility:   Implements shortcuts-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  DEFAULT_SHORTCUTS,
  effectiveShortcuts,
  isValidBinding,
  SHORTCUT_ACTIONS,
  shortcutConflicts,
  type ShortcutAction,
} from '@nexus-mail/domain';
import { shortcutLabel } from '../shortcuts-help';
import type { SettingsContext } from './context';

/** Keyboard shortcuts: every action with its keys, editable; conflicting bindings are named. */
export function ShortcutsSection({ t, settings, updateSettings }: SettingsContext) {
  const bindings = effectiveShortcuts(settings.shortcuts);
  const conflicts = shortcutConflicts(bindings);
  const change = (action: ShortcutAction, value: string) => {
    const next = { ...settings.shortcuts };
    if (value.trim() === DEFAULT_SHORTCUTS[action]) Reflect.deleteProperty(next, action);
    else next[action] = value.trim();
    void updateSettings({ shortcuts: next });
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{t.shortcutsIntro}</p>
      {conflicts.length > 0 ? (
        <p role="alert" className="text-danger">
          {t.shortcutConflict}:{' '}
          {conflicts
            .map(
              (conflict) =>
                `${t[shortcutLabel(conflict.actions[0])]} / ${t[shortcutLabel(conflict.actions[1])]}`,
            )
            .join('; ')}
        </p>
      ) : null}
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {SHORTCUT_ACTIONS.map((action) => {
          const custom = settings.shortcuts[action];
          const invalid = custom !== undefined && !isValidBinding(custom);
          return (
            <li key={action} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <label htmlFor={`nm-shortcut-${action}`} className="min-w-0 flex-1">
                {t[shortcutLabel(action)]}
              </label>
              <input
                id={`nm-shortcut-${action}`}
                className="w-32 rounded-lg border border-line bg-canvas px-2 py-1 font-mono"
                defaultValue={bindings[action]}
                aria-invalid={invalid}
                onBlur={(event) => {
                  const value = event.target.value.trim();
                  if (isValidBinding(value)) change(action, value);
                  else event.target.value = bindings[action];
                }}
              />
              <button
                type="button"
                disabled={custom === undefined}
                className="rounded-lg px-2 py-1 hover:bg-hover disabled:opacity-40"
                onClick={() => {
                  change(action, DEFAULT_SHORTCUTS[action]);
                }}
              >
                {t.resetShortcut}
                <span className="nm-sr-only"> {t[shortcutLabel(action)]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
