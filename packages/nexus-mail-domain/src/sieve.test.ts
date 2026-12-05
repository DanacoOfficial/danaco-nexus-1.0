// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/sieve.test.ts
// Responsibility:   Implements sieve.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  checkRule,
  decodeRules,
  emptyRule,
  encodeRules,
  isManagedVacation,
  quote,
  type Rule,
  ruleMatches,
  rulesToSieve,
  splitVacationRules,
} from './sieve.js';

const newsletter: Rule = {
  ...emptyRule('Newsletter'),
  conditions: [{ field: 'from', operator: 'contains', value: 'news@' }],
  actions: [{ type: 'move', folder: 'Newsletters' }, { type: 'read' }],
  stop: true,
};

describe('message rules as Sieve', () => {
  it('quotes strings the way Sieve expects', () => {
    expect(quote('a"b\\c')).toBe('"a\\"b\\\\c"');
  });

  it('renders a rule with its flags first, because Sieve files the message with the flags set so far', () => {
    expect(rulesToSieve([newsletter])).toBe(
      [
        'require ["fileinto", "imap4flags"];',
        '',
        '# Newsletter',
        'if address :contains "from" "news@" {',
        '  addflag "\\\\Seen";',
        '  fileinto "Newsletters";',
        '  stop;',
        '}',
        '',
      ].join('\n'),
    );
  });

  it('renders several conditions, exceptions and every kind of action', () => {
    const script = rulesToSieve([
      {
        ...emptyRule('Szef\nważne'),
        match: 'any',
        conditions: [
          { field: 'from', operator: 'contains', value: 'boss@' },
          { field: 'subject', operator: 'startsWith', value: 'Pilne*' },
        ],
        exceptions: [{ field: 'subject', operator: 'contains', value: 're:' }],
        actions: [
          { type: 'forward', address: 'ja@example.com' },
          { type: 'copy', folder: 'Ważne' },
          { type: 'label', keyword: '$label-pilne' },
        ],
      },
    ]);
    expect(script).toContain('require ["copy", "fileinto", "imap4flags"];');
    expect(script).toContain('# Szef ważne');
    expect(script).toContain(
      'if allof(anyof(address :contains "from" "boss@", header :matches "subject" "Pilne\\\\**"), not anyof(header :contains "subject" "re:")) {',
    );
    expect(script.indexOf('addflag "$label-pilne"')).toBeLessThan(script.indexOf('fileinto :copy "Ważne"'));
    expect(script).toContain('redirect :copy "ja@example.com";');
  });

  it('renders body, header, size and domain tests, negation and the date window', () => {
    const script = rulesToSieve([
      {
        ...emptyRule('Różne'),
        conditions: [
          { field: 'body', operator: 'contains', value: 'faktura' },
          { field: 'header', operator: 'exists', value: '', header: 'List-Id' },
          { field: 'header', operator: 'endsWith', value: 'x', header: 'X-Tag', negate: true },
          { field: 'size', operator: 'under', value: '5m' },
          { field: 'senderDomain', operator: 'is', value: 'example.com' },
        ],
        actions: [{ type: 'reject', message: 'Nie przyjmuję' }],
        activeFrom: '2026-10-01',
        activeTo: '2026-10-31',
      },
    ]);
    expect(script).toContain('require ["body", "date", "reject", "relational"];');
    expect(script).toContain('body :text :contains "faktura"');
    expect(script).toContain('exists "List-Id"');
    expect(script).toContain('not header :matches "X-Tag" "*x"');
    expect(script).toContain('size :under 5M');
    expect(script).toContain('address :domain :is "from" "example.com"');
    expect(script).toContain('currentdate :value "ge" "date" "2026-10-01"');
    expect(script).toContain('currentdate :value "le" "date" "2026-10-31"');
    expect(script).toContain('reject "Nie przyjmuję";');
  });

  it('leaves disabled rules out and renders an empty list as an empty script', () => {
    expect(rulesToSieve([{ ...newsletter, enabled: false }])).toBe('\n');
    expect(rulesToSieve([])).toBe('\n');
  });

  it('renders the vacation action with the length of the period', () => {
    const script = rulesToSieve([
      {
        ...emptyRule('Urlop'),
        actions: [{ type: 'vacation', subject: 'Nieobecność', text: 'Wracam w poniedziałek', days: 2 }],
      },
    ]);
    expect(script).toContain('require ["vacation"];');
    expect(script).toContain('vacation :days 2 :subject "Nieobecność" "Wracam w poniedziałek";');
  });

  it('keeps the rules readable from the stored script and upgrades the first version', () => {
    const script = encodeRules([newsletter]);
    expect(decodeRules(script)).toEqual([newsletter]);
    const legacy = {
      name: 'Stara',
      field: 'subject',
      match: 'is',
      value: 'Pilne',
      actions: [{ type: 'flag' }],
      stop: false,
    };
    expect(decodeRules(`# nexus-rules ${JSON.stringify([legacy])}\n`)).toEqual([
      {
        name: 'Stara',
        enabled: true,
        match: 'all',
        conditions: [{ field: 'subject', operator: 'is', value: 'Pilne' }],
        exceptions: [],
        actions: [{ type: 'flag' }],
        stop: false,
      },
    ]);
    expect(decodeRules('require ["fileinto"];')).toEqual([]);
    expect(decodeRules('# nexus-rules {broken')).toEqual([]);
    expect(decodeRules('# nexus-rules {"a":1}')).toEqual([]);
    expect(decodeRules(null)).toEqual([]);
    expect(decodeRules(undefined)).toEqual([]);
  });

  it('reports rules that would do nothing, forward nowhere or contradict themselves', () => {
    expect(checkRule(newsletter)).toEqual([]);
    expect(
      checkRule({
        ...newsletter,
        conditions: [{ field: 'from', operator: 'contains', value: ' ' }],
        actions: [
          { type: 'forward', address: 'not an address' },
          { type: 'move', folder: ' ' },
        ],
      }),
    ).toEqual(['empty-value', 'invalid-forward', 'empty-folder']);
    expect(
      checkRule({ ...newsletter, actions: [{ type: 'forward', address: 'Ja@Example.com' }] }, ['ja@example.com']),
    ).toEqual(['forward-to-self']);
    expect(checkRule({ ...newsletter, actions: [{ type: 'forward', address: 'ja@example.com' }] })).toEqual([]);
    expect(checkRule({ ...newsletter, actions: [] })).toEqual(['no-actions']);
    expect(checkRule({ ...newsletter, conditions: [] })).toEqual(['no-conditions']);
    expect(checkRule({ ...newsletter, name: ' ' })).toEqual(['invalid-name']);
    expect(
      checkRule({
        ...newsletter,
        conditions: [
          { field: 'size', operator: 'over', value: 'duży' },
          { field: 'header', operator: 'exists', value: '', header: 'bad name' },
        ],
        actions: [
          { type: 'reject', message: '' },
          { type: 'label', keyword: '' },
          { type: 'vacation', subject: '', text: '', days: 1 },
        ],
        activeFrom: 'jutro',
      }),
    ).toEqual([
      'invalid-size',
      'invalid-header',
      'empty-message',
      'empty-keyword',
      'reject-combined',
      'invalid-date',
    ]);
  });
});

describe('trying a rule on a message', () => {
  const sample = {
    from: 'anna@example.com',
    to: 'jan@example.com',
    cc: '',
    subject: 'Pilne: faktura',
    body: 'Proszę o opłacenie',
    size: 2048,
    headers: { 'List-Id': '<lista.example.com>' },
  };

  it('evaluates every operator the editor offers', () => {
    const matches = (condition: Rule['conditions'][number]) =>
      ruleMatches({ ...emptyRule('t'), conditions: [condition] }, sample);
    expect(matches({ field: 'from', operator: 'contains', value: 'ANNA' })).toBe(true);
    expect(matches({ field: 'from', operator: 'is', value: 'anna@example.com' })).toBe(true);
    expect(matches({ field: 'subject', operator: 'startsWith', value: 'pilne' })).toBe(true);
    expect(matches({ field: 'subject', operator: 'endsWith', value: 'faktura' })).toBe(true);
    expect(matches({ field: 'subject', operator: 'matches', value: '*faktur?' })).toBe(true);
    expect(matches({ field: 'body', operator: 'contains', value: 'opłacenie' })).toBe(true);
    expect(matches({ field: 'size', operator: 'over', value: '1K' })).toBe(true);
    expect(matches({ field: 'size', operator: 'under', value: '1K' })).toBe(false);
    expect(matches({ field: 'senderDomain', operator: 'is', value: 'example.com' })).toBe(true);
    expect(matches({ field: 'header', operator: 'exists', value: '', header: 'list-id' })).toBe(true);
    expect(matches({ field: 'header', operator: 'contains', value: 'lista', header: 'List-Id' })).toBe(true);
    expect(matches({ field: 'header', operator: 'contains', value: 'x', header: 'X-Brak' })).toBe(false);
    expect(matches({ field: 'from', operator: 'contains', value: 'anna', negate: true })).toBe(false);
  });

  it('combines conditions with all or any, and exceptions cancel the rule', () => {
    const rule: Rule = {
      ...emptyRule('t'),
      conditions: [
        { field: 'from', operator: 'contains', value: 'anna' },
        { field: 'subject', operator: 'contains', value: 'brak' },
      ],
    };
    expect(ruleMatches(rule, sample)).toBe(false);
    expect(ruleMatches({ ...rule, match: 'any' }, sample)).toBe(true);
    expect(
      ruleMatches(
        { ...rule, match: 'any', exceptions: [{ field: 'body', operator: 'contains', value: 'opłacenie' }] },
        sample,
      ),
    ).toBe(false);
    expect(ruleMatches({ ...rule, enabled: false, match: 'any' }, sample)).toBe(false);
    expect(ruleMatches({ ...emptyRule('t'), conditions: [] }, sample)).toBe(false);
    expect(
      ruleMatches(
        { ...emptyRule('t'), conditions: [{ field: 'subject', operator: 'matches', value: 'a\\*b' }] },
        sample,
      ),
    ).toBe(false);
  });
});

describe('two automatic replies', () => {
  it('makes a managed rule for the own domain and one for everybody else', () => {
    const rules = splitVacationRules({
      subject: 'Urlop',
      internalText: 'Pilne? Zadzwoń.',
      externalText: 'Wracam w poniedziałek.',
      ownDomain: 'firma.pl',
      names: ['Własna domena', 'Pozostali'],
      activeFrom: '2026-10-01',
    });
    expect(rules.map((rule) => rule.name)).toEqual(['Własna domena', 'Pozostali']);
    expect(rules.every(isManagedVacation)).toBe(true);
    expect(rules[0]?.conditions[0]).toMatchObject({
      field: 'senderDomain',
      value: 'firma.pl',
      negate: false,
    });
    expect(rules[1]?.conditions[0]).toMatchObject({ negate: true });
    expect(rules[0]?.activeFrom).toBe('2026-10-01');
    expect(rules[0]).not.toHaveProperty('activeTo');
    expect(checkRule(rules[0] ?? emptyRule())).toEqual([]);
    expect(isManagedVacation(newsletter)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
