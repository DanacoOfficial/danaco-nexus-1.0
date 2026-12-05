// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/text.ts
// Responsibility:   Implements text.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { isPluralMessage, type PluralMessage, selectPlural } from './plural.js';
import {
  createDefaultTranslator,
  DEFAULT_LOCALE,
  interpolate,
  type Locale,
  MessageError,
  type MessageParams,
  resolveLocale,
  type Translator,
} from './translator.js';

/**
 * Language tags of an `Accept-Language` header in the order of preference (highest `q` first, header
 * order among equals); a malformed or wildcard entry is skipped.
 */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(',')
    .map((entry, index) => {
      const [tag = '', ...parameters] = entry.trim().split(';');
      const quality = parameters
        .map((parameter) => /^\s*q\s*=\s*([0-9.]+)\s*$/i.exec(parameter)?.[1])
        .find((value) => value !== undefined);
      return { tag: tag.trim(), q: quality === undefined ? 1 : Number(quality), index };
    })
    .filter((entry) => /^[A-Za-z]{2,8}([-_][A-Za-z0-9]{1,8})*$/.test(entry.tag) && entry.q > 0)
    .sort((left, right) => right.q - left.q || left.index - right.index)
    .map((entry) => entry.tag);
}

/** Supported language for a request: the first preferred tag we have a catalog for, otherwise Polish. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  return resolveLocale(parseAcceptLanguage(header), DEFAULT_LOCALE);
}

const translators = new Map<Locale, Translator>();

function translatorFor(locale: Locale): Translator {
  const cached = translators.get(locale);
  if (cached) return cached;
  const created = createDefaultTranslator(locale);
  translators.set(locale, created);
  return created;
}

/**
 * Fills the `{name}` placeholders of an application's own text; numbers are formatted for the language
 * (`1 234`). For applications that keep their own typed catalogs next to the shared package.
 */
export function formatText(locale: Locale, template: string, params: MessageParams = {}): string {
  return interpolate(template, params, translatorFor(locale));
}

/** The three sentences of the sign-in error page, written by the application in its language. */
export interface SignInFailureTexts {
  signInExpired: string;
  signInDenied: string;
  signInFailed: string;
}

/**
 * The sentence for the sign-in error page. The `reason` of the address is only a code of the sign-in
 * flow (`OidcError.code`) that picks one of the application's own sentences; an unknown code, or any text a
 * link might carry, gets the general sentence and is never shown.
 */
export function signInFailureText(texts: SignInFailureTexts, reason: string | null | undefined): string {
  if (reason === 'login_expired') return texts.signInExpired;
  if (reason === 'access_denied') return texts.signInDenied;
  return texts.signInFailed;
}

/** File or mailbox size with binary steps and one decimal below ten units: 1,2 MB, 48 KB. */
export function formatSize(locale: Locale, bytes: number): string {
  return translatorFor(locale).formatBytes(bytes);
}

/** A span of time in the largest sensible unit, abbreviated for the language (`5 min`); under a minute in seconds. */
export function formatDuration(locale: Locale, seconds: number): string {
  const [value, unit] =
    seconds >= 3600
      ? [Math.round(seconds / 3600), 'hour']
      : seconds >= 60
        ? [Math.round(seconds / 60), 'minute']
        : [Math.round(seconds), 'second'];
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(value);
}

/**
 * Text that depends on a count: the form is chosen by the plural rules of the language and `{count}` is
 * available besides the other parameters.
 */
export function countText(
  locale: Locale,
  message: PluralMessage,
  count: number,
  params: MessageParams = {},
): string {
  if (!isPluralMessage(message)) throw new MessageError('A count text needs the forms of a plural message');
  return interpolate(selectPlural(locale, message, count), { ...params, count }, translatorFor(locale));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
