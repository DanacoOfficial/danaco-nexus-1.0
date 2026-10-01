import { describe, expect, it } from "vitest";

import { GRUPY_FUNKCJI, grupySekcji, kartyBezGrupy, kartyGrupy } from "./grupyFunkcji";
import { DZIEN, GWARANCJE, KARTY, KROKI, NAGRANIA, ROZNICE, ZASADY } from "./tresc";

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
});
