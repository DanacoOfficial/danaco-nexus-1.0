// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/commands.test.ts
// Responsibility:   Implements commands.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import { DZIEDZINY } from "../data/tools";
import { TEMATY_POLECEN, WSZYSTKIE_POLECENIA } from "./commands";
import { nazwyNarzedzi } from "./sections";
import { KARTY } from "./content";

/** Nazwy narzędzi z katalogu i z kart sekcji Funkcje — krok pokazu musi stać na jednym z nich. */
const NAZWY_NARZEDZI = new Set([
  ...DZIEDZINY.flatMap((dziedzina) => dziedzina.narzedzia.map((narzedzie) => narzedzie.nazwa)),
  ...KARTY.flatMap((karta) => nazwyNarzedzi(karta.narzedzia).split(" · ")),
]);

describe("przykłady poleceń", () => {
  it("ma sześć tematów po trzy różne polecenia", () => {
    expect(TEMATY_POLECEN).toHaveLength(6);
    const tresci = WSZYSTKIE_POLECENIA.map((p) => p.tresc);
    expect(tresci).toHaveLength(18);
    expect(new Set(tresci).size).toBe(18);
  });

  it("każdy krok stoi na narzędziu z katalogu", () => {
    for (const temat of TEMATY_POLECEN) {
      for (const polecenie of temat.polecenia) {
        expect(polecenie.kroki.length).toBeGreaterThan(0);
        for (const krok of polecenie.kroki) expect(NAZWY_NARZEDZI, `${polecenie.tresc}: ${krok.narzedzie}`).toContain(krok.narzedzie);
      }
    }
  });

  it("klient widzi kroki swoimi słowami, a nie nazwy narzędzi", () => {
    for (const temat of TEMATY_POLECEN) {
      for (const polecenie of temat.polecenia) {
        for (const { tekst } of polecenie.kroki) {
          expect(tekst.length, polecenie.tresc).toBeGreaterThan(0);
          expect(NAZWY_NARZEDZI.has(tekst), `${polecenie.tresc}: ${tekst}`).toBe(false);
          expect(tekst).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
        }
      }
    }
  });

  it("każde polecenie ma wynik z nazwą i opisem", () => {
    for (const temat of TEMATY_POLECEN) {
      for (const { wynik } of temat.polecenia) {
        expect(wynik.plik.length).toBeGreaterThan(0);
        expect(wynik.opis.length).toBeGreaterThan(0);
      }
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
