// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/prices.test.ts
// Responsibility:   Implements prices.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";

import { cennikUmowy } from "../payments/__tests__/pricing-contract";
import { ODESLANIE_DO_CENNIKA, pytaniaZCenami, zdanieOCenach } from "./prices";
import { PYTANIA, PYTANIE_O_CENE } from "./content";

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

  it("dopisuje kwoty netto planów płatnych z cennika Home", () => {
    const tekst = odpowiedzOCene(pytaniaZCenami(CENNIK)).replace(/[\u00a0\u202f]/g, " ");
    expect(tekst).toContain("Personal Standard – 8,50 zł miesięcznie netto + 23% VAT");
    expect(tekst).toContain("Personal Premium – 89 zł miesięcznie netto + 23% VAT");
    expect(tekst).toContain("Ultra AI – 889 zł miesięcznie netto");
    expect(tekst).not.toContain("brutto");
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
