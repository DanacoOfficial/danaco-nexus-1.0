// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/i18n.test.ts
// Responsibility:   Implements i18n.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  componentLabels,
  createDefaultTranslator,
  createTranslator,
  defaultCatalogs,
  en,
  formatBytes,
  formatDate,
  formatList,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  interpolate,
  isPluralMessage,
  type Locale,
  MessageError,
  pl,
  pluralCategory,
  requiredCategories,
  resolveLocale,
  selectPlural,
} from './index.js';

const NOW = new Date('2026-10-11T12:00:00Z');
const polish = { locale: 'pl', timeZone: 'Europe/Warsaw' };
const english = { locale: 'en', timeZone: 'UTC' };

describe('plural categories', () => {
  it('follow the Polish rules', () => {
    const categories = [0, 1, 2, 4, 5, 12, 21, 22, 24, 25, 101, 102, 112, 1.5].map((count) =>
      pluralCategory('pl', count),
    );
    expect(categories).toEqual([
      'many',
      'one',
      'few',
      'few',
      'many',
      'many',
      'many',
      'few',
      'few',
      'many',
      'many',
      'few',
      'many',
      'other',
    ]);
  });

  it('follow the English rules', () => {
    expect([0, 1, 2].map((count) => pluralCategory('en', count))).toEqual(['other', 'one', 'other']);
  });

  it('lists the categories a language needs', () => {
    expect(requiredCategories('pl')).toEqual(expect.arrayContaining(['one', 'few', 'many', 'other']));
    expect([...requiredCategories('en')].sort()).toEqual(['one', 'other']);
  });

  it('selects a form and falls back to other', () => {
    const message = { one: 'jedna', other: 'inne' };
    expect(selectPlural('pl', message, 1)).toBe('jedna');
    expect(selectPlural('pl', message, 3)).toBe('inne');
    expect(isPluralMessage(message)).toBe(true);
    expect(isPluralMessage('tekst')).toBe(false);
    expect(isPluralMessage(null)).toBe(false);
    expect(isPluralMessage({ one: 'x' })).toBe(false);
  });
});

describe('formatting', () => {
  it('formats dates in the language and time zone', () => {
    expect(formatDate(polish, NOW, 'date')).toBe('11 paź 2026');
    expect(formatDate(english, NOW, 'dateLong')).toBe('October 11, 2026');
    expect(formatDate(polish, '2026-10-11T22:30:00Z', 'time')).toBe('00:30');
    expect(formatDate(polish, NOW.getTime(), 'weekday')).toBe('niedziela');
    expect(formatDate(polish, NOW, 'monthYear')).toBe('październik 2026');
    expect(formatDate(polish, NOW, 'dateTime')).toContain('14:00');
    expect(formatDate({ locale: 'pl' }, NOW)).toMatch(/2026/);
  });

  it('rejects invalid dates', () => {
    expect(() => formatDate(polish, 'to nie data')).toThrow(RangeError);
  });

  it('formats numbers and percents', () => {
    expect(formatNumber(polish, 12345.5).replace(/\s/g, ' ')).toBe('12 345,5');
    expect(formatNumber(english, 1234.5)).toBe('1,234.5');
    expect(formatPercent(english, 0.256)).toBe('26%');
    expect(formatPercent(english, 0.256, 1)).toBe('25.6%');
  });

  it('formats relative time with the largest fitting unit', () => {
    expect(formatRelativeTime(english, new Date(NOW.getTime() - 3 * 60_000), NOW)).toBe('3 minutes ago');
    expect(formatRelativeTime(english, new Date(NOW.getTime() + 2 * 86_400_000), NOW)).toBe('in 2 days');
    expect(formatRelativeTime(english, new Date(NOW.getTime() - 5_000), NOW)).toBe('5 seconds ago');
    expect(formatRelativeTime(polish, new Date(NOW.getTime() - 2 * 3_600_000), NOW)).toBe('2 godziny temu');
    expect(formatRelativeTime(english, NOW, NOW)).toBe('now');
    expect(formatRelativeTime(english, new Date(NOW.getTime() - 400 * 86_400_000), NOW)).toBe('last year');
    expect(formatRelativeTime(english, new Date(NOW.getTime() + 62 * 86_400_000), NOW)).toBe('in 2 months');
  });

  it('formats lists and byte sizes', () => {
    expect(formatList(english, ['a', 'b', 'c'])).toBe('a, b, and c');
    expect(formatList(polish, ['Anna', 'Jan'])).toBe('Anna i Jan');
    expect(formatBytes(english, 512)).toBe('512 B');
    expect(formatBytes(english, 1_258_291)).toBe('1.2 MB');
    expect(formatBytes(polish, 49_152)).toBe('48 KB');
    expect(formatBytes(english, 12 * 1024 ** 3)).toBe('12 GB');
    expect(formatBytes(english, 5 * 1024 ** 5)).toBe('5,120 TB');
  });

  it('falls back to the date and a plain list where the engine lacks the formatters (Hermes)', () => {
    const intl = Intl as Partial<typeof Intl>;
    const { RelativeTimeFormat, ListFormat } = intl;
    Reflect.deleteProperty(intl, 'RelativeTimeFormat');
    Reflect.deleteProperty(intl, 'ListFormat');
    try {
      const then = new Date(NOW.getTime() - 3 * 60_000);
      expect(formatRelativeTime(english, then, NOW)).toBe(formatDate(english, then, 'dateTime'));
      expect(formatList(polish, ['Anna', 'Jan'])).toBe('Anna, Jan');
    } finally {
      Object.assign(intl, { RelativeTimeFormat, ListFormat });
    }
  });

  it('chooses plural categories by the CLDR rules where the engine lacks Intl.PluralRules (Hermes)', () => {
    const counts = [0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 102, 112, 1.5];
    const native = counts.map((count) => [pluralCategory('pl', count), pluralCategory('en', count)]);
    const intl = Intl as Partial<typeof Intl>;
    const { PluralRules } = intl;
    Reflect.deleteProperty(intl, 'PluralRules');
    try {
      const fallback = counts.map((count) => [pluralCategory('pl-x-e', count), pluralCategory('en-x-e', count)]);
      expect(fallback).toEqual(native);
      expect(requiredCategories('pl-x-e')).toEqual(['one', 'few', 'many', 'other']);
      expect(requiredCategories('en-x-e')).toEqual(['one', 'other']);
      expect(pluralCategory('de-x-e', 1)).toBe('other');
    } finally {
      Object.assign(intl, { PluralRules });
    }
  });
});

describe('resolveLocale', () => {
  it('picks the first supported language and ignores the region', () => {
    expect(resolveLocale(['de-DE', 'en-GB', 'pl'])).toBe('en');
    expect(resolveLocale(['pl-PL'])).toBe('pl');
    expect(resolveLocale(['PL_pl'])).toBe('pl');
  });

  it('falls back when nothing matches', () => {
    expect(resolveLocale(['de', 'fr'])).toBe('pl');
    expect(resolveLocale([], 'en')).toBe('en');
  });
});

describe('translator', () => {
  const polishTranslator = createDefaultTranslator('pl', 'Europe/Warsaw');
  const englishTranslator = createDefaultTranslator('en', 'UTC');

  it('translates plain messages', () => {
    expect(polishTranslator.t('actions.send')).toBe('Wyślij');
    expect(englishTranslator.t('actions.send')).toBe('Send');
    expect(polishTranslator.locale).toBe('pl');
  });

  it('picks the Polish plural form for the count', () => {
    const forms = [1, 2, 5, 22, 25, 112, 1.5].map((count) =>
      polishTranslator.t('mail.unreadCount', { count }),
    );
    expect(forms).toEqual([
      '1 nieprzeczytana wiadomość',
      '2 nieprzeczytane wiadomości',
      '5 nieprzeczytanych wiadomości',
      '22 nieprzeczytane wiadomości',
      '25 nieprzeczytanych wiadomości',
      '112 nieprzeczytanych wiadomości',
      '1,5 nieprzeczytanej wiadomości',
    ]);
  });

  it('picks the English plural form and formats large counts', () => {
    expect(englishTranslator.t('mail.messageCount', { count: 1 })).toBe('1 message');
    expect(englishTranslator.t('mail.messageCount', { count: 1200 })).toBe('1,200 messages');
  });

  it('formats dates passed as parameters', () => {
    expect(polishTranslator.t('states.draftSaved', { time: polishTranslator.formatDate(NOW, 'time') })).toBe(
      'Zapisano szkic o 14:00',
    );
    expect(interpolate('Od {since}', { since: NOW }, polishTranslator)).toContain('2026');
  });

  it('keeps literal braces', () => {
    expect(interpolate('Zestaw {{a}} i {b}', { b: 'x' }, polishTranslator)).toBe('Zestaw {a} i x');
  });

  it('reports unknown keys, missing counts and missing parameters', () => {
    expect(() => polishTranslator.t('nie.ma' as never)).toThrow(MessageError);
    expect(() => polishTranslator.t('mail.unreadCount')).toThrow('needs a numeric "count" parameter');
    expect(() => polishTranslator.t('states.draftSaved')).toThrow('Missing parameter "time"');
  });

  it('knows which keys exist', () => {
    expect(polishTranslator.has('actions.send')).toBe(true);
    expect(polishTranslator.has('nie.ma')).toBe(false);
  });

  it('falls back to another language for keys missing from the catalog', () => {
    const translator = createTranslator<'tylko.pl' | 'oba'>({
      locale: 'en',
      catalogs: {
        pl: { 'tylko.pl': 'tylko po polsku', oba: 'oba' },
        en: { oba: 'both' } as unknown as Record<'tylko.pl' | 'oba', string>,
      },
    });
    expect(translator.t('oba')).toBe('both');
    expect(translator.t('tylko.pl')).toBe('tylko po polsku');
  });

  it('uses the plural rules of the language the message came from when falling back', () => {
    const translator = createTranslator<'sztuki'>({
      locale: 'en',
      fallbackLocale: 'pl',
      catalogs: {
        pl: {
          sztuki: {
            one: '{count} sztuka',
            few: '{count} sztuki',
            many: '{count} sztuk',
            other: '{count} sztuki',
          },
        },
        en: {} as Record<'sztuki', string>,
      },
    });
    expect(translator.t('sztuki', { count: 3 })).toBe('3 sztuki');
  });

  it('exposes the formatters of its language', () => {
    expect(polishTranslator.formatNumber(12345.5).replace(/\s/g, ' ')).toBe('12 345,5');
    expect(englishTranslator.formatPercent(0.5)).toBe('50%');
    expect(englishTranslator.formatList(['a', 'b'])).toBe('a and b');
    expect(englishTranslator.formatBytes(2048)).toBe('2.0 KB');
    expect(englishTranslator.formatRelativeTime(new Date(NOW.getTime() - 60_000), NOW)).toBe('1 minute ago');
    expect(englishTranslator.formatDate(NOW, 'time').replace(/\s/g, ' ')).toBe('12:00 PM');
  });

  it('works without a time zone', () => {
    expect(createDefaultTranslator('pl').formatDate(NOW)).toMatch(/2026/);
  });
});

describe('bundled catalogs', () => {
  it('translate exactly the same keys in both languages', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pl).sort());
  });

  it.each(['pl', 'en'] as Locale[])(
    'define every plural form %s needs and keep parameters aligned',
    (locale) => {
      const catalog = defaultCatalogs[locale];
      for (const [key, message] of Object.entries(catalog)) {
        if (!isPluralMessage(message)) continue;
        for (const category of requiredCategories(locale)) {
          expect(message[category] ?? message.other, `${locale}:${key}:${category}`).toContain('{count}');
        }
      }
    },
  );

  it('use the same placeholders in both languages', () => {
    const placeholders = (message: unknown): string[] =>
      JSON.stringify(message)
        .match(/\{[A-Za-z0-9_]+\}/g)
        ?.filter((value, index, all) => all.indexOf(value) === index)
        .sort() ?? [];
    for (const key of Object.keys(pl) as (keyof typeof pl)[]) {
      expect(placeholders(en[key]), key).toEqual(placeholders(pl[key]));
    }
  });
});

describe('component labels', () => {
  it('are built from the translator of the language', () => {
    const labels = componentLabels(createDefaultTranslator('pl'));
    expect(labels.messageList.noSubject).toBe('(bez tematu)');
    expect(labels.calendar.more(2)).toBe('+2 więcej');
    expect(labels.calendar.events(3)).toBe('3 wydarzenia');
    expect(labels.contacts.remove('Anna')).toBe('Usuń odbiorcę Anna');
    expect(labels.contacts.resultCount(5)).toBe('5 podpowiedzi');
    expect(labels.contacts.invalid('x')).toBe('„x” nie jest poprawnym adresem e-mail.');
    expect(labels.assistant.assistant).toBe('Nexus');
    expect(labels.notifications.dismissLabel).toBe('Zamknij powiadomienie');
    expect(labels.reader.attachments).toBe('Załączniki');
    expect(labels.tasks.highPriority).toBe('Pilne');
  });

  it('follow the language', () => {
    expect(componentLabels(createDefaultTranslator('en')).assistant.send).toBe('Send');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
