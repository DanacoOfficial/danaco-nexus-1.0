// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/categories.ts
// Responsibility:   Implements categories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Category } from '@nexus-mail/jmap-client';

export const CATEGORY_COLORS = {
  red: '#d13438',
  orange: '#ca5010',
  yellow: '#c19c00',
  green: '#107c10',
  teal: '#038387',
  blue: '#0078d4',
  purple: '#8764b8',
  gray: '#69797e',
} as const;

export type CategoryColor = keyof typeof CATEGORY_COLORS;

export const CATEGORY_COLOR_NAMES = Object.keys(CATEGORY_COLORS) as CategoryColor[];

const PREFIX = '$label-';
const POLISH: Record<string, string> = { ł: 'l', Ł: 'l' };

/** The JMAP keyword that marks a message with the category. */
export function categoryKeyword(id: string): string {
  return `${PREFIX}${id}`;
}

export function categoryIdFromKeyword(keyword: string): string | null {
  return keyword.startsWith(PREFIX) ? keyword.slice(PREFIX.length) : null;
}

/** Categories of a message, in the order the user defined them. */
export function categoriesOf(
  keywords: Readonly<Record<string, true>>,
  categories: readonly Category[],
): Category[] {
  return categories.filter((category) => keywords[categoryKeyword(category.id)]);
}

/** Id for a new category: the name as lower-case ASCII letters and digits (all a keyword allows), unique. */
export function newCategoryId(name: string, existing: readonly Category[]): string {
  const folded = Array.from(name.normalize('NFD'))
    .map((character) => POLISH[character] ?? character)
    .join('')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 20);
  const base = folded === '' ? 'label' : folded;
  const taken = new Set(existing.map((category) => category.id));
  if (!taken.has(base)) return base;
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${base}${String(suffix)}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/** Keyword for a `label:` search term (category name in any case, or id); undefined if none matches. */
export function labelKeyword(name: string, categories: readonly Category[]): string | undefined {
  const wanted = name.trim().toLowerCase();
  const found = categories.find(
    (category) => category.id === wanted || category.name.trim().toLowerCase() === wanted,
  );
  return found ? categoryKeyword(found.id) : undefined;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
