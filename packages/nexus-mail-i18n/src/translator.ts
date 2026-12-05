// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/translator.ts
// Responsibility:   Implements translator.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type DatePreset,
  formatBytes,
  formatDate,
  formatList,
  formatNumber,
  formatPercent,
  formatRelativeTime,
} from './format.js';
import { en } from './locales/en.js';
import { type Message, type MessageKey, pl } from './locales/pl.js';
import { isPluralMessage, selectPlural } from './plural.js';

export const SUPPORTED_LOCALES = ['pl', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'pl';

export type MessageParams = Readonly<Record<string, string | number | Date>>;
export type Catalog<K extends string> = Readonly<Record<K, Message>>;

export const defaultCatalogs: Readonly<Record<Locale, Catalog<MessageKey>>> = { pl, en };

/** Thrown for a key that no catalog defines, a plural message called without a count, or a missing parameter. */
export class MessageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MessageError';
  }
}

/**
 * Chooses the supported language for a list of requested tags such as `["pl-PL", "en-GB"]` (browser order);
 * the region is ignored and the first tag with a supported language wins.
 */
export function resolveLocale(requested: readonly string[], fallback: Locale = DEFAULT_LOCALE): Locale {
  for (const tag of requested) {
    const language = tag.toLowerCase().split(/[-_]/)[0];
    const match = SUPPORTED_LOCALES.find((locale) => locale === language);
    if (match) return match;
  }
  return fallback;
}

export interface TranslatorOptions<K extends string> {
  locale: Locale;
  /** Language used for keys missing in `locale`; defaults to Polish. */
  fallbackLocale?: Locale;
  catalogs: Readonly<Record<Locale, Catalog<K>>>;
  /** IANA time zone for dates; defaults to the one of the device. */
  timeZone?: string;
}

export interface Translator<K extends string = MessageKey> {
  readonly locale: Locale;
  t: (key: K, params?: MessageParams) => string;
  has: (key: string) => key is K;
  formatDate: (value: Date | string | number, preset?: DatePreset) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatPercent: (fraction: number, fractionDigits?: number) => string;
  formatRelativeTime: (value: Date | string | number, now?: Date) => string;
  formatList: (items: readonly string[]) => string;
  formatBytes: (bytes: number) => string;
}

/** Fills `{name}` placeholders; `{{` and `}}` are literal braces. Numbers and dates are formatted for the language. */
export function interpolate(
  template: string,
  params: MessageParams,
  translator: Pick<Translator, 'formatNumber' | 'formatDate'>,
): string {
  return template.replace(/\{\{|\}\}|\{([A-Za-z0-9_]+)\}/g, (match, name: string | undefined) => {
    if (match === '{{') return '{';
    if (match === '}}') return '}';
    const value = name === undefined ? undefined : params[name];
    if (value === undefined) throw new MessageError(`Missing parameter "${String(name)}" for "${template}"`);
    if (typeof value === 'number') return translator.formatNumber(value);
    if (value instanceof Date) return translator.formatDate(value, 'dateTime');
    return value;
  });
}

export function createTranslator<K extends string = MessageKey>(options: TranslatorOptions<K>): Translator<K>;
export function createTranslator(options: TranslatorOptions<string>): Translator<string> {
  const { locale, catalogs, timeZone } = options;
  const fallbackLocale = options.fallbackLocale ?? DEFAULT_LOCALE;
  const context = { locale, timeZone };
  const formatters = {
    formatDate: (value: Date | string | number, preset?: DatePreset) => formatDate(context, value, preset),
    formatNumber: (value: number, numberOptions?: Intl.NumberFormatOptions) =>
      formatNumber(context, value, numberOptions),
    formatPercent: (fraction: number, digits?: number) => formatPercent(context, fraction, digits),
    formatRelativeTime: (value: Date | string | number, now?: Date) =>
      formatRelativeTime(context, value, now),
    formatList: (items: readonly string[]) => formatList(context, items),
    formatBytes: (bytes: number) => formatBytes(context, bytes),
  };

  const lookup = (key: string): { message: Message; language: Locale } | undefined => {
    const own = catalogs[locale][key];
    if (own !== undefined) return { message: own, language: locale };
    const fallback = catalogs[fallbackLocale][key];
    return fallback === undefined ? undefined : { message: fallback, language: fallbackLocale };
  };

  const translator: Translator<string> = {
    locale,
    has: (key): key is string => lookup(key) !== undefined,
    t(key, params = {}) {
      const found = lookup(key);
      if (!found) throw new MessageError(`Unknown message key "${key}"`);
      let template: string;
      if (isPluralMessage(found.message)) {
        const count = params['count'];
        if (typeof count !== 'number')
          throw new MessageError(`Message "${key}" needs a numeric "count" parameter`);
        template = selectPlural(found.language, found.message, count);
      } else {
        template = found.message;
      }
      return interpolate(template, params, formatters);
    },
    ...formatters,
  };
  return translator;
}

/** Translator for the bundled Polish and English catalogs. */
export function createDefaultTranslator(locale: Locale, timeZone?: string): Translator {
  return createTranslator({
    locale,
    catalogs: defaultCatalogs,
    ...(timeZone === undefined ? {} : { timeZone }),
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
