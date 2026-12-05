// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/local-filter.test.ts
// Responsibility:   Implements local-filter.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { matchesFilter } from './local-filter.js';

const entry = {
  mailboxIds: { inbox: true },
  keywords: { $seen: true },
  from: [{ name: 'Anna Nowak', email: 'anna@firma.pl' }],
  to: [{ name: null, email: 'jan@x.pl' }],
  cc: null,
  bcc: null,
  subject: 'Umowa najmu',
  preview: 'Przesyłam podpisany egzemplarz',
  receivedAt: '2026-10-05T10:00:00Z',
  size: 2000,
  hasAttachment: true,
} as unknown as Email;

describe('matchesFilter', () => {
  it('matches everything without a filter', () => {
    expect(matchesFilter(entry, null)).toBe(true);
  });

  it('checks folders and keywords', () => {
    expect(matchesFilter(entry, { inMailbox: 'inbox' })).toBe(true);
    expect(matchesFilter(entry, { inMailbox: 'trash' })).toBe(false);
    expect(matchesFilter(entry, { inMailboxOtherThan: ['inbox'] })).toBe(false);
    expect(matchesFilter(entry, { hasKeyword: '$seen' })).toBe(true);
    expect(matchesFilter(entry, { notKeyword: '$seen' })).toBe(false);
    expect(matchesFilter(entry, { hasKeyword: '$flagged' })).toBe(false);
    expect(matchesFilter({ ...entry, keywords: {} }, { notKeyword: '$seen' })).toBe(true);
  });

  it('checks attachments, dates and sizes', () => {
    expect(matchesFilter(entry, { hasAttachment: true })).toBe(true);
    expect(matchesFilter(entry, { hasAttachment: false })).toBe(false);
    expect(matchesFilter(entry, { before: '2026-10-06T00:00:00Z', after: '2026-10-01T00:00:00Z' })).toBe(
      true,
    );
    expect(matchesFilter(entry, { before: '2026-10-01T00:00:00Z' })).toBe(false);
    expect(matchesFilter(entry, { after: '2026-10-06T00:00:00Z' })).toBe(false);
    expect(matchesFilter(entry, { minSize: 1000, maxSize: 3000 })).toBe(true);
    expect(matchesFilter(entry, { minSize: 3000 })).toBe(false);
    expect(matchesFilter(entry, { maxSize: 1000 })).toBe(false);
  });

  it('searches people and subjects without regard to case', () => {
    expect(matchesFilter(entry, { from: 'nowak' })).toBe(true);
    expect(matchesFilter(entry, { from: 'jan' })).toBe(false);
    expect(matchesFilter(entry, { to: 'JAN@X.PL' })).toBe(true);
    expect(matchesFilter(entry, { cc: 'x' })).toBe(false);
    expect(matchesFilter(entry, { bcc: 'x' })).toBe(false);
    expect(matchesFilter(entry, { subject: 'najmu' })).toBe(true);
    expect(matchesFilter(entry, { subject: 'faktura' })).toBe(false);
  });

  it('finds free text in the stored fields only', () => {
    expect(matchesFilter(entry, { text: 'podpisany' })).toBe(true);
    expect(matchesFilter(entry, { text: 'firma.pl' })).toBe(true);
    expect(matchesFilter(entry, { text: 'nieobecne' })).toBe(false);
    expect(matchesFilter(entry, { body: 'egzemplarz' })).toBe(true);
    expect(matchesFilter({ ...entry, subject: null }, { text: 'umowa' })).toBe(false);
  });

  it('combines conditions with AND, OR and NOT', () => {
    expect(
      matchesFilter(entry, { operator: 'AND', conditions: [{ inMailbox: 'inbox' }, { from: 'anna' }] }),
    ).toBe(true);
    expect(
      matchesFilter(entry, { operator: 'AND', conditions: [{ inMailbox: 'inbox' }, { from: 'ola' }] }),
    ).toBe(false);
    expect(
      matchesFilter(entry, { operator: 'OR', conditions: [{ from: 'ola' }, { subject: 'umowa' }] }),
    ).toBe(true);
    expect(matchesFilter(entry, { operator: 'NOT', conditions: [{ from: 'ola' }] })).toBe(true);
    expect(matchesFilter(entry, { operator: 'NOT', conditions: [{ from: 'anna' }] })).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
