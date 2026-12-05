// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/names-tools.test.ts
// Responsibility:   Implements names-tools.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";

import { DZIEDZINY } from "../data/tools";
import { KARTY } from "./content";
import { nazwyNarzedzi } from "./sections";

const NAZWY_Z_KATALOGU = new Set(DZIEDZINY.flatMap((dziedzina) => dziedzina.narzedzia.map((narzedzie) => narzedzie.nazwa)));

describe("narzędzia w kartach strony produktu", () => {
  it("każda karta stoi na narzędziach znanych z rejestru (polska nazwa zamiast identyfikatora)", () => {
    for (const karta of KARTY) {
      expect(nazwyNarzedzi(karta.narzedzia), karta.naglowek).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
    }
  });

  it("zostawia opis spoza rejestru, zaczynając go wielką literą", () => {
    expect(nazwyNarzedzi("Tryb rozmowy głosowej · czytanie odpowiedzi na głos")).toBe(
      "Tryb rozmowy głosowej · Czytanie odpowiedzi na głos",
    );
  });

  it("plakietka karty to korzyść słowami klienta, a nie nazwa narzędzia", () => {
    const nazwyKart = new Set(KARTY.flatMap((karta) => nazwyNarzedzi(karta.narzedzia).split(" · ")));
    for (const karta of KARTY) {
      expect(karta.plakietka.length, karta.naglowek).toBeGreaterThan(0);
      expect(karta.plakietka, karta.naglowek).not.toMatch(/\b[a-z]+_[a-z_]+\b| · /);
      expect(NAZWY_Z_KATALOGU.has(karta.plakietka), karta.naglowek).toBe(false);
      expect(nazwyKart.has(karta.plakietka), karta.naglowek).toBe(false);
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
