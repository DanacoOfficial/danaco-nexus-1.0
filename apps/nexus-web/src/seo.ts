// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/seo.ts
// Responsibility:   Implements seo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Widoczność w wyszukiwarkach dla ekranów poza portalem: strona produktu.
//
// Aplikacja jest jednostronicowa, więc znaczniki z index.html opisują tylko pierwszy ekran.
// Ten moduł podmienia je przy każdej zmianie ekranu: tytuł, opis, adres kanoniczny, Open Graph
// i regułę dla robotów. Ekrany za logowaniem dostają „noindex”, bo gość nie ma tam czego oglądać,
// oraz własny opis i podgląd — inaczej odsyłacz do logowania pokazywałby treść poprzedniego ekranu.

import { adresBezwzgledny } from "./address-public";
import { STRONY_SEO, type WpisSeo } from "./data/pages-seo";
import { dolaczOferteAplikacji } from "./portal/seo";
import { SCIEZKA, type Screen } from "./shell/route";

const WITRYNA = "Danaco Nexus";
const OBRAZ = "/og.png";
const OBRAZ_OPIS = "Znak Danaco Nexus i napis „Your Personal AI Workspace”";
const TYTUL_APLIKACJI = WITRYNA;
const ZNACZNIK = "data-seo-ekran";

interface MetadaneEkranu {
  tytul: string;
  opis: string;
  /** Adres kanoniczny ekranu; strona produktu spod „/start” wskazuje korzeń witryny. */
  sciezka: string;
  spoleczny: { tytul: string; opis: string };
  /** Ekran poza indeksem: „noindex” i brak adresu kanonicznego, tak jak w HTML z serwera. */
  noindex?: boolean;
  dane?: Record<string, unknown>[];
}

function zWpisu(wpis: WpisSeo, sciezka: string): MetadaneEkranu {
  return {
    tytul: wpis.tytul,
    opis: wpis.opis,
    sciezka: wpis.kanoniczny ?? sciezka,
    spoleczny: { tytul: wpis.spoleczny_tytul ?? wpis.tytul, opis: wpis.spoleczny_opis ?? wpis.opis },
    noindex: wpis.indeksuj === false,
  };
}

/**
 * Ekrany dostępne bez logowania, z pliku wspólnego z serwerem. Strona produktu pod „/start” ma
 * własny wpis (serwer podaje go w surowym HTML), pod „/” — wpis korzenia.
 */
function publiczne(screen: Screen): MetadaneEkranu | undefined {
  if (screen === "landing") {
    const start = window.location.pathname.replace(/\/+$/, "") === SCIEZKA.stronaProduktu;
    return zWpisu(STRONY_SEO[start ? SCIEZKA.stronaProduktu : "/"], "/");
  }
  return undefined;
}

/** Opis zastępczy dla ekranów spoza wykazu stron publicznych: powłoka aplikacji, logowanie, panel. */
const APLIKACJA: Omit<MetadaneEkranu, "sciezka"> = {
  tytul: TYTUL_APLIKACJI,
  opis: "Osobista przestrzeń pracy z agentem Danaco Nexus: rozmowa, pliki i sprawy w jednym oknie.",
  spoleczny: {
    tytul: "Danaco Nexus",
    opis: "Osobista przestrzeń pracy z agentem AI. Zaloguj się, aby wrócić do swoich spraw.",
  },
};

/** Ustawia znacznik meta po nazwie albo właściwości; brakujący element dopisuje do nagłówka. */
function ustawMeta(atrybut: "name" | "property", klucz: string, wartosc: string): void {
  const wybor = `meta[${atrybut}="${klucz}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(wybor);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(atrybut, klucz);
    document.head.append(element);
  }
  element.setAttribute("content", wartosc);
}

function ustawKanoniczny(adres: string | null): void {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  // Adres kanoniczny na stronie wyłączonej z indeksowania byłby sprzecznym sygnałem — usuwamy go.
  if (!adres) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement("link");
    element.rel = "canonical";
    document.head.append(element);
  }
  element.href = adres;
}

function ustawDaneStrukturalne(dane: Record<string, unknown>[] | undefined): void {
  for (const element of Array.from(document.head.querySelectorAll(`[${ZNACZNIK}]`))) element.remove();
  for (const pozycja of dane ?? []) {
    const skrypt = document.createElement("script");
    skrypt.type = "application/ld+json";
    skrypt.textContent = JSON.stringify(pozycja);
    skrypt.setAttribute(ZNACZNIK, "1");
    document.head.append(skrypt);
  }
}

/** Numer ostatniego wywołania: odpowiedź cennika po zmianie ekranu nie dopisuje ofert do cudzej strony. */
let wywolanie = 0;

/**
 * Dopisuje do strony produktu ofertę aplikacji z cennika serwera (`GET /api/payments/pricing`).
 * Kwoty nie stoją w `index.html`, bo rozjeżdżałyby się z ceną. Bez odpowiedzi strona zostaje
 * bez ofert — to dane dodatkowe, nie treść.
 */
function dopiszOferte(numer: number): void {
  void import("./payments/api")
    .then(({ platnosciApi }) => platnosciApi.cennikPubliczny())
    .then((cennik) => {
      if (numer === wywolanie) dolaczOferteAplikacji(cennik);
    })
    .catch(() => undefined);
}

export function applyIndexing(screen: Screen): void {
  const numer = ++wywolanie;
  const metadane = publiczne(screen);
  const tresc = metadane ?? APLIKACJA;
  const adres = adresBezwzgledny(metadane ? metadane.sciezka : window.location.pathname);
  const obraz = adresBezwzgledny(OBRAZ);
  document.title = tresc.tytul;
  ustawDaneStrukturalne(metadane?.dane);
  const indeksuj = metadane !== undefined && !metadane.noindex;
  ustawMeta("name", "robots", indeksuj ? "index, follow, max-image-preview:large" : "noindex, nofollow");
  ustawKanoniczny(indeksuj ? adres : null);
  ustawMeta("name", "description", tresc.opis);
  ustawMeta("property", "og:type", "website");
  ustawMeta("property", "og:site_name", WITRYNA);
  ustawMeta("property", "og:locale", "pl_PL");
  ustawMeta("property", "og:url", adres);
  ustawMeta("property", "og:title", tresc.spoleczny.tytul);
  ustawMeta("property", "og:description", tresc.spoleczny.opis);
  ustawMeta("property", "og:image", obraz);
  ustawMeta("property", "og:image:alt", OBRAZ_OPIS);
  ustawMeta("name", "twitter:card", "summary_large_image");
  ustawMeta("name", "twitter:title", tresc.spoleczny.tytul);
  ustawMeta("name", "twitter:description", tresc.spoleczny.opis);
  ustawMeta("name", "twitter:image", obraz);
  ustawMeta("name", "twitter:image:alt", OBRAZ_OPIS);
  if (screen === "landing") dopiszOferte(numer);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
