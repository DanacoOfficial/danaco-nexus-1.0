// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/krotnosc-in-pricing.test.tsx
// Responsibility:   Implements krotnosc-in-pricing.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karty planów na stronie produktu: zakres pracy asystenta z krotności planu w cenniku Home,
// cena netto z dopiskiem o VAT i wyśrodkowany niepełny ostatni rząd siatki.

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FREE, PREMIUM, PROFESSIONAL, STANDARD, ULTRA } from "../payments/__tests__/pricing-contract";
import type { PlanInfo } from "../payments/api";
import { KartaPlanu, podzielPlany, szczegolyPlanu } from "./plans-pricing";

afterEach(() => {
  cleanup();
});

const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/[\u00a0\u202f]/g, " ");

function karta(plan: PlanInfo, sprzedaz = true): string {
  const { container } = render(
    <KartaPlanu plan={plan} waluta="pln" sprzedaz={sprzedaz} adres="#" indeks={0} widoczne />,
  );
  return zwykle(container.textContent);
}

describe("krotność zakresu na kartach planów", () => {
  it("Professional i Ultra AI mówią, ile razy więcej pracy asystenta obejmują", () => {
    expect(karta(PROFESSIONAL)).toContain("5 razy więcej pracy asystenta niż w podstawowym zakresie");
    cleanup();
    expect(karta(ULTRA)).toContain("20 razy więcej pracy asystenta niż w podstawowym zakresie");
  });

  it("Personal Premium ma podstawowy zakres, a plany bez asystenta mówią to wprost", () => {
    expect(karta(PREMIUM)).toContain("Podstawowy zakres pracy asystenta");
    cleanup();
    expect(karta(STANDARD)).toContain("Bez asystenta Nexus");
    expect(szczegolyPlanu(STANDARD)).toBe("Bez asystenta Nexus · 100 MB na pliki · plik do 2 GB");
  });
});

describe("cena na karcie planu", () => {
  it("kwota jest netto, z dopiskiem o VAT", () => {
    const tekst = karta(PREMIUM);
    expect(tekst).toContain("89 zł/ mies.");
    expect(tekst).toContain("netto + 23% VAT");
    expect(tekst).not.toContain("109,47");
    // Na przycisku stoi „Wybierz plan”; pełną nazwę planu podaje etykieta dostępności.
    expect(tekst).toContain("Wybierz plan");
    const { getAllByRole } = render(<KartaPlanu plan={PREMIUM} waluta="pln" sprzedaz adres="#" indeks={0} widoczne />);
    expect(getAllByRole("link", { name: "Wybierz plan Personal Premium" }).length).toBeGreaterThan(0);
  });

  it("plan bezpłatny pokazuje 0 zł i prowadzi do zakładania konta także bez sprzedaży", () => {
    const tekst = karta(FREE, false);
    expect(tekst).toContain("0 zł/ mies.");
    expect(tekst).toContain("Plan bezpłatny");
    expect(tekst).toContain("Załóż konto");
    expect(tekst).toContain("Dostępny");
  });

  it("plan płatny bez sprzedaży ma znacznik „Wkrótce”", () => {
    expect(karta(PREMIUM, false)).toContain("Wkrótce");
  });
});

describe("podział planów w cenniku", () => {
  it("plany płatne idą do jednego rzędu kart, plan bezpłatny do wiersza pod nimi", () => {
    const plany = [
      { kod: "free", bezplatny: true },
      { kod: "standard", bezplatny: false },
      { kod: "premium", bezplatny: false },
    ] as PlanInfo[];
    const { platne, bezplatne } = podzielPlany(plany);
    expect(platne.map((plan) => plan.kod)).toEqual(["standard", "premium"]);
    expect(bezplatne.map((plan) => plan.kod)).toEqual(["free"]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
