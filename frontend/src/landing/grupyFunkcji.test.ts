import { describe, expect, it } from "vitest";

import { GRUPY_FUNKCJI, kartyBezGrupy, kartyGrupy } from "./grupyFunkcji";
import { KARTY } from "./tresc";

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

  it("nie powtarza nagłówka karty w nagłówku grupy", () => {
    const karty = new Set(KARTY.map((karta) => karta.naglowek));
    for (const grupa of GRUPY_FUNKCJI) expect(karty.has(grupa.tytul), grupa.id).toBe(false);
  });
});
