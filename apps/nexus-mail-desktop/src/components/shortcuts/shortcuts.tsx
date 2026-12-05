// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/shortcuts/shortcuts.tsx
// Responsibility:   Implements shortcuts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo } from 'react';
import { Button, Dialog } from '@nexus-mail/design-system/web';
import {
  DEFAULT_SHORTCUTS,
  effectiveShortcuts,
  isValidBinding,
  keyToken,
  SHORTCUT_ACTIONS,
  ShortcutMatcher,
  shortcutConflicts,
  type ShortcutAction,
} from '@nexus-mail/domain';
import { useApp } from '../../app-context.js';
import './shortcuts.css';

/** Keys that work regardless of the bindings. */
const FIXED_KEYS = [
  { keys: '↑ ↓', label: 'shortcuts.fixed_move' },
  { keys: 'Enter', label: 'shortcuts.fixed_open' },
  { keys: 'Shift + ↑ ↓', label: 'shortcuts.fixed_select' },
  { keys: 'Delete', label: 'shortcuts.fixed_delete' },
  { keys: 'Ctrl + Enter', label: 'shortcuts.fixed_send' },
  { keys: 'Esc', label: 'shortcuts.fixed_close' },
] as const;

/** The binding as it is read: `g i` is "G, then I". */
export function bindingText(binding: string): string {
  return binding
    .split(' ')
    .map((token) => token.replace(/\+/g, ' + '))
    .join(', ');
}

/**
 * Runs the action of a key or key sequence pressed outside text fields. The caller gets the action;
 * keys typed in inputs, dialogs, menus and the editor never reach it.
 */
export function useShortcuts(
  overrides: Readonly<Record<string, string>>,
  run: (action: ShortcutAction) => void,
) {
  const bindings = useMemo(() => effectiveShortcuts(overrides), [overrides]);
  const matcher = useMemo(() => new ShortcutMatcher(bindings), [bindings]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, [role="dialog"], [role="menu"], [role="textbox"]'))
      )
        return;
      const token = keyToken(event);
      if (token === null) return;
      if (token === 'delete') {
        event.preventDefault();
        run('delete');
        return;
      }
      const result = matcher.feed(token, Date.now());
      if (result.action) {
        event.preventDefault();
        run(result.action);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [matcher, run]);
}

/** Overlay listing the keyboard shortcuts (opened with "?"). */
export function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  const { translator, settings } = useApp();
  const t = translator.t;
  const bindings = effectiveShortcuts(settings.shortcuts);
  return (
    <Dialog open onClose={onClose} title={t('shortcuts.title')} closeLabel={t('actions.close')}>
      <dl className="shortcuts-help">
        {SHORTCUT_ACTIONS.map((action) => (
          <div key={action} className="shortcuts-help-row">
            <dt>
              <kbd className="shortcuts-key">{bindingText(bindings[action])}</kbd>
            </dt>
            <dd>{t(`shortcuts.action_${action}`)}</dd>
          </div>
        ))}
        {FIXED_KEYS.map((shortcut) => (
          <div key={shortcut.keys} className="shortcuts-help-row">
            <dt>
              <kbd className="shortcuts-key">{shortcut.keys}</kbd>
            </dt>
            <dd>{t(shortcut.label)}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}

/** Keyboard shortcuts in the settings: every action with its keys, editable; conflicting bindings are named. */
export function ShortcutsPanel() {
  const { translator, settings, changeSettings } = useApp();
  const t = translator.t;
  const bindings = effectiveShortcuts(settings.shortcuts);
  const conflicts = shortcutConflicts(bindings);
  const change = (action: ShortcutAction, value: string) => {
    const next = { ...settings.shortcuts };
    if (value.trim() === DEFAULT_SHORTCUTS[action]) Reflect.deleteProperty(next, action);
    else next[action] = value.trim();
    changeSettings({ shortcuts: next });
  };
  return (
    <div className="shortcuts-panel">
      <p className="shortcuts-panel-intro">{t('shortcuts.intro')}</p>
      {conflicts.length > 0 ? (
        <p role="alert" className="shortcuts-panel-conflict">
          {t('shortcuts.conflict')}:{' '}
          {conflicts
            .map(
              (conflict) =>
                `${t(`shortcuts.action_${conflict.actions[0]}`)} / ${t(`shortcuts.action_${conflict.actions[1]}`)}`,
            )
            .join('; ')}
        </p>
      ) : null}
      <ul className="shortcuts-panel-list">
        {SHORTCUT_ACTIONS.map((action) => {
          const custom = settings.shortcuts[action];
          const invalid = custom !== undefined && !isValidBinding(custom);
          return (
            <li key={action} className="shortcuts-panel-row">
              <label htmlFor={`shortcut-${action}`}>{t(`shortcuts.action_${action}`)}</label>
              <input
                id={`shortcut-${action}`}
                className="shortcuts-panel-input"
                defaultValue={bindings[action]}
                aria-invalid={invalid}
                onBlur={(event) => {
                  const value = event.target.value.trim();
                  if (isValidBinding(value)) change(action, value);
                  else event.target.value = bindings[action];
                }}
              />
              <Button
                size="sm"
                disabled={custom === undefined}
                aria-label={`${t('shortcuts.reset')}: ${t(`shortcuts.action_${action}`)}`}
                onClick={() => {
                  change(action, DEFAULT_SHORTCUTS[action]);
                }}
              >
                {t('shortcuts.reset')}
              </Button>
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
