// Ceny planów na stronie produktu: jedno pobranie publicznego cennika dla sekcji cennika,
// odpowiedzi „Ile kosztuje…” i jej danych strukturalnych (FAQPage).
//
// Kwoty biorą się z `GET /api/platnosci/cennik`, jak w sekcji cennika — odpowiedź wpisana w treść
// strony rozjeżdżałaby się z kasą, także w danych, które czytają wyszukiwarki i asystenci AI.

import { useEffect, useState } from "react";

import { kwota, platnosciApi, type CennikPubliczny, type PlanInfo } from "../platnosci/api";
import { useDanePoczatkowe } from "../prerender/kontekst";
import { PYTANIA, PYTANIE_O_CENE } from "./tresc";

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
  const miesiac = `${kwota(plan.cena_miesiac_gr, waluta)} miesięcznie`;
  // Starsze wydania serwera nie podają opłaty za miejsce — wtedy plan ma jedną cenę.
  const zaMiejsce = plan.cena_miejsca_miesiac_gr ?? 0;
  if (!plan.oplata_za_miejsce || zaMiejsce <= 0) return `${plan.nazwa} — ${miesiac}`;
  const najmniej = plan.miejsca_min ?? 1;
  const minimum = najmniej > 1 ? ` (co najmniej ${najmniej})` : "";
  return `${plan.nazwa} — ${miesiac} za plan i ${kwota(zaMiejsce, waluta)} za każdego użytkownika${minimum}`;
}

/** Zdanie z cenami planów w sprzedaży albo pusty napis, gdy sprzedaży nie ma lub brak cen. */
export function zdanieOCenach(cennik: CennikPubliczny | null): string {
  if (!cennik?.sprzedaz_aktywna) return "";
  const plany = cennik.plany.filter((plan) => !plan.bezplatny && plan.cena_miesiac_gr > 0);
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
