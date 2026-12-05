// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/converter.ts
// Responsibility:   Implements converter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przelicznik planów jako obietnica względna („5 razy więcej pracy”), nie opis rozliczeń — liczby wyłącznie
// z cennika Nexus Home; jednostką jest plan z podstawowym zakresem pracy asystenta. Słowo „kredyt” nie
// wychodzi do klienta.

import { kwota, maAsystenta, planyWKolejnosci, type CennikPubliczny, type PlanInfo } from "../payments/api";

/** Lustro `KREDYTY_ZA_ZLOTOWKE` z Nexus Home (pilnuje test `przelicznik.test`). */
export const ZAKRES_ZA_ZLOTOWKE = 30;

export function liczbaPL(wartosc: number): string {
  const zaokraglona = Math.round(wartosc * 10) / 10;
  return String(zaokraglona).replace(".", ",");
}

export function planWedlugKodu(cennik: CennikPubliczny | null, kod: string): PlanInfo | undefined {
  return cennik?.plany.find((plan) => plan.kod === kod);
}

export function planyZAsystentem(cennik: CennikPubliczny | null): PlanInfo[] {
  return planyWKolejnosci(cennik).filter((plan) => maAsystenta(plan) && plan.krotnosc_agenta > 0);
}

export function planJednostki(cennik: CennikPubliczny | null): PlanInfo | undefined {
  return planyZAsystentem(cennik).reduce<PlanInfo | undefined>(
    (najmniejszy, plan) => (!najmniejszy || plan.krotnosc_agenta < najmniejszy.krotnosc_agenta ? plan : najmniejszy),
    undefined,
  );
}

export function krotnoscZakresu(wiekszy: PlanInfo | undefined, jednostka: PlanInfo | undefined): number | null {
  if (!wiekszy || !jednostka || jednostka.krotnosc_agenta <= 0) return null;
  const krotnosc = wiekszy.krotnosc_agenta / jednostka.krotnosc_agenta;
  return Number.isInteger(krotnosc) && krotnosc > 1 ? krotnosc : null;
}

export function stosunekCen(wiekszy: PlanInfo | undefined, jednostka: PlanInfo | undefined): number | null {
  if (!wiekszy || !jednostka || jednostka.cena_miesiac_gr <= 0 || wiekszy.cena_miesiac_gr <= 0) return null;
  return wiekszy.cena_miesiac_gr / jednostka.cena_miesiac_gr;
}

export function udzialPrzedluzenia(kwotaGr: number, jednostka: PlanInfo | undefined): number | null {
  if (!jednostka || jednostka.kredyty_okresowo <= 0 || kwotaGr <= 0) return null;
  return (kwotaGr * ZAKRES_ZA_ZLOTOWKE) / 100 / jednostka.kredyty_okresowo;
}

export function opisUdzialu(udzial: number): string {
  return `${Math.round(udzial * 100)}%`;
}

export function razy(wartosc: number): string {
  const zaokraglona = Math.round(wartosc * 10) / 10;
  return Number.isInteger(zaokraglona) ? `${zaokraglona} razy` : `${liczbaPL(zaokraglona)} raza`;
}

function planNajwiekszy(cennik: CennikPubliczny | null): PlanInfo | undefined {
  return planyZAsystentem(cennik).reduce<PlanInfo | undefined>(
    (najwiekszy, plan) => (!najwiekszy || plan.krotnosc_agenta > najwiekszy.krotnosc_agenta ? plan : najwiekszy),
    undefined,
  );
}

export function obietnicaPrzelicznika(cennik: CennikPubliczny | null): string {
  const jednostka = planJednostki(cennik);
  const najwiekszy = planNajwiekszy(cennik);
  const krotnosc = krotnoscZakresu(najwiekszy, jednostka);
  if (!jednostka || !najwiekszy || !krotnosc) return "";
  return `Zacznij od planu ${jednostka.nazwa}, a w planie ${najwiekszy.nazwa} zrobisz ${razy(krotnosc)} więcej w każdym miesiącu. Gdy potrzebujesz więcej, przedłużysz dostęp w dowolnej chwili.`;
}

export function zdanieOPlanieWiekszym(cennik: CennikPubliczny | null, kod: string): string {
  const jednostka = planJednostki(cennik);
  const wiekszy = planWedlugKodu(cennik, kod);
  const krotnosc = krotnoscZakresu(wiekszy, jednostka);
  if (!krotnosc || !wiekszy || !jednostka) return "";
  const cena = stosunekCen(wiekszy, jednostka);
  const wCenie = cena ? ` za cenę wyższą ${razy(cena)}` : "";
  return `Plan ${wiekszy.nazwa} daje ${razy(krotnosc)} więcej pracy asystenta niż ${jednostka.nazwa}${wCenie}.`;
}

export interface WierszPrzelicznika {
  klucz: string;
  cena: string;
  zakres: string;
  podpis: string;
}

export function wierszePrzelicznika(cennik: CennikPubliczny | null): WierszPrzelicznika[] {
  const jednostka = planJednostki(cennik);
  if (!cennik || !jednostka) return [];
  const waluta = cennik.waluta;
  const cenaPlanu = (plan: PlanInfo) =>
    plan.cena_miesiac_gr > 0 ? `${kwota(plan.cena_miesiac_gr, waluta)} miesięcznie netto` : "";
  const wiersze: WierszPrzelicznika[] = planyZAsystentem(cennik).map((plan) => {
    const krotnosc = krotnoscZakresu(plan, jednostka);
    return {
      klucz: plan.kod,
      podpis: `Plan ${plan.nazwa}`,
      cena: cenaPlanu(plan),
      zakres: krotnosc ? `${razy(krotnosc)} więcej pracy w każdym miesiącu` : "Pełny miesiąc pracy z asystentem na start",
    };
  });

  const kwoty = [...(cennik.doladowania_gr ?? [])].sort((a, b) => a - b);
  if (kwoty.length > 0) {
    const najmniej = udzialPrzedluzenia(kwoty[0], jednostka);
    const najwiecej = udzialPrzedluzenia(kwoty[kwoty.length - 1], jednostka);
    if (najmniej !== null && najwiecej !== null) {
      wiersze.push({
        klucz: "przedluzenie",
        podpis: "Przedłużenie dostępu",
        cena: `${(kwoty[0] / 100).toLocaleString("pl-PL")}–${kwota(kwoty[kwoty.length - 1], waluta)} jednorazowo`,
        zakres: `Od +${opisUdzialu(najmniej)} do +${opisUdzialu(najwiecej)} zakresu pracy`,
      });
    }
  }
  return wiersze;
}

export function najnizszaCenaMiesieczna(cennik: CennikPubliczny | null): number | null {
  if (!cennik?.sprzedaz_aktywna) return null;
  const ceny = cennik.plany
    .filter((plan) => !plan.bezplatny && plan.cena_miesiac_gr > 0)
    .map((plan) => plan.cena_miesiac_gr);
  return ceny.length > 0 ? Math.min(...ceny) : null;
}

export function zdanieOCenachPlanow(cennik: CennikPubliczny | null): string {
  if (!cennik?.sprzedaz_aktywna) return "";
  const plany = planyWKolejnosci(cennik).filter((plan) => !plan.bezplatny && plan.cena_miesiac_gr > 0);
  if (plany.length === 0) return "";
  const waluta = cennik.waluta;
  const czesci = plany.map((plan, indeks) => {
    const poczatek =
      indeks === 0 ? `${plan.nazwa} kosztuje` : indeks === plany.length - 1 && plany.length > 1 ? `a ${plan.nazwa}` : plan.nazwa;
    return `${poczatek} ${kwota(plan.cena_miesiac_gr, waluta)}`;
  });
  return `${czesci.join(", ")} miesięcznie (ceny netto).`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
