// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/plural.ts
// Responsibility:   Implements plural.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/** Message that depends on a count; `other` is required, unused categories may be left out. */
export type PluralMessage = Readonly<Partial<Record<PluralCategory, string>> & { other: string }>;

interface Rules {
  select: (count: number) => PluralCategory;
  categories: readonly PluralCategory[];
}

const rules = new Map<string, Rules>();

/** CLDR rules of the two languages of the apps, for engines without Intl.PluralRules (Hermes on Android). */
function fallbackRules(locale: string): Rules {
  const language = locale.toLowerCase();
  if (language.startsWith('pl'))
    return {
      categories: ['one', 'few', 'many', 'other'],
      select: (count) => {
        if (!Number.isInteger(count)) return 'other';
        const ten = Math.abs(count) % 10;
        const hundred = Math.abs(count) % 100;
        if (count === 1) return 'one';
        return ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? 'few' : 'many';
      },
    };
  if (language.startsWith('en')) return { categories: ['one', 'other'], select: (count) => (count === 1 ? 'one' : 'other') };
  return { categories: ['other'], select: () => 'other' };
}

function pluralRules(locale: string): Rules {
  const cached = rules.get(locale);
  if (cached) return cached;
  const Native = (Intl as Partial<typeof Intl>).PluralRules;
  const native = Native ? new Native(locale) : null;
  const created: Rules = native
    ? { select: (count) => native.select(count), categories: native.resolvedOptions().pluralCategories }
    : fallbackRules(locale);
  rules.set(locale, created);
  return created;
}

/** Polish: one (1), few (2-4, 22-24), many (0, 5-21, 25-31) and other (fractions). */
export function pluralCategory(locale: string, count: number): PluralCategory {
  return pluralRules(locale).select(count);
}

export function requiredCategories(locale: string): readonly PluralCategory[] {
  return pluralRules(locale).categories;
}

export function selectPlural(locale: string, message: PluralMessage, count: number): string {
  return message[pluralCategory(locale, count)] ?? message.other;
}

export function isPluralMessage(value: unknown): value is PluralMessage {
  return typeof value === 'object' && value !== null && 'other' in value && typeof value.other === 'string';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
