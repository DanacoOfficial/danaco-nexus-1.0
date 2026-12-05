// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/password-h1.test.ts
// Responsibility:   Implements password-h1.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Hasło H1 strony produktu ma jedno brzmienie w treści, znacznikach społecznościowych i opisach grafiki.
import { describe, expect, it } from "vitest";
import stronySeo from "../data/pages-seo.json";
import indeks from "../../index.html?raw";
import zrodloSeo from "../seo.ts?raw";
import zrodloSeoPortalu from "../portal/seo.ts?raw";
import zrodloLandingu from "../landing/landing.tsx?raw";
import zrodloNieZnaleziono from "../portal/not-found.tsx?raw";
import zrodloGlownej from "../portal/pages/home.tsx?raw";
import zrodloStronSeo from "../data/pages-seo.json?raw";

// Rozbite na części, by sam test nie był wystąpieniem starego hasła w grepie kontrolnym.
const STARE_HASLO = new RegExp(["odbierz", "gotowe"].join(" "), "i");
const HASLO = "Ty mówisz, Nexus robi resztę";

describe("hasło H1", () => {
  it("tytuły og i twitter w index.html oraz pages-seo.json niosą to samo hasło bez kropki", () => {
    const tytul = `Danaco Nexus – ${HASLO}`;
    expect(indeks).toContain(`<meta property="og:title" content="${tytul}" />`);
    expect(indeks).toContain(`<meta name="twitter:title" content="${tytul}" />`);
    expect(stronySeo["/"].spoleczny_tytul).toBe(tytul);
  });

  it("opisy grafiki og.png mówią o napisie z grafiki, nie o starym haśle", () => {
    const opis = "Znak Danaco Nexus i napis „Your Personal AI Workspace”";
    expect(indeks).toContain(`og:image:alt" content="${opis}"`);
    expect(indeks).toContain(`twitter:image:alt" content="${opis}"`);
    expect(zrodloSeo).toContain(opis);
    expect(zrodloSeoPortalu).toContain(opis);
  });

  it("stare hasło nie występuje w źródłach witryny", () => {
    for (const zrodlo of [zrodloLandingu, zrodloNieZnaleziono, zrodloStronSeo]) {
      expect(zrodlo).not.toMatch(STARE_HASLO);
    }
    expect(indeks).not.toMatch(STARE_HASLO);
  });

  it("H1 strony głównej portalu i opisy /start nie parafrazują starego hasła", () => {
    const parafraza = new RegExp(["powiedz, co ma powstać", "piszesz, co ma powstać", "odbierz\\S* gotowy plik"].join("|"), "i");
    expect(zrodloGlownej).not.toMatch(parafraza);
    expect(zrodloStronSeo).not.toMatch(parafraza);
    expect(stronySeo["/start"].opis).toContain(HASLO);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
