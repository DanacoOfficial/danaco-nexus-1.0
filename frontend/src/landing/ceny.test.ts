import { describe, expect, it } from "vitest";

import { cennikUmowy } from "../platnosci/__tests__/cennik-umowy";
import { ODESLANIE_DO_CENNIKA, pytaniaZCenami, zdanieOCenach } from "./ceny";
import { PYTANIA, PYTANIE_O_CENE } from "./tresc";

const CENNIK = cennikUmowy();

function odpowiedzOCene(pytania: typeof PYTANIA): string {
  const pozycja = pytania.find((p) => p.pytanie === PYTANIE_O_CENE);
  if (!pozycja) throw new Error("brak pytania o cenę");
  return pozycja.odpowiedz;
}

describe("odpowiedź o cenie na stronie produktu", () => {
  it("nie obiecuje cen „przed startem sprzedaży”", () => {
    for (const { odpowiedz } of PYTANIA) expect(odpowiedz).not.toMatch(/przed startem sprzedaży/i);
  });

  it("dopisuje kwoty brutto planów płatnych z cennika Home, z kwotą netto obok", () => {
    const tekst = odpowiedzOCene(pytaniaZCenami(CENNIK)).replace(/[\u00a0\u202f]/g, " ");
    expect(tekst).toContain("Personal Standard – 10,46 zł miesięcznie brutto (8,50 zł netto + 23% VAT)");
    expect(tekst).toContain("Personal Premium – 109,47 zł miesięcznie brutto (89 zł netto + 23% VAT)");
    expect(tekst).toContain("Ultra AI – 1093,47 zł miesięcznie brutto");
    expect(tekst).not.toContain("Nexus Free –");
    // Kwoty zastępują odesłanie do cennika zamiast stać obok niego.
    expect(tekst).not.toContain(ODESLANIE_DO_CENNIKA);
    expect(tekst.indexOf("Personal Standard")).toBeLessThan(tekst.indexOf("Ultra AI"));
  });

  it("bez cennika albo bez sprzedaży zostaje zdanie bez kwot", () => {
    expect(pytaniaZCenami(null)).toBe(PYTANIA);
    expect(zdanieOCenach({ ...CENNIK, sprzedaz_aktywna: false })).toBe("");
    expect(odpowiedzOCene(PYTANIA)).toContain("w cenniku");
  });
});
