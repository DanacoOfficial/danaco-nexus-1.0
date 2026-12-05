// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/text.test.ts
// Responsibility:   Implements text.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  countText,
  formatDuration,
  formatSize,
  formatText,
  localeFromAcceptLanguage,
  parseAcceptLanguage,
  signInFailureText,
} from './index.js';

describe('Accept-Language', () => {
  it('orders the tags by quality and keeps header order among equals', () => {
    expect(parseAcceptLanguage('de;q=0.4, en-GB;q=0.8, pl')).toEqual(['pl', 'en-GB', 'de']);
    expect(parseAcceptLanguage('en, pl')).toEqual(['en', 'pl']);
  });

  it('skips wildcards, malformed entries and refused languages', () => {
    expect(parseAcceptLanguage('*, <b>, pl;q=0')).toEqual([]);
    expect(parseAcceptLanguage(null)).toEqual([]);
    expect(parseAcceptLanguage('')).toEqual([]);
  });

  it('chooses the first supported language and falls back to Polish', () => {
    expect(localeFromAcceptLanguage('de, en-US;q=0.7')).toBe('en');
    expect(localeFromAcceptLanguage('en;q=0.5, pl')).toBe('pl');
    expect(localeFromAcceptLanguage('de, fr')).toBe('pl');
    expect(localeFromAcceptLanguage(null)).toBe('pl');
  });
});

describe('signInFailureText', () => {
  const texts = { signInExpired: 'wygasło', signInDenied: 'odrzucone', signInFailed: 'nie udało się' };

  it('explains the refusals a person can act on', () => {
    expect(signInFailureText(texts, 'login_expired')).toBe('wygasło');
    expect(signInFailureText(texts, 'access_denied')).toBe('odrzucone');
  });

  it('uses the general sentence for technical codes and for text carried by a link', () => {
    for (const reason of ['missing_code', 'state_mismatch', 'token_error', '', null, undefined, '__proto__', 'Zadzwoń pod 600 000 000']) {
      expect(signInFailureText(texts, reason)).toBe('nie udało się');
    }
  });
});

describe('formatText', () => {
  it('fills placeholders and formats numbers for the language', () => {
    expect(formatText('pl', 'Pokazano {n} z {total}', { n: 3, total: 1234 })).toBe(
      `Pokazano 3 z ${(1234).toLocaleString('pl')}`,
    );
    expect(formatText('en', 'Hello {name}', { name: 'Anna' })).toBe('Hello Anna');
  });

  it('refuses a missing parameter instead of leaving a placeholder', () => {
    expect(() => formatText('pl', 'Cześć {name}')).toThrow(/name/);
  });
});

describe('formatSize and formatDuration', () => {
  it('formats sizes with binary steps for the language', () => {
    expect(formatSize('en', 48 * 1024)).toBe('48 KB');
    expect(formatSize('pl', 1.5 * 1024 ** 3)).toBe(`${(1.5).toLocaleString('pl')} GB`);
  });

  it('picks the largest sensible unit', () => {
    const unit = (value: number, name: string) =>
      new Intl.NumberFormat('pl', { style: 'unit', unit: name, unitDisplay: 'short' }).format(value);
    expect(formatDuration('pl', 30)).toBe(unit(30, 'second'));
    expect(formatDuration('pl', 300)).toBe(unit(5, 'minute'));
    expect(formatDuration('pl', 7200)).toBe(unit(2, 'hour'));
  });
});

describe('countText', () => {
  const days = { one: '{count} dzień', few: '{count} dni', many: '{count} dni', other: '{count} dnia' };

  it.each([
    [1, '1 dzień'],
    [2, '2 dni'],
    [5, '5 dni'],
    [22, '22 dni'],
    [0, '0 dni'],
  ])('uses the Polish form for %i', (count, expected) => {
    expect(countText('pl', days, count)).toBe(expected);
  });

  it('uses the English forms and extra parameters', () => {
    const english = { one: '{count} day left of {total}', other: '{count} days left of {total}' };
    expect(countText('en', english, 1, { total: 30 })).toBe('1 day left of 30');
    expect(countText('en', english, 2, { total: 30 })).toBe('2 days left of 30');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
