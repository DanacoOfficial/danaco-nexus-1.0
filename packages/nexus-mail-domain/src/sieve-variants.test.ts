// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/sieve-variants.test.ts
// Responsibility:   Implements sieve-variants.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  type Condition,
  type Rule,
  type RuleSample,
  checkRule,
  emptyRule,
  ruleMatches,
  rulesToSieve,
  splitVacationRules,
} from './sieve.js';

const rule = (name: string, extra: Partial<Rule> = {}): Rule => ({
  ...emptyRule(name),
  actions: [{ type: 'read' }],
  ...extra,
});

const lineWith = (script: string, start: string) => script.split('\n').find((line) => line.startsWith(start));

describe('rendering less common rules as Sieve', () => {
  it('renders exact and wildcard tests and the actions that flag and discard', () => {
    const script = rulesToSieve([
      rule('Faktury', {
        conditions: [
          { field: 'from', operator: 'is', value: 'jan@example.com' },
          { field: 'subject', operator: 'matches', value: 'Faktura ?' },
        ],
        actions: [{ type: 'flag' }, { type: 'discard' }],
      }),
    ]);
    expect(script).toBe(
      [
        'require ["imap4flags"];',
        '',
        '# Faktury',
        'if allof(address :is "from" "jan@example.com", header :matches "subject" "Faktura ?") {',
        '  addflag "\\\\Flagged";',
        '  discard;',
        '}',
        '',
      ].join('\n'),
    );
  });

  it('renders sizes with and without a unit, an unreadable size as zero and tests on header names', () => {
    const script = rulesToSieve([
      rule('Różne', {
        match: 'any',
        conditions: [
          { field: 'size', operator: 'under', value: '5m' },
          { field: 'size', operator: 'over', value: 'abc' },
          { field: 'size', operator: 'over', value: '100' },
          { field: 'header', operator: 'exists', value: '', header: 'X-Spam', negate: true },
          { field: 'header', operator: 'exists', value: '' },
        ],
      }),
    ]);
    expect(lineWith(script, 'if ')).toBe(
      'if anyof(size :under 5M, size :over 0, size :over 100, not exists "X-Spam", exists "") {',
    );
  });

  it('renders a rule that has only a date window, only exceptions, or nothing at all', () => {
    const script = rulesToSieve([
      rule('Bez warunków', { conditions: [] }),
      rule('Od dnia', { conditions: [], activeFrom: '2026-11-01' }),
      rule('Pełna', {
        conditions: [{ field: 'from', operator: 'contains', value: 'x' }],
        exceptions: [{ field: 'subject', operator: 'contains', value: 'y' }],
        activeFrom: '2026-11-01',
        activeTo: '2026-12-31',
      }),
    ]);
    expect(script).toContain('if true {');
    expect(script).toContain('if currentdate :value "ge" "date" "2026-11-01" {');
    expect(script).toContain(
      'if allof(address :contains "from" "x", not anyof(header :contains "subject" "y"), currentdate :value "ge" "date" "2026-11-01", currentdate :value "le" "date" "2026-12-31") {',
    );
    expect(lineWith(script, 'require ')).toContain('"date"');
  });
});

describe('checking rules', () => {
  it('names an unreadable size and a header without a usable name', () => {
    const problems = checkRule(
      rule('R', {
        conditions: [
          { field: 'size', operator: 'over', value: 'big' },
          { field: 'header', operator: 'contains', value: 'x', header: ' ' },
        ],
      }),
    );
    expect(problems.sort()).toEqual(['invalid-header', 'invalid-size']);
  });

  it('names a header condition that has no header at all', () => {
    expect(
      checkRule(rule('R', { conditions: [{ field: 'header', operator: 'contains', value: 'x' }] })),
    ).toEqual(['invalid-header']);
  });

  it('accepts a size with a unit', () => {
    expect(checkRule(rule('R', { conditions: [{ field: 'size', operator: 'over', value: '5M' }] }))).toEqual(
      [],
    );
  });
});

describe('trying rules on a message', () => {
  const sample: RuleSample = {
    from: 'jan@example.com',
    to: 'ja@example.com',
    cc: '',
    subject: 'Faktura 12',
    body: 'Treść',
    size: 2048,
    headers: { 'X-Spam': 'yes' },
  };
  const matches = (condition: Condition, message: Partial<RuleSample> = {}) =>
    ruleMatches(rule('R', { conditions: [condition] }), { ...sample, ...message });

  it('compares sizes and never matches a size that cannot be read', () => {
    expect(matches({ field: 'size', operator: 'under', value: '1K' })).toBe(false);
    expect(matches({ field: 'size', operator: 'over', value: '1K' })).toBe(true);
    expect(matches({ field: 'size', operator: 'over', value: 'zzz' })).toBe(false);
    expect(matches({ field: 'size', operator: 'under', value: 'zzz' })).toBe(false);
  });

  it('looks headers up without regard to case and treats a missing one as empty', () => {
    expect(matches({ field: 'header', operator: 'exists', value: '', header: 'x-spam' })).toBe(true);
    expect(matches({ field: 'header', operator: 'exists', value: '', header: 'x-none' })).toBe(false);
    expect(matches({ field: 'header', operator: 'exists', value: '', header: 'x-none', negate: true })).toBe(
      true,
    );
    expect(matches({ field: 'header', operator: 'contains', value: 'a', header: 'X-None' })).toBe(false);
    expect(matches({ field: 'header', operator: 'is', value: 'YES', header: 'X-Spam' })).toBe(true);
  });

  it('finds no header for a condition that names none', () => {
    expect(matches({ field: 'header', operator: 'exists', value: '' })).toBe(false);
  });

  it('compares the domain of the sender', () => {
    expect(matches({ field: 'senderDomain', operator: 'is', value: 'Example.com' })).toBe(true);
    expect(matches({ field: 'senderDomain', operator: 'is', value: 'other.org' })).toBe(false);
  });

  it('takes an escaped wildcard literally and ignores a trailing backslash', () => {
    expect(matches({ field: 'subject', operator: 'matches', value: 'Faktura ??' })).toBe(true);
    expect(
      matches({ field: 'subject', operator: 'matches', value: 'Cena \\* zł' }, { subject: 'Cena * zł' }),
    ).toBe(true);
    expect(
      matches({ field: 'subject', operator: 'matches', value: 'Cena \\* zł' }, { subject: 'Cena 5 zł' }),
    ).toBe(false);
    expect(matches({ field: 'subject', operator: 'matches', value: 'Faktura 12\\' })).toBe(true);
  });

  it('tests the start and the end of a field', () => {
    expect(matches({ field: 'subject', operator: 'startsWith', value: 'faktura' })).toBe(true);
    expect(matches({ field: 'subject', operator: 'endsWith', value: '12' })).toBe(true);
    expect(matches({ field: 'subject', operator: 'endsWith', value: '13' })).toBe(false);
  });
});

describe('the rules of a vacation reply', () => {
  const options = {
    subject: 'Urlop',
    internalText: 'Do 5.11',
    externalText: 'Wrócę 5.11',
    ownDomain: 'example.com',
    names: ['Wewnętrzna', 'Zewnętrzna'] as const,
  };

  it('limits the rules to the first day only or to the last day only', () => {
    const [fromOnly] = splitVacationRules({ ...options, activeFrom: '2026-11-01' });
    expect(fromOnly).toMatchObject({ activeFrom: '2026-11-01' });
    expect(fromOnly).not.toHaveProperty('activeTo');
    const [toOnly] = splitVacationRules({ ...options, activeTo: '2026-11-05' });
    expect(toOnly).toMatchObject({ activeTo: '2026-11-05' });
    expect(toOnly).not.toHaveProperty('activeFrom');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
