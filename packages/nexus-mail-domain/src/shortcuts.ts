// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/shortcuts.ts
// Responsibility:   Implements shortcuts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Actions the keyboard can trigger in the mail screen. */
export const SHORTCUT_ACTIONS = [
  'compose',
  'search',
  'next',
  'previous',
  'open',
  'archive',
  'delete',
  'spam',
  'flag',
  'pin',
  'snooze',
  'reply',
  'replyAll',
  'forward',
  'markRead',
  'markUnread',
  'selectAll',
  'toggleSelect',
  'goInbox',
  'goDrafts',
  'goSent',
  'goArchive',
  'goTrash',
  'goMail',
  'goCalendar',
  'goTasks',
  'goContacts',
  'goNotes',
  'goSettings',
  'help',
] as const;

export type ShortcutAction = (typeof SHORTCUT_ACTIONS)[number];

/**
 * Default keys. A binding is one key or a sequence typed one after another ("g i"); modifiers are
 * written `ctrl+`, `alt+`. Letters are the keys of Gmail and Outlook's shortcut set.
 */
export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  compose: 'c',
  search: '/',
  next: 'j',
  previous: 'k',
  open: 'o',
  archive: 'e',
  delete: '#',
  spam: '!',
  flag: 's',
  pin: 'p',
  snooze: 'b',
  reply: 'r',
  replyAll: 'a',
  forward: 'f',
  markRead: 'shift+i',
  markUnread: 'shift+u',
  selectAll: 'ctrl+a',
  toggleSelect: 'x',
  goInbox: 'g i',
  goDrafts: 'g d',
  goSent: 'g t',
  goArchive: 'g a',
  goTrash: 'g #',
  goMail: 'g m',
  goCalendar: 'g c',
  goTasks: 'g z',
  goContacts: 'g k',
  goNotes: 'g n',
  goSettings: 'g s',
  help: '?',
};

export interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);

/**
 * The token of a key press, in the notation of the bindings. Shift is not written for characters
 * ("?" and "#" are typed with it already) but is for letters, so "shift+i" differs from "i".
 */
export function keyToken(event: KeyEventLike): string | null {
  if (MODIFIER_KEYS.has(event.key)) return null;
  const control = event.ctrlKey || event.metaKey;
  let key = event.key.length === 1 ? event.key : event.key.toLowerCase();
  const letter = /^[a-z]$/i.test(key);
  const shift = event.shiftKey && (letter || key.length > 1);
  if (letter) key = key.toLowerCase();
  return `${control ? 'ctrl+' : ''}${event.altKey ? 'alt+' : ''}${shift ? 'shift+' : ''}${key}`;
}

/** The bindings in force: the defaults with the user's changes on top. */
export function effectiveShortcuts(
  overrides: Readonly<Record<string, string>>,
): Record<ShortcutAction, string> {
  const result = { ...DEFAULT_SHORTCUTS };
  for (const action of SHORTCUT_ACTIONS) {
    const custom = overrides[action];
    if (custom !== undefined && isValidBinding(custom)) result[action] = custom;
  }
  return result;
}

const TOKEN = /^(?:ctrl\+)?(?:alt\+)?(?:shift\+)?(?:\S)$|^(?:ctrl\+)?(?:alt\+)?(?:shift\+)?[a-z0-9]{2,}$/;

export function isValidBinding(binding: string): boolean {
  const tokens = binding.trim().split(/\s+/);
  return tokens.length >= 1 && tokens.length <= 3 && tokens.every((token) => TOKEN.test(token));
}

export interface ShortcutConflict {
  actions: [ShortcutAction, ShortcutAction];
  binding: string;
}

/** Pairs of actions that cannot both work: the same keys, or one is the start of the other's sequence. */
export function shortcutConflicts(bindings: Readonly<Record<ShortcutAction, string>>): ShortcutConflict[] {
  const conflicts: ShortcutConflict[] = [];
  const entries = SHORTCUT_ACTIONS.map((action) => [action, bindings[action].trim()] as const);
  entries.forEach(([first, a], index) => {
    for (const [second, b] of entries.slice(index + 1))
      if (a === b || b.startsWith(`${a} `) || a.startsWith(`${b} `))
        conflicts.push({ actions: [first, second], binding: a.length <= b.length ? a : b });
  });
  return conflicts;
}

export interface MatchResult {
  action: ShortcutAction | null;
  /** More keys can still complete a sequence. */
  pending: boolean;
}

/** Turns a stream of key tokens into actions, allowing sequences such as "g i" within a time limit. */
export class ShortcutMatcher {
  private buffer: string[] = [];
  private last = 0;
  private readonly sequences: [string, ShortcutAction][];

  constructor(
    bindings: Readonly<Record<ShortcutAction, string>>,
    private readonly timeoutMs = 1200,
  ) {
    this.sequences = SHORTCUT_ACTIONS.map((action) => [bindings[action].trim(), action]);
  }

  feed(token: string, now: number): MatchResult {
    if (this.buffer.length > 0 && now - this.last > this.timeoutMs) this.buffer = [];
    this.last = now;
    this.buffer.push(token);
    let result = this.resolve();
    if (!result.action && !result.pending && this.buffer.length > 1) {
      this.buffer = [token];
      result = this.resolve();
    }
    if (!result.pending) this.buffer = [];
    return result;
  }

  private resolve(): MatchResult {
    const typed = this.buffer.join(' ');
    const exact = this.sequences.find(([sequence]) => sequence === typed);
    const longer = this.sequences.some(([sequence]) => sequence.startsWith(`${typed} `));
    return { action: longer ? null : (exact?.[1] ?? null), pending: longer };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
