// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/search.test.ts
// Responsibility:   Implements search.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { absoluteDate, parseSearch, parseSize, relativeDate, tokenize } from './search.js';

const context = {
  now: new Date('2026-09-30T12:00:00Z'),
  mailboxId: (name: string) => ({ inbox: 'm-inbox', projekty: 'm-proj' })[name.toLowerCase()],
};

describe('search tokens', () => {
  it('splits operators, quoted values and negation', () => {
    expect(tokenize('from:anna subject:"umowa najmu" -is:read faktura')).toEqual([
      { negated: false, key: 'from', value: 'anna' },
      { negated: false, key: 'subject', value: 'umowa najmu' },
      { negated: true, key: 'is', value: 'read' },
      { negated: false, key: null, value: 'faktura' },
    ]);
    expect(tokenize('""  ')).toEqual([]);
  });
});

describe('search values', () => {
  it('parses sizes, relative and absolute dates', () => {
    expect(parseSize('5M')).toBe(5 * 1024 ** 2);
    expect(parseSize('1.5k')).toBe(1536);
    expect(parseSize('100')).toBe(100);
    expect(parseSize('big')).toBeNull();
    expect(relativeDate('7d', context.now)?.toISOString()).toBe('2026-09-23T12:00:00.000Z');
    expect(relativeDate('2w', context.now)?.toISOString()).toBe('2026-09-16T12:00:00.000Z');
    expect(relativeDate('1y', context.now)?.getUTCFullYear()).toBe(2025);
    expect(relativeDate('1m', context.now)?.toISOString()).toBe('2026-08-31T12:00:00.000Z');
    expect(relativeDate('soon', context.now)).toBeNull();
    expect(absoluteDate('2026/02/28')?.toISOString()).toBe('2026-02-28T00:00:00.000Z');
    expect(absoluteDate('2026-02-30')).toBeNull();
    expect(absoluteDate('yesterday')).toBeNull();
  });
});

describe('search filter', () => {
  it('returns no filter for an empty query', () => {
    expect(parseSearch('   ', context)).toBeNull();
  });

  it('maps every operator to JMAP conditions', () => {
    expect(
      parseSearch(
        'from:anna to:jan cc:ola bcc:x subject:umowa body:kwota has:attachment is:unread is:flagged in:Projekty after:2026-01-01 before:2026-02-01 newer_than:7d older_than:1d larger:1M smaller:10M faktura',
        context,
      ),
    ).toEqual({
      operator: 'AND',
      conditions: [
        { from: 'anna' },
        { to: 'jan' },
        { cc: 'ola' },
        { bcc: 'x' },
        { subject: 'umowa' },
        { body: 'kwota' },
        { hasAttachment: true },
        { notKeyword: '$seen' },
        { hasKeyword: '$flagged' },
        { inMailbox: 'm-proj' },
        { after: '2026-01-01T00:00:00.000Z' },
        { before: '2026-02-01T00:00:00.000Z' },
        { after: '2026-09-23T12:00:00.000Z' },
        { before: '2026-09-29T12:00:00.000Z' },
        { minSize: 1024 ** 2 },
        { maxSize: 10 * 1024 ** 2 },
        { text: 'faktura' },
      ],
    });
  });

  it('supports the remaining flags, negation and OR', () => {
    expect(parseSearch('is:read', context)).toEqual({ hasKeyword: '$seen' });
    expect(parseSearch('is:starred', context)).toEqual({ hasKeyword: '$flagged' });
    expect(parseSearch('is:draft', context)).toEqual({ hasKeyword: '$draft' });
    expect(parseSearch('is:answered', context)).toEqual({ hasKeyword: '$answered' });
    expect(parseSearch('-from:spam@example.com', context)).toEqual({
      operator: 'NOT',
      conditions: [{ from: 'spam@example.com' }],
    });
    expect(parseSearch('from:anna OR from:jan', context)).toEqual({
      operator: 'OR',
      conditions: [{ from: 'anna' }, { from: 'jan' }],
    });
    expect(parseSearch('OR', context)).toBeNull();
  });

  it('searches unknown or invalid operators as text instead of dropping them', () => {
    expect(parseSearch('has:link', context)).toEqual({ text: 'has:link' });
    expect(parseSearch('is:important', context)).toEqual({ text: 'is:important' });
    expect(parseSearch('in:nieistniejący', context)).toEqual({ text: 'in:nieistniejący' });
    expect(parseSearch('before:jutro', context)).toEqual({ text: 'before:jutro' });
    expect(parseSearch('newer_than:soon', context)).toEqual({ text: 'newer_than:soon' });
    expect(parseSearch('larger:huge', context)).toEqual({ text: 'larger:huge' });
    expect(parseSearch('label:work', context)).toEqual({ text: 'label:work' });
  });

  it('turns label: into the keyword of the category and knows pinned and snoozed', () => {
    const labelled = {
      ...context,
      labelKeyword: (name: string) => (name === 'Pilne' ? '$label-pilne' : undefined),
    };
    expect(parseSearch('label:Pilne', labelled)).toEqual({ hasKeyword: '$label-pilne' });
    expect(parseSearch('label:inne', labelled)).toEqual({ text: 'label:inne' });
    expect(parseSearch('is:pinned', context)).toEqual({ hasKeyword: '$pinned' });
    expect(parseSearch('is:snoozed', context)).toEqual({ hasKeyword: '$snoozed' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
