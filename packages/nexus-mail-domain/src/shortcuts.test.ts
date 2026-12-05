// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/shortcuts.test.ts
// Responsibility:   Implements shortcuts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHORTCUTS,
  effectiveShortcuts,
  isValidBinding,
  keyToken,
  SHORTCUT_ACTIONS,
  ShortcutMatcher,
  shortcutConflicts,
} from './shortcuts.js';

const press = (
  key: string,
  modifiers: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }> = {},
) => keyToken({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...modifiers });

describe('key tokens', () => {
  it('writes characters as typed and names the special keys in lower case', () => {
    expect(press('c')).toBe('c');
    expect(press('#', { shiftKey: true })).toBe('#');
    expect(press('I', { shiftKey: true })).toBe('shift+i');
    expect(press('a', { ctrlKey: true })).toBe('ctrl+a');
    expect(press('a', { metaKey: true })).toBe('ctrl+a');
    expect(press('Delete')).toBe('delete');
    expect(press('ArrowDown', { shiftKey: true })).toBe('shift+arrowdown');
    expect(press('k', { altKey: true })).toBe('alt+k');
  });

  it('ignores the modifier keys themselves', () => {
    expect(press('Shift')).toBeNull();
    expect(press('Control')).toBeNull();
  });
});

describe('bindings', () => {
  it('has a distinct default binding for every action and no conflicts', () => {
    expect(new Set(Object.values(DEFAULT_SHORTCUTS)).size).toBe(SHORTCUT_ACTIONS.length);
    expect(shortcutConflicts(DEFAULT_SHORTCUTS)).toEqual([]);
  });

  it('overrides only what the user changed, and only with valid bindings', () => {
    const bindings = effectiveShortcuts({
      compose: 'n',
      reply: 'bad  binding with four tokens',
      archive: '',
    });
    expect(bindings.compose).toBe('n');
    expect(bindings.reply).toBe(DEFAULT_SHORTCUTS.reply);
    expect(bindings.archive).toBe(DEFAULT_SHORTCUTS.archive);
    expect(isValidBinding('g i')).toBe(true);
    expect(isValidBinding('ctrl+k')).toBe(true);
    expect(isValidBinding('enter')).toBe(true);
    expect(isValidBinding('')).toBe(false);
    expect(isValidBinding('a b c d')).toBe(false);
  });

  it('reports equal bindings and a binding that is the start of a sequence', () => {
    const same = effectiveShortcuts({ compose: 'e' });
    expect(shortcutConflicts(same)).toEqual([{ actions: ['compose', 'archive'], binding: 'e' }]);
    const prefix = effectiveShortcuts({ compose: 'g' });
    expect(shortcutConflicts(prefix).every((conflict) => conflict.binding === 'g')).toBe(true);
    expect(shortcutConflicts(prefix).length).toBeGreaterThan(0);
  });
});

describe('matching key presses to actions', () => {
  it('fires a single key at once', () => {
    const matcher = new ShortcutMatcher(DEFAULT_SHORTCUTS);
    expect(matcher.feed('c', 0)).toEqual({ action: 'compose', pending: false });
    expect(matcher.feed('zzz', 10)).toEqual({ action: null, pending: false });
  });

  it('waits for the rest of a sequence and fires on the last key', () => {
    const matcher = new ShortcutMatcher(DEFAULT_SHORTCUTS);
    expect(matcher.feed('g', 0)).toEqual({ action: null, pending: true });
    expect(matcher.feed('i', 100)).toEqual({ action: 'goInbox', pending: false });
  });

  it('forgets a sequence that took too long, and restarts on a key that does not continue it', () => {
    const matcher = new ShortcutMatcher(DEFAULT_SHORTCUTS, 1000);
    matcher.feed('g', 0);
    expect(matcher.feed('i', 5000)).toEqual({ action: null, pending: false });
    matcher.feed('g', 6000);
    expect(matcher.feed('e', 6100)).toEqual({ action: 'archive', pending: false });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
