// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/i18n.ts
// Responsibility:   Implements i18n.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { englishStrings, type StringKey } from './strings.generated.js';

export type { StringKey };
export type Strings = Record<StringKey, string>;

let current: Strings = { ...englishStrings };

interface LoadTimeData {
  valueExists(key: string): boolean;
  getString(key: string): string;
}

/**
 * Loads the strings of the user's language from the page's data source (GRIT → loadTimeData,
 * ADR-0026). Outside the browser the English strings stay in place.
 */
export async function loadBrowserStrings(
  importModule: (url: string) => Promise<unknown> = (url) => import(/* @vite-ignore */ url),
): Promise<void> {
  const { loadTimeData } = (await importModule('chrome://resources/js/load_time_data.js')) as {
    loadTimeData: LoadTimeData;
  };
  // Served at the root of the page's data source (UseStringsJs); a relative path would resolve
  // against this module's own directory (shared/) and miss it.
  await importModule('/strings.m.js');
  const loaded = { ...englishStrings } as Strings;
  for (const key of Object.keys(englishStrings) as StringKey[]) {
    if (loadTimeData.valueExists(key)) loaded[key] = loadTimeData.getString(key);
  }
  current = loaded;
  // The browser's UI language; navigator.language follows accepted content languages instead.
  if (loadTimeData.valueExists('language')) uiLanguage = loadTimeData.getString('language');
  document.documentElement.lang = uiLanguage;
}

let uiLanguage = navigator.language;

/** Language of the browser UI (BCP 47), for dates and numbers on Nexus pages. */
export function language(): string {
  return uiLanguage;
}

export function setLanguage(value: string): void {
  uiLanguage = value;
  document.documentElement.lang = value;
}

export function setStrings(strings: Partial<Strings>): void {
  current = { ...englishStrings, ...strings };
}

/** Localised string with $1…$9 replaced by the given values. */
export function t(key: StringKey, ...values: (string | number)[]): string {
  return current[key].replace(/\$([1-9])/g, (match, index: string) => {
    const value = values[Number(index) - 1];
    return value === undefined ? match : String(value);
  });
}

export function formatBytes(value: number, locale = navigator.language): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(size)} ${units[unit]}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
