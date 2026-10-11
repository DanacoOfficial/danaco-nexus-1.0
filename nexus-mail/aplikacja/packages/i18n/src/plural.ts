export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/** Message that depends on a count; `other` is required, unused categories may be left out. */
export type PluralMessage = Readonly<Partial<Record<PluralCategory, string>> & { other: string }>;

const rules = new Map<string, Intl.PluralRules>();

function pluralRules(locale: string): Intl.PluralRules {
  const cached = rules.get(locale);
  if (cached) return cached;
  const created = new Intl.PluralRules(locale);
  rules.set(locale, created);
  return created;
}

/** Polish: one (1), few (2-4, 22-24), many (0, 5-21, 25-31) and other (fractions). */
export function pluralCategory(locale: string, count: number): PluralCategory {
  return pluralRules(locale).select(count);
}

export function requiredCategories(locale: string): readonly PluralCategory[] {
  return pluralRules(locale).resolvedOptions().pluralCategories;
}

export function selectPlural(locale: string, message: PluralMessage, count: number): string {
  return message[pluralCategory(locale, count)] ?? message.other;
}

export function isPluralMessage(value: unknown): value is PluralMessage {
  return typeof value === 'object' && value !== null && 'other' in value && typeof value.other === 'string';
}
