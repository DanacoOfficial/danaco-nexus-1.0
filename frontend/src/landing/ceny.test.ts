import { describe, expect, it } from "vitest";

import type { CennikPubliczny, PlanInfo } from "../platnosci/api";
import { ODESLANIE_DO_CENNIKA, pytaniaZCenami, zdanieOCenach } from "./ceny";
import { PYTANIA, PYTANIE_O_CENE } from "./tresc";

function plan(dane: Partial<PlanInfo>): PlanInfo {
  return {
    kod: "osobisty",
    nazwa: "Osobisty",
    opis: "",
    bezplatny: false,
    znacznik: "",
    zawartosc: [],
    cena_miesiac_gr: 8900,
    cena_rok_gr: 0,
    oplata_za_miejsce: false,
    cena_miejsca_miesiac_gr: 0,
    cena_miejsca_rok_gr: 0,
    miejsca_min: 1,
    ...dane,
  } as PlanInfo;
}

const CENNIK: CennikPubliczny = {
  waluta: "pln",
  sprzedaz_aktywna: true,
  plany: [
    plan({}),
    plan({ kod: "pro", nazwa: "Pro", cena_miesiac_gr: 24900 }),
    plan({
      kod: "zespol",
      nazwa: "Grupa",
      cena_miesiac_gr: 24900,
      oplata_za_miejsce: true,
      cena_miejsca_miesiac_gr: 4900,
      miejsca_min: 2,
    }),
  ],
};

function odpowiedzOCene(pytania: typeof PYTANIA): string {
  const pozycja = pytania.find((p) => p.pytanie === PYTANIE_O_CENE);
  if (!pozycja) throw new Error("brak pytania o cenę");
  return pozycja.odpowiedz;
}

describe("odpowiedź o cenie na stronie produktu", () => {
  it("nie obiecuje cen „przed startem sprzedaży”", () => {
    for (const { odpowiedz } of PYTANIA) expect(odpowiedz).not.toMatch(/przed startem sprzedaży/i);
  });

  it("dopisuje kwoty wszystkich planów z cennika serwera", () => {
    const tekst = odpowiedzOCene(pytaniaZCenami(CENNIK)).replace(/ /g, " ");
    expect(tekst).toContain("Osobisty — 89 zł miesięcznie");
    expect(tekst).toContain("Pro — 249 zł miesięcznie");
    expect(tekst).toContain("Grupa — 249 zł miesięcznie za plan i 49 zł za każdego użytkownika (co najmniej 2)");
    // Kwoty zastępują odesłanie do cennika zamiast stać obok niego.
    expect(tekst).not.toContain(ODESLANIE_DO_CENNIKA);
  });

  it("bez cennika albo bez sprzedaży zostaje zdanie bez kwot", () => {
    expect(pytaniaZCenami(null)).toBe(PYTANIA);
    expect(zdanieOCenach({ ...CENNIK, sprzedaz_aktywna: false })).toBe("");
    expect(odpowiedzOCene(PYTANIA)).toContain("w cenniku");
  });
});
