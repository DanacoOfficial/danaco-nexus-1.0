// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/links-in-text.test.ts
// Responsibility:   Implements links-in-text.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Odsyłacze w tekście akapitu (WCAG 1.4.1): na stronie produktu i w publicznym portalu barwa
// odsyłacza za słabo odróżnia go od tekstu obok, więc podkreślenie jest stałe (klasa
// `odsylacz-w-tekscie`), a nie dopiero po najechaniu. Najechanie istnieje tylko przy myszy —
// na telefonie i przy czytniku ekranu odsyłacz z samym `hover:underline` wyglądał jak tekst.

import { describe, expect, it } from "vitest";

const stronaProduktu = import.meta.glob("../landing/*.tsx", { query: "?raw", import: "default", eager: true });
const portal = import.meta.glob("../portal/pages/*.tsx", { query: "?raw", import: "default", eager: true });
const logowanie = import.meta.glob("../components/login.tsx", { query: "?raw", import: "default", eager: true });

/** Wiersze z samym podkreśleniem po najechaniu, bez stałego (`underline` jako osobna klasa). */
function tylkoPoNajechaniu(zrodlo: string): string[] {
  return zrodlo
    .split("\n")
    .filter((wiersz) => wiersz.includes("hover:underline") && !/(^|["\s])underline(["\s]|$)/.test(wiersz));
}

async function arkusz(): Promise<string> {
  // Arkusz z dysku: vitest podaje pliki CSS jako puste moduły, także z `?raw`.
  const modul = "node:fs";
  const fs = (await import(/* @vite-ignore */ modul)) as {
    readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
  };
  return fs.readFileSync("src/styles.css", "utf-8");
}

describe("odsyłacze w tekście mają stałe podkreślenie", () => {
  it("klasa odsylacz-w-tekscie podkreśla na stałe i pogrubia kreskę po najechaniu", async () => {
    const css = await arkusz();
    expect(css).toMatch(/\.odsylacz-w-tekscie \{\s*@apply text-accent underline decoration-1 underline-offset-4;/);
    expect(css).toMatch(/\.odsylacz-w-tekscie:hover \{\s*@apply decoration-2;/);
  });

  it("strona produktu nie ma odsyłaczy podkreślanych dopiero po najechaniu", () => {
    const pliki = Object.entries(stronaProduktu);
    expect(pliki.length).toBeGreaterThan(3);
    for (const [plik, zrodlo] of pliki) {
      expect(tylkoPoNajechaniu(zrodlo as string), plik).toEqual([]);
    }
  });

  it("w portalu i na ekranie logowania samo najechanie zostaje tylko w tytułach kart", () => {
    for (const [plik, zrodlo] of Object.entries({ ...portal, ...logowanie })) {
      const wiersze = (zrodlo as string).split("\n");
      wiersze.forEach((wiersz, indeks) => {
        if (!tylkoPoNajechaniu(wiersz).length) return;
        // Tytuł karty: odsyłacz jest całym nagłówkiem, nie fragmentem akapitu.
        expect(wiersze[indeks - 1] ?? "", `${plik}:${indeks + 1}`).toMatch(/<h[1-6]\b/);
      });
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
