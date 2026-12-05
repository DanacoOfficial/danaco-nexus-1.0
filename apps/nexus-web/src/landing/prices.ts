// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/prices.ts
// Responsibility:   Implements prices.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ceny planów na stronie produktu: jedno pobranie publicznego cennika dla sekcji cennika,
// odpowiedzi „Ile kosztuje…” i jej danych strukturalnych (FAQPage).
//
// Kwoty biorą się z `GET /api/platnosci/cennik`, jak w sekcji cennika — odpowiedź wpisana w treść
// strony rozjeżdżałaby się z kasą, także w danych, które czytają wyszukiwarki i asystenci AI.

import { useEffect, useState } from "react";

import { kwota, opisNetto, planyWKolejnosci, platnosciApi, type CennikPubliczny, type PlanInfo } from "../payments/api";
import { useDanePoczatkowe } from "../prerender/context";
import { PYTANIA, PYTANIE_O_CENE } from "./content";

/** Klucz cennika w danych początkowych prerenderu (wspólny dla strony produktu i portalu). */
export const KLUCZ_CENNIKA = "cennik";

let wspolne: Promise<CennikPubliczny | null> | null = null;

/** Publiczny cennik pobrany raz na wczytanie strony (`null`, gdy serwer nie odpowiedział). */
export function pobierzCennik(): Promise<CennikPubliczny | null> {
  wspolne ??= platnosciApi.cennikPubliczny().catch(() => {
    // Nieudane pobranie nie zostaje w pamięci — kolejne użycie spróbuje jeszcze raz.
    wspolne = null;
    return null;
  });
  return wspolne;
}

/** Cennik z serwera dla komponentu; `null` do czasu odpowiedzi albo po błędzie. */
export function useCennikPubliczny(): CennikPubliczny | null {
  // Prerender podaje cennik z chwili budowy strony; przeglądarka odświeża go zaraz po hydratacji,
  // bo kwoty muszą zgadzać się z kasą.
  const { dane: poczatkowy, zuzyj } = useDanePoczatkowe(KLUCZ_CENNIKA, pobierzCennik);
  const [cennik, setCennik] = useState<CennikPubliczny | null>(poczatkowy ?? null);
  useEffect(() => {
    zuzyj();
    let aktualne = true;
    void pobierzCennik().then((dane) => {
      if (aktualne) setCennik(dane);
    });
    return () => {
      aktualne = false;
    };
  }, []);
  return cennik;
}

function cenaPlanu(plan: PlanInfo, waluta: string): string {
  return `${plan.nazwa} – ${kwota(plan.cena_miesiac_gr, waluta)} miesięcznie ${opisNetto(plan)}`;
}

/** Zdanie z cenami planów płatnych w sprzedaży albo pusty napis, gdy sprzedaży nie ma lub brak cen. */
export function zdanieOCenach(cennik: CennikPubliczny | null): string {
  if (!cennik?.sprzedaz_aktywna) return "";
  const plany = planyWKolejnosci(cennik).filter((plan) => !plan.bezplatny && plan.cena_miesiac_gr > 0);
  if (!plany.length) return "";
  return `Ceny: ${plany.map((plan) => cenaPlanu(plan, cennik.waluta)).join("; ")}.`;
}

/** Zdanie odpowiedzi o cenie, które kwoty z cennika zastępują (gdy są). */
export const ODESLANIE_DO_CENNIKA = "Aktualne ceny wszystkich planów są w cenniku na tej stronie.";

/** Pytania strony z odpowiedzią o cenie uzupełnioną kwotami z cennika (gdy jest). */
export function pytaniaZCenami(cennik: CennikPubliczny | null): typeof PYTANIA {
  const ceny = zdanieOCenach(cennik);
  if (!ceny) return PYTANIA;
  return PYTANIA.map((pozycja) =>
    pozycja.pytanie === PYTANIE_O_CENE
      ? { ...pozycja, odpowiedz: pozycja.odpowiedz.replace(ODESLANIE_DO_CENNIKA, ceny) }
      : pozycja,
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
