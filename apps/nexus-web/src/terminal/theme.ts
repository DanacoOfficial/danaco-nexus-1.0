// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/theme.ts
// Responsibility:   Implements theme.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Motyw terminala z żetonów CSS aplikacji: kolory czytane ze zmiennych na :root i odświeżane
// przy zmianie motywu (klasa `dark` na elemencie html – theme.ts).

import type { ITheme } from "@xterm/xterm";

export const KROJ_TERMINALA = '"Cascadia Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

// Wartości zapasowe (motyw ciemny) – gdy zmienne nie są jeszcze dostępne, na przykład w testach.
const ZAPASOWE: Record<string, string> = {
  "--code": "#191B25",
  "--fg": "#F9FAFE",
  "--accent": "#9B85FF",
  "--accent-soft": "#7B5CFF40",
  "--app": "#0D0F17",
  "--danger": "#F97066",
  "--success": "#4ADE80",
  "--warning": "#FBBF24",
  "--info": "#60A5FA",
  "--muted": "#C4C8D8",
  "--subtle": "#8A90A6",
};

function zmienna(styl: CSSStyleDeclaration | null, nazwa: string): string {
  return styl?.getPropertyValue(nazwa).trim() || ZAPASOWE[nazwa] || "";
}

export function motywZTokenow(): ITheme {
  const styl = typeof document !== "undefined" && typeof getComputedStyle === "function" ? getComputedStyle(document.documentElement) : null;
  const v = (nazwa: string) => zmienna(styl, nazwa);
  return {
    background: v("--code"),
    foreground: v("--fg"),
    cursor: v("--accent"),
    cursorAccent: v("--code"),
    selectionBackground: v("--accent-soft"),
    black: v("--app"),
    red: v("--danger"),
    green: v("--success"),
    yellow: v("--warning"),
    blue: v("--info"),
    magenta: v("--accent"),
    cyan: v("--info"),
    white: v("--muted"),
    brightBlack: v("--subtle"),
    brightRed: v("--danger"),
    brightGreen: v("--success"),
    brightYellow: v("--warning"),
    brightBlue: v("--info"),
    brightMagenta: v("--accent"),
    brightCyan: v("--info"),
    brightWhite: v("--fg"),
  };
}

/** Wywołuje `naZmiane` przy każdej zmianie motywu aplikacji; zwraca funkcję odpinającą. */
export function obserwujMotyw(naZmiane: () => void): () => void {
  if (typeof MutationObserver === "undefined" || typeof document === "undefined") return () => undefined;
  const obserwator = new MutationObserver(naZmiane);
  obserwator.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
  return () => obserwator.disconnect();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
