import { describe, expect, it } from "vitest";
import { DZIEDZINY } from "../dane/narzedzia";
import { TEMATY_POLECEN, WSZYSTKIE_POLECENIA } from "./polecenia";
import { nazwyNarzedzi } from "./sekcje";
import { KARTY } from "./tresc";

/** Nazwy narzędzi z katalogu i te, które pokazują karty sekcji Funkcje — kroki mówią tym samym językiem. */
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

  it("każdy krok to nazwa narzędzia z katalogu", () => {
    for (const temat of TEMATY_POLECEN) {
      for (const polecenie of temat.polecenia) {
        expect(polecenie.kroki.length).toBeGreaterThan(0);
        for (const krok of polecenie.kroki) expect(NAZWY_NARZEDZI, `${polecenie.tresc}: ${krok}`).toContain(krok);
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
