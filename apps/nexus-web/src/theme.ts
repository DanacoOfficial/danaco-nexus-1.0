// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/theme.ts
// Responsibility:   Implements theme.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Motyw interfejsu: ciemny (domyślny), jasny albo zgodny z systemem.

import { zapiszPreferencje } from "./preferences";

export type ThemeChoice = "dark" | "light" | "system";

const STORAGE_KEY = "nexus-theme";
// Barwy powierzchni aplikacji z tokenów: --app w motywie ciemnym i jasnym.
const THEME_COLORS = { dark: "#0D0F17", light: "#F9FAFE" } as const;

export function storedTheme(): ThemeChoice {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === "dark" || value === "light" || value === "system") return value;
  } catch {
    // Brak dostępu do pamięci przeglądarki – motyw domyślny.
  }
  return "dark";
}

export function resolveTheme(choice: ThemeChoice): "dark" | "light" {
  if (choice !== "system") return choice;
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyTheme(choice: ThemeChoice): void {
  const theme = resolveTheme(choice);
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
}

export function saveTheme(choice: ThemeChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Wybór obowiązuje do zamknięcia karty.
  }
  applyTheme(choice);
}

/**
 * Jedyna droga zmiany motywu: kopia lokalna (pierwsza klatka po przeładowaniu), zastosowanie
 * w oknie i zapis na koncie. Wołają ją menu konta, paleta poleceń i Ustawienia – dzięki temu
 * motyw wybrany w dowolnym z nich przetrwa przeładowanie i kolejne logowanie.
 */
export function ustawMotyw(choice: ThemeChoice): Promise<void> {
  saveTheme(choice);
  return zapiszPreferencje({ motyw: choice }).then(
    () => undefined,
    () => undefined, // konto chwilowo niedostępne – wybór działa lokalnie
  );
}

export function nextTheme(choice: ThemeChoice): ThemeChoice {
  return choice === "dark" ? "light" : choice === "light" ? "system" : "dark";
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
