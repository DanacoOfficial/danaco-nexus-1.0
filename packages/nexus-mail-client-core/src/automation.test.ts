// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/automation.test.ts
// Responsibility:   Implements automation.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { decodeRules, emptyRule, encodeRules, type Rule } from '@nexus-mail/domain';
import type { Mailbox } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import {
  blankAction,
  editableRules,
  EMPTY_VACATION,
  firstRuleFailure,
  folderPaths,
  loadRules,
  loadVacation,
  localInputToUtc,
  moveRule,
  newRule,
  RULES_SCRIPT,
  rulesActingOn,
  saveRules,
  saveVacation,
  utcToLocalInput,
  withDay,
  withField,
} from './automation.js';

const valid = (name: string): Rule => ({
  ...emptyRule(name),
  conditions: [{ field: 'from', operator: 'contains', value: 'szef@firma.pl' }],
  actions: [{ type: 'move', folder: 'Praca' }],
});

function sieve(initial: Rule[] = []) {
  let script = initial.length > 0 ? encodeRules(initial) : null;
  const api = {
    sieveScript: vi.fn(() => Promise.resolve(script === null ? null : { id: 's1', content: script })),
    saveSieveScript: vi.fn((_name: string, content: string) => {
      script = content;
      return Promise.resolve();
    }),
    vacation: vi.fn().mockResolvedValue(null),
    setVacation: vi.fn().mockResolvedValue(undefined),
  };
  return { api, saved: () => decodeRules(script) };
}

describe('rules', () => {
  it('builds the argument of each action type', () => {
    expect(blankAction('move', 'Praca', '')).toEqual({ type: 'move', folder: 'Praca' });
    expect(blankAction('label', 'x', '$label-a')).toEqual({ type: 'label', keyword: '$label-a' });
    expect(blankAction('forward', '', '')).toEqual({ type: 'forward', address: '' });
    expect(blankAction('read', '', '')).toEqual({ type: 'read' });
    expect(blankAction('vacation', '', '')).toMatchObject({ type: 'vacation', days: 1 });
  });

  it('resets the operator and the value when the field changes, keeping the negation', () => {
    expect(
      withField({ field: 'from', operator: 'is', value: 'x', negate: true }, 'size'),
    ).toEqual({ field: 'size', operator: 'over', value: '', negate: true });
  });

  it('sets and clears the day a rule is in force', () => {
    const rule = withDay(valid('a'), 'activeFrom', '2026-10-01');
    expect(rule.activeFrom).toBe('2026-10-01');
    expect('activeFrom' in withDay(rule, 'activeFrom', '')).toBe(false);
  });

  it('lists folder paths and a new rule that moves to the first of them', () => {
    const boxes = [
      { id: '1', name: 'Praca', parentId: null },
      { id: '2', name: 'Klienci', parentId: '1' },
    ] as unknown as Mailbox[];
    expect(folderPaths(boxes)).toEqual(['Praca', 'Praca/Klienci']);
    expect(newRule('Praca').actions).toEqual([{ type: 'move', folder: 'Praca' }]);
  });

  it('reads the saved list, hides the rules of the automatic reply and finds the first invalid rule', async () => {
    const managed: Rule = { ...valid('auto'), managed: 'vacation' };
    const { api } = sieve([valid('a'), managed, { ...emptyRule('b') }]);
    const rules = await loadRules(api);
    expect(editableRules(rules).map((entry) => entry.index)).toEqual([0, 2]);
    expect(firstRuleFailure(rules)).toMatchObject({ index: 2, problem: 'empty-value' });
  });

  it('does not save a list with an invalid rule and saves a valid one under the script name', async () => {
    const { api, saved } = sieve();
    expect(await saveRules(api, [{ ...emptyRule('zła') }])).toMatchObject({ index: 0 });
    expect(api.saveSieveScript).not.toHaveBeenCalled();
    expect(await saveRules(api, [valid('dobra')])).toBeNull();
    expect(api.saveSieveScript).toHaveBeenCalledWith(RULES_SCRIPT, expect.any(String));
    expect(saved().map((rule) => rule.name)).toEqual(['dobra']);
  });

  it('tries the list on a sample message and moves rules', () => {
    const rules = [valid('szef'), { ...valid('wyłączona'), enabled: false }];
    expect(rulesActingOn(rules, { from: 'szef@firma.pl', subject: '', body: '' }).map((r) => r.name)).toEqual([
      'szef',
    ]);
    expect(moveRule(rules, 0, 1).map((r) => r.name)).toEqual(['wyłączona', 'szef']);
    expect(moveRule(rules, 0, 5)).toEqual(rules);
  });
});

describe('automatic reply', () => {
  const names = ['Własna domena', 'Pozostali'] as const;

  it('reads an empty account as a switched-off reply', async () => {
    const { api } = sieve();
    expect(await loadVacation(api)).toEqual(EMPTY_VACATION);
  });

  it('saves one text as the JMAP vacation response and keeps the other rules', async () => {
    const { api, saved } = sieve([valid('a')]);
    await saveVacation(
      api,
      { ...EMPTY_VACATION, enabled: true, subject: 'Urlop', text: 'Wracam w poniedziałek' },
      { ownDomain: 'firma.pl', names },
    );
    expect(api.setVacation).toHaveBeenCalledWith(
      expect.objectContaining({ isEnabled: true, subject: 'Urlop', textBody: 'Wracam w poniedziałek' }),
    );
    expect(saved().map((rule) => rule.name)).toEqual(['a']);
  });

  it('saves two texts as two managed rules and switches the vacation response off', async () => {
    const { api, saved } = sieve([valid('a')]);
    const form = { ...EMPTY_VACATION, enabled: true, split: true, subject: 'Urlop', internal: 'Do zobaczenia', external: 'Dziękuję' };
    await saveVacation(api, form, { ownDomain: 'firma.pl', names });
    expect(api.setVacation).toHaveBeenCalledWith(expect.objectContaining({ isEnabled: false, textBody: null }));
    expect(saved().filter((rule) => rule.managed === 'vacation')).toHaveLength(2);
    const loaded = await loadVacation(api);
    expect(loaded).toMatchObject({ split: true, enabled: true, internal: 'Do zobaczenia', external: 'Dziękuję' });
  });

  it('converts between UTC and the value of a local date-time field', () => {
    const utc = '2026-10-12T08:30:00Z';
    expect(localInputToUtc(utcToLocalInput(utc))).toBe(utc);
    expect(utcToLocalInput(null)).toBe('');
    expect(localInputToUtc('')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
