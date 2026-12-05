// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pricing.test.tsx
// Responsibility:   Implements pricing.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Teksty sprzedażowe zgodne z cennikiem serwera: kwoty w pytaniu o cenę (także w danych FAQPage),
// limit pliku po ludzku i brak zdań, które przeczą sobie nawzajem albo stanowi produktu.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CennikPubliczny } from "../payments/api";
import { cennikUmowy, PREMIUM, PROFESSIONAL } from "../payments/__tests__/pricing-contract";
import { Cennik, limitPliku, pytaniaZCenami } from "./pages/pricing";
import { PYTANIA, PYTANIE_O_CENE_PORTALU } from "./content";
import { DostawcaNawigacji } from "./ui";
import zrodloTresciProduktu from "../landing/content.ts?raw";
import zrodloSekcji from "../landing/sections.tsx?raw";
import zrodloTresciPortalu from "./content.ts?raw";
import zrodloCennika from "./pages/pricing.tsx?raw";
import zrodloOferty from "./pages/offer.tsx?raw";
import zrodloPlatnosci from "../payments/api.ts?raw";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const CENNIK = cennikUmowy();

const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/[\u00a0\u202f]/g, " ");

async function wyrenderuj(dane: CennikPubliczny) {
  vi.stubGlobal("fetch", async () =>
    new Response(JSON.stringify(dane), { status: 200, headers: { "Content-Type": "application/json" } }),
  );
  render(
    <DostawcaNawigacji nawiguj={() => {}}>
      <Cennik />
    </DostawcaNawigacji>,
  );
  await waitFor(() => expect(screen.getAllByRole("link", { name: /Wybierz plan|Załóż konto|Powiadom mnie/ }).length).toBe(5));
}

describe("pytanie o cenę w cenniku portalu", () => {
  it("dostaje kwoty netto z cennika Home", () => {
    const pytanie = pytaniaZCenami(CENNIK).find((pozycja) => pozycja.pytanie === PYTANIE_O_CENE_PORTALU);
    const odpowiedz = zwykle(pytanie?.odpowiedz);
    expect(odpowiedz).toContain("Personal Premium – 89 zł miesięcznie netto + 23% VAT");
    expect(odpowiedz).toContain("Professional – 249 zł miesięcznie netto");
    expect(odpowiedz).not.toContain("brutto");
    expect(odpowiedz).not.toContain("Aktualne ceny wszystkich planów są w cenniku");
  });

  it("bez odpowiedzi serwera odsyła do cennika zamiast podawać kwoty", () => {
    expect(pytaniaZCenami(null)).toBe(PYTANIA);
    expect(pytaniaZCenami({ ...CENNIK, sprzedaz_aktywna: false })).toBe(PYTANIA);
  });

  it("pokazuje kwoty na stronie i w danych FAQPage, a limit pliku w GB", async () => {
    await wyrenderuj(CENNIK);
    const odpowiedz = zwykle(screen.getByText(PYTANIE_O_CENE_PORTALU).closest("details")?.querySelector("p")?.textContent);
    expect(odpowiedz).toContain("89 zł");
    expect(odpowiedz).toContain("249 zł");
    // Dane strukturalne dopisuje efekt po rysowaniu — pod obciążeniem kontroli przychodzą chwilę po kwotach.
    await waitFor(() => {
      const dane = [...document.head.querySelectorAll('script[type="application/ld+json"]')]
        .map((skrypt) => zwykle(skrypt.textContent))
        .join("\n");
      expect(dane).toContain("Personal Premium – 89 zł miesięcznie netto");
    });
    expect(zwykle(document.body.textContent)).not.toContain("2048 MB");
    expect(zwykle(document.body.textContent)).toContain("Plik do 2 GB, w granicach miejsca na pliki w planie");
  });

  it("podaje limit pliku po ludzku", () => {
    expect(limitPliku(PREMIUM)).toBe("Plik do 2 GB, w granicach miejsca na pliki w planie.");
  });

  it("pomija limit pliku, gdy cennik go nie podaje, zamiast pisać „NaN GB”", () => {
    const limity = { zadania_rownolegle: 4, automatyzacje: 0, konta: 1 };
    expect(limitPliku({ ...PREMIUM, limity })).toBe("");
    expect(limitPliku({ ...PREMIUM, limity: { ...limity, plik_mb: 1024 } })).toBe(
      "Plik do 1 GB, w granicach miejsca na pliki w planie.",
    );
  });
});

describe("wezwania i znaczniki w cenniku portalu", () => {
  it("każdy plan prowadzi do wyboru planu w Nexus Home", async () => {
    await wyrenderuj(CENNIK);
    expect(screen.getByRole("link", { name: "Załóż konto" })).toBeTruthy();
    for (const nazwa of ["Personal Standard", "Personal Premium", "Professional", "Ultra AI"]) {
      const przycisk = screen.getByRole("link", { name: `Wybierz plan ${nazwa}` });
      expect(przycisk.getAttribute("href")).toBe("https://danaco-nexus.pl/account/plans");
    }
    expect(screen.queryByText("Kup w aplikacji")).toBeNull();
    expect(zwykle(document.body.textContent)).not.toMatch(/próbn|Osobist|Grupa|\/wyprobuj/);
  });

  it("nie oznacza „Dostępny” każdego planu, a plan bez sprzedaży dostaje „Wkrótce”", async () => {
    await wyrenderuj(CENNIK);
    expect(screen.queryByText("Dostępny")).toBeNull();
    cleanup();
    const bezProfessional = {
      ...CENNIK,
      plany: CENNIK.plany.map((p) => (p.kod === PROFESSIONAL.kod ? { ...p, do_kupienia: { miesiac: false, rok: false } } : p)),
    };
    await wyrenderuj(bezProfessional);
    expect(screen.getAllByText("Wkrótce").length).toBe(1);
    expect(screen.getByRole("link", { name: "Powiadom mnie" })).toBeTruthy();
  });

  it("pokazuje przelicznik zakresu z krotności planów Home", async () => {
    await wyrenderuj({ ...CENNIK, doladowania_gr: [2000, 20000] });
    const tekst = zwykle(document.body.textContent);
    expect(tekst).toContain("Więcej pracy za każdą złotówkę");
    expect(tekst).toContain("5 razy więcej pracy w każdym miesiącu");
    expect(tekst).toContain("Od +15% do +150% zakresu pracy");
  });

  it("karty planów z asystentem mówią o krotności zakresu, plan bez asystenta to mówi wprost", async () => {
    await wyrenderuj(CENNIK);
    expect(screen.getAllByText(/5 razy więcej pracy asystenta niż w podstawowym zakresie/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bez asystenta Nexus/).length).toBeGreaterThan(0);
  });
});

describe("teksty sprzedażowe aplikacji", () => {
  // Zdania z przeglądu powierzchni (raport lejka 03, tabela 4.5): każde przeczyło innemu
  // miejscu albo stanowi produktu. Wracają najczęściej przy kopiowaniu starszych akapitów.
  const ZAKAZANE = [
    "Ceny podamy",
    "Każdy z trzech planów kosztuje",
    "Nie ma drugiej wersji",
    "znikną po wyjściu",
    "zostaną przy Tobie",
    "pełny zakres opisany wyżej",
    "pocztę, której",
    "Moja subskrypcja",
    "mniejszy przydział",
    "co wraca z powrotem",
    "na ile mu pozwolisz",
    "katalogu pobranych",
    "aplikacja się nie otworzy",
  ];
  const ZRODLA: Record<string, string> = {
    "landing/content.ts": zrodloTresciProduktu,
    "landing/sections.tsx": zrodloSekcji,
    "portal/content.ts": zrodloTresciPortalu,
    "portal/pages/pricing.tsx": zrodloCennika,
    "portal/pages/offer.tsx": zrodloOferty,
    "payments/api.ts": zrodloPlatnosci,
  };

  it.each(Object.keys(ZRODLA))("%s nie zawiera zdań sprzecznych z ofertą", (plik) => {
    const znalezione = ZAKAZANE.filter((zdanie) => ZRODLA[plik].includes(zdanie));
    expect(znalezione).toEqual([]);
  });

  it("nie pokazuje limitu pliku w megabajtach na karcie planu strony produktu", () => {
    expect(zrodloSekcji).not.toMatch(/plik do \{[^}]*plik_mb\} MB/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
