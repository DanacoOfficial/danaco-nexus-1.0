// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/automation-helpers.test.ts
// Responsibility:   Implements automation-helpers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { emptyRule, encodeRules, type Rule } from '@nexus-mail/domain';
import type { Mailbox } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import {
  blankAction,
  blankCondition,
  domainOf,
  editableRules,
  EMPTY_VACATION,
  firstLabel,
  firstRuleFailure,
  folderPaths,
  loadRules,
  loadVacation,
  localInputToUtc,
  moveRule,
  newRule,
  RULES_SCRIPT,
  ruleProblemKey,
  rulesActingOn,
  saveRules,
  saveVacation,
  utcToLocalInput,
  withDay,
  withField,
} from './automation.js';

const mailbox = (id: string, name: string, parentId: string | null = null) => ({ id, name, parentId }) as Mailbox;

const ruleFrom = (value: string, over: Partial<Rule> = {}): Rule => ({
  ...emptyRule(),
  name: `od ${value}`,
  conditions: [{ field: 'from', operator: 'contains', value }],
  actions: [{ type: 'discard' }],
  ...over,
});

describe('building rules', () => {
  it('makes an empty action of every kind', () => {
    expect(blankAction('move', 'Praca', 'k')).toEqual({ type: 'move', folder: 'Praca' });
    expect(blankAction('copy', 'Praca', 'k')).toEqual({ type: 'copy', folder: 'Praca' });
    expect(blankAction('label', 'Praca', '$label-1')).toEqual({ type: 'label', keyword: '$label-1' });
    expect(blankAction('forward', 'Praca', 'k')).toEqual({ type: 'forward', address: '' });
    expect(blankAction('reject', 'Praca', 'k')).toEqual({ type: 'reject', message: '' });
    expect(blankAction('vacation', 'Praca', 'k')).toEqual({ type: 'vacation', subject: '', text: '', days: 1 });
    expect(blankAction('flag', 'Praca', 'k')).toEqual({ type: 'flag' });
    expect(blankAction('discard', 'Praca', 'k')).toEqual({ type: 'discard' });
  });

  it('makes an empty condition and a new rule that moves to the first folder', () => {
    expect(blankCondition()).toEqual({ field: 'from', operator: 'contains', value: '' });
    expect(newRule('Praca').actions).toEqual([{ type: 'move', folder: 'Praca' }]);
  });

  it('changes the field of a condition to the first operator it offers and keeps the negation', () => {
    const changed = withField({ field: 'from', operator: 'contains', value: 'x', negate: true }, 'size');
    expect(changed.field).toBe('size');
    expect(changed.value).toBe('');
    expect(changed.negate).toBe(true);
    expect(withField({ field: 'from', operator: 'contains', value: 'x' }, 'subject')).not.toHaveProperty('negate');
  });

  it('sets or removes the first and last day of a rule', () => {
    const rule = withDay(emptyRule(), 'activeFrom', '2026-12-01');
    expect(rule.activeFrom).toBe('2026-12-01');
    expect(withDay(rule, 'activeTo', '2026-12-31').activeTo).toBe('2026-12-31');
    expect(withDay(rule, 'activeFrom', '')).not.toHaveProperty('activeFrom');
  });

  it('writes folders as paths and orders them', () => {
    const list = [mailbox('c', 'Klient', 'p'), mailbox('p', 'Projekty'), mailbox('a', 'Archiwum')];
    expect(folderPaths(list)).toEqual(['Archiwum', 'Projekty', 'Projekty/Klient']);
  });

  it('takes the keyword of the first category, or none', () => {
    expect(firstLabel([])).toBe('');
    expect(firstLabel([{ id: 'c1', name: 'Praca' } as never])).toBe('$label-c1');
  });

  it('moves a rule, and leaves the list as it is at the ends', () => {
    const [a, b, c] = [ruleFrom('a'), ruleFrom('b'), ruleFrom('c')];
    expect(moveRule([a, b, c], 0, 1)).toEqual([b, a, c]);
    expect(moveRule([a, b, c], 0, -1)).toEqual([a, b, c]);
    expect(moveRule([a, b, c], 2, 3)).toEqual([a, b, c]);
  });
});

describe('checking and trying rules', () => {
  it('finds the first rule that would be useless, and names the problem', () => {
    expect(firstRuleFailure([ruleFrom('a')])).toBeNull();
    const failure = firstRuleFailure([ruleFrom('a'), { ...emptyRule(), actions: [] }]);
    expect(failure?.index).toBe(1);
    expect(ruleProblemKey(failure!.problem)).toBe(`rules.problem.${failure!.problem}`);
  });

  it('saves a list that passes the check, and reports the one that does not without saving', async () => {
    const api = { sieveScript: vi.fn(), saveSieveScript: vi.fn(() => Promise.resolve()) };
    await expect(saveRules(api, [ruleFrom('a')])).resolves.toBeNull();
    expect(api.saveSieveScript).toHaveBeenCalledWith(RULES_SCRIPT, expect.any(String));
    api.saveSieveScript.mockClear();
    const failure = await saveRules(api, [{ ...emptyRule(), actions: [] }]);
    expect(failure?.index).toBe(0);
    expect(api.saveSieveScript).not.toHaveBeenCalled();
  });

  it('lists the rules that would act on a sample message, leaving out the disabled ones', () => {
    const rules = [ruleFrom('anna'), ruleFrom('anna', { enabled: false }), ruleFrom('jan')];
    const acting = rulesActingOn(rules, { from: 'anna@example.pl', subject: 'T', body: 'Treść' });
    expect(acting).toHaveLength(1);
    expect(acting[0]).toBe(rules[0]);
  });

  it('loads the rules from the script, and none when there is no script', async () => {
    const script = { content: encodeRules([ruleFrom('anna')]) };
    await expect(loadRules({ sieveScript: () => Promise.resolve(script) as never })).resolves.toHaveLength(1);
    await expect(loadRules({ sieveScript: () => Promise.resolve(null) as never })).resolves.toEqual([]);
  });

  it('leaves out the rules of the automatic reply from the ones the person edits', () => {
    const rules = [ruleFrom('a'), ruleFrom('b')];
    expect(editableRules(rules).map((entry) => entry.index)).toEqual([0, 1]);
  });
});

describe('automatic reply', () => {
  const api = (over: Record<string, unknown> = {}) => ({
    vacation: vi.fn(() => Promise.resolve(null as unknown)),
    setVacation: vi.fn(() => Promise.resolve()),
    sieveScript: vi.fn(() => Promise.resolve(null as unknown)),
    saveSieveScript: vi.fn(() => Promise.resolve()),
    ...over,
  });

  it('loads an empty form when nothing is set up', async () => {
    await expect(loadVacation(api() as never)).resolves.toEqual(EMPTY_VACATION);
  });

  it('loads the reply of the server', async () => {
    const server = api({
      vacation: vi.fn(() =>
        Promise.resolve({ isEnabled: true, fromDate: '2026-12-01T00:00:00Z', toDate: '2026-12-10T00:00:00Z', subject: 'Urlop', textBody: 'Wracam 10.' }),
      ),
    });
    await expect(loadVacation(server as never)).resolves.toMatchObject({
      enabled: true,
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-10T00:00:00Z',
      subject: 'Urlop',
      text: 'Wracam 10.',
      split: false,
    });
  });

  it('saves one text as the vacation response of the server', async () => {
    const server = api();
    await saveVacation(server as never, { ...EMPTY_VACATION, enabled: true, subject: 'Urlop', text: 'Wracam.' }, { ownDomain: 'firma.pl', names: ['Wewnętrzna', 'Zewnętrzna'] });
    expect(server.setVacation).toHaveBeenCalledWith({ isEnabled: true, fromDate: null, toDate: null, subject: 'Urlop', textBody: 'Wracam.', htmlBody: null });
    expect(server.saveSieveScript).toHaveBeenCalledWith(RULES_SCRIPT, expect.any(String));
  });

  it('saves nothing in the fields that are empty', async () => {
    const server = api();
    await saveVacation(server as never, EMPTY_VACATION, { ownDomain: 'firma.pl', names: ['a', 'b'] });
    expect(server.setVacation).toHaveBeenCalledWith({ isEnabled: false, fromDate: null, toDate: null, subject: null, textBody: null, htmlBody: null });
  });

  it('saves two texts as two rules of the script, in the days chosen, and switches the vacation response off', async () => {
    const server = api();
    const form = {
      ...EMPTY_VACATION,
      enabled: true,
      split: true,
      from: '2026-12-01T08:00:00Z',
      to: '2026-12-10T08:00:00Z',
      subject: 'Urlop',
      internal: 'Dla zespołu',
      external: 'Dla klientów',
    };
    await saveVacation(server as never, form, { ownDomain: 'firma.pl', names: ['Wewnętrzna', 'Zewnętrzna'] });
    const script = (server.saveSieveScript.mock.calls[0] as unknown as [string, string])[1];
    expect(script).toContain('Dla zespołu');
    expect(script).toContain('Dla klientów');
    expect(server.setVacation).toHaveBeenCalledWith(expect.objectContaining({ isEnabled: false, textBody: null }));
    const loaded = await loadVacation(
      api({
        sieveScript: vi.fn(() => Promise.resolve({ content: script })),
        vacation: vi.fn(() => Promise.resolve({ isEnabled: false, subject: 'Urlop' })),
      }) as never,
    );
    expect(loaded).toMatchObject({ split: true, enabled: true, internal: 'Dla zespołu', external: 'Dla klientów' });
  });
});

describe('addresses and times', () => {
  it('takes the domain of an address in lower case', () => {
    expect(domainOf('Jan@Firma.PL')).toBe('firma.pl');
    expect(domainOf('bez-malpy')).toBe('bez-malpy');
  });

  it('converts a time between the field of a form and the UTC time of the server', () => {
    expect(utcToLocalInput(null)).toBe('');
    expect(localInputToUtc('')).toBeNull();
    const local = utcToLocalInput('2026-12-01T08:30:00Z');
    expect(local).toMatch(/^2026-12-01T\d{2}:\d{2}$/);
    expect(localInputToUtc(local)).toBe('2026-12-01T08:30:00Z');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
