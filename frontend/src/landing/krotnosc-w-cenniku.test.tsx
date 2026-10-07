// Karty planów na stronie produktu: zakres pracy asystenta z krotności planu w cenniku Home,
// cena brutto z kwotą netto obok i wyśrodkowany niepełny ostatni rząd siatki.

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FREE, PREMIUM, PROFESSIONAL, STANDARD, ULTRA } from "../platnosci/__tests__/cennik-umowy";
import type { PlanInfo } from "../platnosci/api";
import { KartaPlanu, przesuniecieRzedu, szczegolyPlanu } from "./PlanyCennika";

afterEach(() => {
  cleanup();
});

const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/[\u00a0\u202f]/g, " ");

function karta(plan: PlanInfo, sprzedaz = true): string {
  const { container } = render(
    <KartaPlanu plan={plan} waluta="pln" sprzedaz={sprzedaz} adres="#" indeks={0} liczba={5} widoczne />,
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
  it("kwota brutto jest główna, a netto z VAT stoi obok", () => {
    const tekst = karta(PREMIUM);
    expect(tekst).toContain("109,47 zł/ mies.");
    expect(tekst).toContain("89 zł netto + 23% VAT");
    expect(tekst).toContain("Wybierz plan Personal Premium");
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

describe("układ siatki planów", () => {
  it("niepełny ostatni rząd stoi na środku: dwie karty od drugiej kolumny, jedna od trzeciej", () => {
    expect([0, 1, 2, 3, 4].map((indeks) => przesuniecieRzedu(indeks, 5))).toEqual(["", "", "", "lg:col-start-2", ""]);
    expect([0, 1, 2, 3].map((indeks) => przesuniecieRzedu(indeks, 4))).toEqual(["", "", "", "lg:col-start-3"]);
    expect([0, 1, 2].map((indeks) => przesuniecieRzedu(indeks, 3))).toEqual(["", "", ""]);
  });
});
