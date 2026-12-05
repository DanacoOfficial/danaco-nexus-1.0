// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/converter.test.tsx
// Responsibility:   Implements converter.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przelicznik planów i oferta z cennika Nexus Home: każdy plan z asystentem i przedłużenie dostępu ma
// odpowiednik liczbowy z krotności pracy agenta, a kwoty (netto) zmieniają się wraz z cennikiem.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  krotnoscZakresu,
  najnizszaCenaMiesieczna,
  obietnicaPrzelicznika,
  opisUdzialu,
  planJednostki,
  stosunekCen,
  udzialPrzedluzenia,
  wierszePrzelicznika,
  zdanieOCenachPlanow,
  zdanieOPlanieWiekszym,
} from "../landing/converter";
import type { CennikPubliczny } from "../payments/api";
import { cennikUmowy, PREMIUM, PROFESSIONAL, STANDARD, ULTRA } from "../payments/__tests__/pricing-contract";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetModules();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/[\u00a0\u202f]/g, " ");

/** Cennik z innymi kwotami netto planów z asystentem — sprawdza, że tekst idzie za cennikiem. */
function innyCennik(): CennikPubliczny {
  const dane = cennikUmowy();
  return {
    ...dane,
    plany: dane.plany.map((plan) =>
      plan.kod === "premium"
        ? { ...plan, cena_miesiac_gr: 9900 }
        : plan.kod === "professional"
          ? { ...plan, cena_miesiac_gr: 29700 }
          : plan,
    ),
  };
}

describe("przelicznik zakresu pracy z cennika Home", () => {
  const dane = cennikUmowy();

  it("jednostką jest plan z asystentem o krotności 1; Professional daje 5, Ultra AI 20 razy więcej", () => {
    expect(planJednostki(dane)?.kod).toBe("premium");
    expect(krotnoscZakresu(PROFESSIONAL, PREMIUM)).toBe(5);
    expect(krotnoscZakresu(ULTRA, PREMIUM)).toBe(20);
    expect(krotnoscZakresu(PREMIUM, PREMIUM)).toBeNull();
    expect(krotnoscZakresu(STANDARD, PREMIUM)).toBeNull();
  });

  it("cena netto Professional jest 2,8 raza wyższa niż Personal Premium", () => {
    expect(stosunekCen(PROFESSIONAL, PREMIUM)).toBeCloseTo(2.8, 1);
    expect(zdanieOPlanieWiekszym(dane, "professional")).toBe(
      "Plan Professional daje 5 razy więcej pracy asystenta niż Personal Premium za cenę wyższą 2,8 raza.",
    );
  });

  it("przedłużenie za 20 zł to 15%, a za 200 zł 150% miesięcznego zakresu planu jednostki", () => {
    expect(udzialPrzedluzenia(2000, PREMIUM)).toBeCloseTo(0.15, 5);
    expect(udzialPrzedluzenia(20000, PREMIUM)).toBeCloseTo(1.5, 5);
    expect(opisUdzialu(0.15)).toBe("15%");
    expect(opisUdzialu(1.5)).toBe("150%");
  });

  it("każdy plan z asystentem i przedłużenie dostępu ma wiersz, w kolejności cennika", () => {
    const wiersze = wierszePrzelicznika(dane);
    expect(wiersze.map((wiersz) => wiersz.klucz)).toEqual(["premium", "professional", "ultra", "przedluzenie"]);
    const tekst = zwykle(JSON.stringify(wiersze));
    expect(tekst).toContain("89 zł miesięcznie netto");
    expect(tekst).toContain("249 zł miesięcznie netto");
    expect(tekst).toContain("5 razy więcej pracy w każdym miesiącu");
    expect(tekst).toContain("20 razy więcej pracy w każdym miesiącu");
    expect(tekst).toContain("20–200 zł jednorazowo");
    expect(tekst).toContain("Od +15% do +150% zakresu pracy");
  });

  it("obietnica nad przelicznikiem idzie od planu jednostki do planu o największej krotności", () => {
    const zdanie = zwykle(obietnicaPrzelicznika(dane));
    expect(zdanie).toContain("Zacznij od planu Personal Premium, a w planie Ultra AI zrobisz 20 razy więcej");
    expect(zdanie).not.toMatch(/kredyt|miara/i);
    expect(obietnicaPrzelicznika(null)).toBe("");
  });

  it("bez cennika albo bez planu z asystentem nie ma przelicznika ani zdań", () => {
    expect(wierszePrzelicznika(null)).toEqual([]);
    expect(wierszePrzelicznika({ ...dane, plany: [STANDARD] })).toEqual([]);
    expect(zdanieOPlanieWiekszym(null, "professional")).toBe("");
    expect(zdanieOCenachPlanow({ ...dane, sprzedaz_aktywna: false })).toBe("");
    expect(najnizszaCenaMiesieczna({ ...dane, sprzedaz_aktywna: false })).toBeNull();
  });

  it("nie wypuszcza słowa „kredyt” do klienta", () => {
    const wszystko = zwykle(
      JSON.stringify([wierszePrzelicznika(dane), zdanieOPlanieWiekszym(dane, "professional"), zdanieOCenachPlanow(dane)]),
    );
    expect(wszystko).not.toMatch(/kredyt/i);
  });

  it("zdanie o cenach podaje kwoty netto planów płatnych w kolejności cennika", () => {
    expect(zwykle(zdanieOCenachPlanow(dane))).toBe(
      "Personal Standard kosztuje 8,50 zł, Personal Premium 89 zł, Professional 249 zł, a Ultra AI 889 zł miesięcznie (ceny netto).",
    );
    expect(najnizszaCenaMiesieczna(dane)).toBe(850);
  });

  it("zmiana cennika zmienia liczby w zdaniach", () => {
    const inny = innyCennik();
    expect(zwykle(zdanieOCenachPlanow(inny))).toContain("Personal Premium 99 zł");
    expect(zwykle(zdanieOPlanieWiekszym(inny, "professional"))).toContain("wyższą 3 razy");
  });
});

function podstawCennik(dane: CennikPubliczny | null) {
  vi.stubGlobal("fetch", async () =>
    dane
      ? new Response(JSON.stringify(dane), { status: 200, headers: { "Content-Type": "application/json" } })
      : new Response("{}", { status: 503 }),
  );
}

describe("sekcja cennika na stronie produktu", () => {
  it("pokazuje plany Home w kolejności, ceny netto, przelicznik i nagłówek", async () => {
    podstawCennik(cennikUmowy());
    const { SekcjaCennik } = await import("../landing/sections");
    const { container } = render(<SekcjaCennik />);
    await waitFor(() => expect(screen.getByRole("link", { name: /Wybierz plan Professional/ })).toBeTruthy());
    const nazwy = [...container.querySelectorAll("article h3")].map((naglowek) => naglowek.textContent);
    // Plany płatne stoją w jednym rzędzie kart, plan bezpłatny ma wiersz pod nimi.
    expect(nazwy).toEqual(["Personal Standard", "Personal Premium", "Professional", "Ultra AI"]);
    const tekst = zwykle(container.textContent);
    expect(tekst).toContain("Nexus Free – bez opłat.");
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Płacisz za pracę, którą Nexus wykona za Ciebie");
    expect(tekst).toContain("89 zł/ mies.netto + 23% VAT");
    expect(tekst).not.toContain("109,47 zł");
    expect(tekst).toContain("Plan Professional daje 5 razy więcej pracy asystenta niż Personal Premium");
    expect(tekst).toContain("Więcej pracy za każdą złotówkę");
    expect(tekst).not.toMatch(/próbn|Osobist|Grupa/);
    for (const przycisk of screen.getAllByRole("link", { name: /Wybierz plan|Załóż konto/ })) {
      expect(przycisk.getAttribute("href")).toBe("https://danaco-nexus.pl/account/plans");
    }
  });

  it("po zmianie cennika zmieniają się kwoty i krotności", async () => {
    podstawCennik(innyCennik());
    const { SekcjaCennik } = await import("../landing/sections");
    const { container } = render(<SekcjaCennik />);
    await waitFor(() => expect(zwykle(container.textContent)).toContain("99 zł"));
    const tekst = zwykle(container.textContent);
    expect(tekst).toContain("wyższą 3 razy");
    expect(tekst).not.toMatch(/(?<!\d)89 zł\//);
  });

  it("bez odpowiedzi serwera nie wymyśla planów ani liczb", async () => {
    podstawCennik(null);
    const { SekcjaCennik } = await import("../landing/sections");
    const { container } = render(<SekcjaCennik />);
    await waitFor(() => expect(screen.getByRole("link", { name: "Zobacz plany w Nexus Home" })).toBeTruthy());
    const tekst = zwykle(container.textContent);
    expect(container.querySelectorAll("article")).toHaveLength(0);
    expect(tekst).not.toContain("Więcej pracy za każdą złotówkę");
    expect(tekst).not.toMatch(/\d+,\d{2} zł/);
  });
});

describe("oferta w portalu", () => {
  async function wyrenderujOferte() {
    const { Oferta } = await import("../portal/pages/offer");
    const { DostawcaNawigacji } = await import("../portal/ui");
    return render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Oferta />
      </DostawcaNawigacji>,
    );
  }

  it("H1 nie obiecuje, że Nexus przejmuje pracę w całości", async () => {
    podstawCennik(null);
    await wyrenderujOferte();
    const h1 = screen.getByRole("heading", { level: 1 }).textContent ?? "";
    expect(h1).not.toMatch(/przejmuje|w całości/);
    expect(h1).toContain("Osiem prac");
  });

  it("sekcja o cenie ma kwoty netto z cennika Home i bez dawnych planów", async () => {
    podstawCennik(cennikUmowy());
    await wyrenderujOferte();
    await waitFor(() => expect(zwykle(document.body.textContent)).toContain("Od 8,50 zł miesięcznie"));
    const tekst = zwykle(document.body.textContent);
    expect(tekst).toContain("Personal Standard kosztuje 8,50 zł");
    expect(tekst).toContain("Plan Professional daje 5 razy więcej pracy asystenta");
    expect(tekst).not.toMatch(/Osobist|próbn|za każdą osobę/);
  });

  it("bez cennika oferta nie podaje kwot na sztywno", async () => {
    podstawCennik(null);
    await wyrenderujOferte();
    await waitFor(() => expect(document.body.textContent).toContain("Aktualne kwoty wszystkich planów są w cenniku."));
    expect(zwykle(document.body.textContent)).not.toMatch(/\d+,\d{2} zł/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
