// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/funnel/input.ts
// Responsibility:   Implements input.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Źródło pierwszego wejścia: parametry kampanii z adresu, pod którym ktoś
// wszedł do aplikacji, strona wejścia, domena odsyłająca i znacznik wezwania („z”).
//
// Nic nie trafia do pamięci przeglądarki (ciasteczka, localStorage): migawka żyje wyłącznie
// w pamięci karty, więc przetrwa nawigację wewnątrz aplikacji, ale nie przeładowanie. Pełne
// przejścia na zakładanie konta Nexus Home niosą parametry dalej w samym adresie — dopisuje je
// `przenosParametryWejscia`, a serwer przekazuje je do Home; konwencja parametrów: dokumentacja/funnel/utm.md.

export const POLA_UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
/** Parametry, które odsyłacze niosą dalej: kampania i znacznik wezwania. */
const PRZENOSZONE = [...POLA_UTM, "z"] as const;
/** Adresy, na które warto nieść kampanię: zakładanie konta Nexus Home. */
const CELE = ["/api/auth/home/create-account"];

export interface DaneWejscia {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  strona?: string;
  odsylajacy?: string;
  z?: string;
}

/** Dane wejścia z adresu i odsyłacza; `null`, gdy nie ma czego zapisać. */
export function parametryWejscia(search: string, referrer: string, sciezka: string): DaneWejscia | null {
  const parametry = new URLSearchParams(search);
  const dane: DaneWejscia = {};
  for (const pole of PRZENOSZONE) {
    const wartosc = parametry.get(pole)?.trim();
    if (wartosc) dane[pole] = wartosc.slice(0, 200);
  }
  if (sciezka.startsWith("/")) dane.strona = sciezka.slice(0, 200);
  if (referrer) {
    try {
      // Do serwera idzie sama domena: ścieżka i zapytanie odsyłacza mogą nieść cudze dane.
      dane.odsylajacy = new URL(referrer).hostname;
    } catch {
      /* odsyłacz bez poprawnego adresu */
    }
  }
  return Object.keys(dane).length ? dane : null;
}

let migawka: DaneWejscia | null | undefined;

/** Zapamiętuje wejście z bieżącego adresu — raz, przy starcie aplikacji. */
export function zapamietajWejscie(): DaneWejscia | null {
  if (migawka === undefined) {
    migawka = parametryWejscia(window.location.search, document.referrer, window.location.pathname);
  }
  return migawka;
}

/** Dane wejścia tej karty (albo `null`). */
export function daneWejscia(): DaneWejscia | null {
  return migawka === undefined ? zapamietajWejscie() : migawka;
}

/** Tylko do testów: zapomina migawkę. */
export function wyczyscWejscie(): void {
  migawka = undefined;
}

/**
 * Odsyłacz z parametrami kampanii i wezwania z `search`, jeśli prowadzi na zakładanie konta
 * w tej samej witrynie. Parametry już obecne w odsyłaczu mają pierwszeństwo.
 */
export function zParametramiWejscia(href: string, search: string, origin: string): string {
  let adres: URL;
  try {
    adres = new URL(href, origin);
  } catch {
    return href;
  }
  if (adres.origin !== origin || !CELE.some((cel) => adres.pathname === cel || adres.pathname.startsWith(`${cel}/`))) {
    return href;
  }
  const parametry = new URLSearchParams(search);
  let zmieniony = false;
  for (const pole of PRZENOSZONE) {
    const wartosc = parametry.get(pole);
    if (wartosc && !adres.searchParams.has(pole)) {
      adres.searchParams.set(pole, wartosc);
      zmieniony = true;
    }
  }
  return zmieniony ? adres.pathname + adres.search + adres.hash : href;
}

/**
 * Dopisuje parametry kampanii do klikanych odsyłaczy zakładania konta (także otwieranych
 * w nowej karcie). Zwraca funkcję zdejmującą obsługę.
 */
export function przenosParametryWejscia(dokument: Document = document): () => void {
  const obsluga = (zdarzenie: Event) => {
    const cel = zdarzenie.target instanceof Element ? zdarzenie.target.closest("a[href]") : null;
    if (!(cel instanceof HTMLAnchorElement)) return;
    const wejscie = daneWejscia();
    if (!wejscie) return;
    const search = new URLSearchParams(
      PRZENOSZONE.flatMap((pole) => (wejscie[pole] ? [[pole, wejscie[pole] as string]] : [])),
    ).toString();
    if (!search) return;
    const href = cel.getAttribute("href") || "";
    const nowy = zParametramiWejscia(href, `?${search}`, dokument.location?.origin || window.location.origin);
    if (nowy !== href) cel.setAttribute("href", nowy);
  };
  dokument.addEventListener("click", obsluga, true);
  dokument.addEventListener("auxclick", obsluga, true);
  return () => {
    dokument.removeEventListener("click", obsluga, true);
    dokument.removeEventListener("auxclick", obsluga, true);
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
