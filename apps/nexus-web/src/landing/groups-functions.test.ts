// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/groups-functions.test.ts
// Responsibility:   Implements groups-functions.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";

import { DZIEDZINY } from "../data/tools";
import { GRUPY_FUNKCJI, grupySekcji, kartyBezGrupy, kartyGrupy } from "./groups-functions";
import { NAJWIECEJ_KROKOW } from "./section-features";
import { DZIEN, GWARANCJE, KARTY, KROKI, NAGRANIA, ROZNICE, ZASADY } from "./content";

describe("grupy kart w sekcji Funkcje", () => {
  it("pokazuje każdą kartę dokładnie raz", () => {
    const naglowki = GRUPY_FUNKCJI.flatMap((grupa) => grupa.karty);
    expect(new Set(naglowki).size).toBe(naglowki.length);
    expect(kartyBezGrupy()).toEqual([]);
    expect(GRUPY_FUNKCJI.flatMap(kartyGrupy)).toHaveLength(KARTY.length);
  });

  it("wskazuje wyłącznie istniejące karty", () => {
    for (const grupa of GRUPY_FUNKCJI) {
      expect(kartyGrupy(grupa).map((karta) => karta.naglowek), grupa.id).toEqual(grupa.karty);
    }
  });

  it("trzyma grupy w rozmiarze dwóch–czterech banerów", () => {
    for (const grupa of GRUPY_FUNKCJI) {
      expect(grupa.karty.length, grupa.id).toBeGreaterThanOrEqual(2);
      expect(grupa.karty.length, grupa.id).toBeLessThanOrEqual(4);
    }
  });

  it("dzieli grupy na trzy sekcje, a w pracy i życiu stoją tylko karty tego rodzaju", () => {
    expect(grupySekcji("praca").length).toBeGreaterThan(0);
    expect(grupySekcji("zycie").length).toBeGreaterThan(0);
    expect(grupySekcji("tworczosc").length).toBeGreaterThan(0);
    expect(GRUPY_FUNKCJI.map((grupa) => grupa.sekcja)).toEqual([
      ...grupySekcji("praca").map(() => "praca"),
      ...grupySekcji("zycie").map(() => "zycie"),
      ...grupySekcji("tworczosc").map(() => "tworczosc"),
    ]);
    for (const rodzaj of ["praca", "zycie"] as const) {
      for (const { grupa } of grupySekcji(rodzaj)) {
        for (const karta of kartyGrupy(grupa)) expect(karta.rodzaj, `${grupa.id}: ${karta.naglowek}`).toBe(rodzaj);
      }
    }
  });

  it("nie powtarza żadnego innego nagłówka strony w nagłówku grupy", () => {
    const naglowki = new Set([
      ...KARTY.map((pozycja) => pozycja.naglowek),
      ...KROKI.map((pozycja) => pozycja.tytul),
      ...DZIEN.map((pozycja) => pozycja.tytul),
      ...NAGRANIA.map((pozycja) => pozycja.tytul),
      ...ROZNICE.map((pozycja) => pozycja.tytul),
      ...ZASADY.map((pozycja) => pozycja.tytul),
      ...GWARANCJE.map((pozycja) => pozycja.tytul),
    ]);
    const tytuly = GRUPY_FUNKCJI.map((grupa) => grupa.tytul);
    expect(new Set(tytuly).size).toBe(tytuly.length);
    for (const grupa of GRUPY_FUNKCJI) expect(naglowki.has(grupa.tytul), grupa.id).toBe(false);
  });

  it("pokaz pracy grupy ma jeden do czterech kroków słowami klienta, bez nazw narzędzi", () => {
    const nazwy = new Set(DZIEDZINY.flatMap((dziedzina) => dziedzina.narzedzia.map((narzedzie) => narzedzie.nazwa)));
    for (const grupa of GRUPY_FUNKCJI) {
      expect(grupa.kroki.length, grupa.id).toBeGreaterThan(0);
      expect(grupa.kroki.length, grupa.id).toBeLessThanOrEqual(NAJWIECEJ_KROKOW);
      for (const krok of [...grupa.kroki, grupa.wynik]) {
        expect(nazwy.has(krok), `${grupa.id}: ${krok}`).toBe(false);
        expect(krok, grupa.id).not.toMatch(/\b[a-z]+_[a-z_]+\b| · /);
      }
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
