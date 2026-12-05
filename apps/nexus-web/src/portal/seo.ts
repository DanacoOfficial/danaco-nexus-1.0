// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/seo.ts
// Responsibility:   Implements seo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Metadane strony portalu: tytuł, opis, Open Graph, adres kanoniczny i dane strukturalne schema.org.
//
// Portal jest aplikacją jednostronicową, więc znaczniki head wymieniane są przy każdej zmianie
// trasy: te z index.html w miejscu i przywracane po wyjściu, dopisane — z atrybutem
// data-portal-seo, który znika razem z nimi. Strona nigdy nie ma dwóch opisów.

import { useEffect } from "react";

import { adresBezwzgledny } from "../address-public";
import { STRONY_SEO } from "../data/pages-seo";

// Tytuł i opis stron stałych biorą się ze wspólnego pliku z serwerem (`data/pages-seo.json`).
export { seoStrony } from "../data/pages-seo";
import { useZbieraczGlowy } from "../prerender/context";

export interface DanePozycjonowania {
  tytul: string;
  opis: string;
  /** Ścieżka kanoniczna w tej witrynie, na przykład /portal/blog/pierwsze-kroki. */
  sciezka: string;
  obraz?: string;
  /** Opis obrazu podglądu; bez niego stosowany jest opis obrazu marki. */
  obrazOpis?: string;
  rodzaj?: "website" | "article";
  noindex?: boolean;
  /** Dane strukturalne schema.org (JSON-LD). */
  dane?: Record<string, unknown> | Record<string, unknown>[];
}

const ZNACZNIK = "data-portal-seo";
const NAZWA_WITRYNY = "Danaco Nexus";
const OBRAZ_DOMYSLNY = "/og.png";
const OBRAZ_OPIS_DOMYSLNY = "Znak Danaco Nexus i napis „Your Personal AI Workspace”";
const ROBOTY_INDEKSUJ = "index, follow, max-image-preview:large";

/**
 * Identyfikatory bytów witryny — te same, co w wykazie JSON-LD w `index.html`. Byty (wydawca,
 * witryna, aplikacja) są tam zdefiniowane raz; dane strony odwołują się do nich przez „@id”,
 * zamiast definiować drugą, niepowiązaną organizację.
 */
const id = (nazwa: string): { "@id": string } => ({ "@id": adresBezwzgledny(`/#${nazwa}`) });
const ORGANIZACJA = () => id("organizacja");
const WITRYNA = () => id("witryna");

/** Zapamiętane wartości znaczników z index.html, przywracane po opuszczeniu portalu. */
type Przywrocenie = () => void;

function ustawMeta(
  przywrocenia: Przywrocenie[],
  atrybut: "name" | "property",
  klucz: string,
  wartosc: string,
): void {
  if (!wartosc) return;
  const istniejacy = document.head.querySelector<HTMLMetaElement>(`meta[${atrybut}="${klucz}"]:not([${ZNACZNIK}])`);
  if (istniejacy) {
    const poprzednia = istniejacy.getAttribute("content") ?? "";
    przywrocenia.push(() => istniejacy.setAttribute("content", poprzednia));
    istniejacy.setAttribute("content", wartosc);
    return;
  }
  const element = document.createElement("meta");
  element.setAttribute(atrybut, klucz);
  element.setAttribute("content", wartosc);
  element.setAttribute(ZNACZNIK, "1");
  document.head.appendChild(element);
}

/** Adres kanoniczny; strona wyłączona z indeksowania nie deklaruje żadnego. */
function ustawKanoniczny(przywrocenia: Przywrocenie[], adres: string | null): void {
  const istniejacy = document.head.querySelector<HTMLLinkElement>(`link[rel="canonical"]:not([${ZNACZNIK}])`);
  if (istniejacy) {
    const poprzedni = istniejacy.getAttribute("href") ?? "";
    przywrocenia.push(() => istniejacy.setAttribute("href", poprzedni));
    if (!adres) {
      istniejacy.remove();
      przywrocenia.push(() => document.head.appendChild(istniejacy));
      return;
    }
    istniejacy.setAttribute("href", adres);
    return;
  }
  if (!adres) return;
  const element = document.createElement("link");
  element.rel = "canonical";
  element.href = adres;
  element.setAttribute(ZNACZNIK, "1");
  document.head.appendChild(element);
}

function wyczysc(): void {
  for (const element of Array.from(document.head.querySelectorAll(`[${ZNACZNIK}]`))) element.remove();
}

/** Okruszki nawigacji jako dane strukturalne (BreadcrumbList). */
export function okruszki(pozycje: { nazwa: string; sciezka: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: pozycje.map((pozycja, indeks) => ({
      "@type": "ListItem",
      position: indeks + 1,
      name: pozycja.nazwa,
      item: adresBezwzgledny(pozycja.sciezka),
    })),
  };
}

/** Dane strukturalne artykułu (wpis bloga, artykuł bazy wiedzy, strona dokumentacji). */
export function artykul(dane: {
  tytul: string;
  opis: string;
  sciezka: string;
  opublikowano: string | null;
  zmieniono: string;
  typ?: "BlogPosting" | "TechArticle" | "Article";
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": dane.typ ?? "BlogPosting",
    headline: dane.tytul,
    description: dane.opis,
    inLanguage: "pl-PL",
    mainEntityOfPage: adresBezwzgledny(dane.sciezka),
    datePublished: dane.opublikowano ?? undefined,
    dateModified: dane.zmieniono,
    // Materiały portalu podpisuje wydawca – witryna nie pokazuje autorów z imienia.
    author: ORGANIZACJA(),
    publisher: ORGANIZACJA(),
  };
}

/** Plan cennika dla danych strukturalnych; kwoty w groszach, jak w API sprzedaży. */
export interface PlanOferty {
  kod: string;
  nazwa: string;
  opis: string;
  cenaMiesiacGr: number;
  doKupienia: boolean;
}

/** Cena schema.org: kwota dziesiętna, waluta osobnym polem. */
function cena(groszy: number): string {
  return (groszy / 100).toFixed(2);
}

/** Widełki cen i oferty planów płatnych (schema.org AggregateOffer); brak cen — `null`. */
function oferty(plany: PlanOferty[], waluta: string, adres: string): Record<string, unknown> | null {
  const platne = plany.filter((plan) => plan.cenaMiesiacGr > 0);
  if (platne.length === 0) return null;
  const kwoty = platne.map((plan) => plan.cenaMiesiacGr);
  return {
    "@type": "AggregateOffer",
    priceCurrency: waluta,
    lowPrice: cena(Math.min(...kwoty)),
    highPrice: cena(Math.max(...kwoty)),
    offerCount: platne.length,
    offers: platne.map((plan) => ({
      "@type": "Offer",
      name: plan.nazwa,
      description: plan.opis,
      sku: plan.kod,
      price: cena(plan.cenaMiesiacGr),
      priceCurrency: waluta,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: cena(plan.cenaMiesiacGr),
        priceCurrency: waluta,
        valueAddedTaxIncluded: false,
      },
      url: adres,
      availability: plan.doKupienia ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
    })),
  };
}

/**
 * Dane strukturalne oferty dla strony cennika (Product z AggregateOffer).
 *
 * Plan bez ceny czeka na start sprzedaży i do danych nie trafia — Offer bez kwoty jest niepoprawny;
 * gdy żaden plan nie ma ceny, wynikiem jest null. Opis podaje strona.
 */
export function oferta(dane: {
  opis: string;
  waluta: string;
  sciezka: string;
  plany: PlanOferty[];
}): Record<string, unknown> | null {
  const adres = adresBezwzgledny(dane.sciezka);
  const zbiorcza = oferty(dane.plany, dane.waluta, adres);
  if (!zbiorcza) return null;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: NAZWA_WITRYNY,
    description: dane.opis,
    url: adres,
    brand: { "@type": "Brand", name: NAZWA_WITRYNY },
    offers: zbiorcza,
  };
}

/** Plan z odpowiedzi `GET /api/payments/pricing` — tylko pola, z których powstaje oferta. */
export interface PlanCennika {
  kod: string;
  nazwa: string;
  opis: string;
  cena_miesiac_gr: number;
  do_kupienia?: Partial<Record<"miesiac" | "rok", boolean>>;
}

/** Oferta aplikacji z cennika serwera (AggregateOffer płatnych planów); bez płatnych planów — `null`. */
export function ofertaAplikacji(cennik: { waluta: string; plany: PlanCennika[] }): Record<string, unknown> | null {
  return oferty(
    cennik.plany.map((plan) => ({
      kod: plan.kod,
      nazwa: plan.nazwa,
      opis: plan.opis,
      cenaMiesiacGr: plan.cena_miesiac_gr,
      doKupienia: Boolean(plan.do_kupienia?.miesiac),
    })),
    (cennik.waluta || "pln").toUpperCase(),
    adresBezwzgledny("/portal/cennik"),
  );
}

/**
 * Dopisuje ofertę z cennika do węzła `WebApplication` („#aplikacja”) w danych strukturalnych
 * z `index.html` — jeden byt, bez drugiego węzła o tym samym „@id”.
 *
 * Kwoty nie mogą stać w statycznym `index.html` (rozjechałyby się z cennikiem, gdy zmieni się
 * cena), więc dochodzą stąd, z odpowiedzi serwera. Zwraca, czy oferta trafiła do dokumentu:
 * brak płatnych planów albo brak węzła aplikacji oznacza `false` i dokument zostaje bez zmian.
 */
export function dolaczOferteAplikacji(cennik: { waluta: string; plany: PlanCennika[] }): boolean {
  const zbiorcza = ofertaAplikacji(cennik);
  if (!zbiorcza) return false;
  const skrypty = document.head.querySelectorAll<HTMLScriptElement>(
    `script[type="application/ld+json"]:not([${ZNACZNIK}]):not([data-seo-ekran])`,
  );
  for (const skrypt of Array.from(skrypty)) {
    let dane: unknown;
    try {
      dane = JSON.parse(skrypt.textContent ?? "");
    } catch {
      continue;
    }
    const graf = (dane as { "@graph"?: unknown })["@graph"];
    const aplikacja = Array.isArray(graf)
      ? (graf as Record<string, unknown>[]).find((wezel) => wezel["@type"] === "WebApplication")
      : undefined;
    if (!aplikacja) continue;
    aplikacja.offers = zbiorcza;
    skrypt.textContent = JSON.stringify(dane);
    return true;
  }
  return false;
}

/**
 * Dane strukturalne strony głównej portalu: strona należąca do witryny, wydawana przez organizację.
 *
 * Wydawca (`Organization`), witryna (`WebSite`) i aplikacja są zdefiniowane raz, w `index.html`;
 * tu tylko odwołania „@id”. Druga `Organization` pod tą samą nazwą mnożyła byty tej samej firmy.
 */
export function witryna(): Record<string, unknown>[] {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: STRONY_SEO["/portal"].tytul,
      description: STRONY_SEO["/portal"].opis,
      url: adresBezwzgledny("/portal"),
      inLanguage: "pl-PL",
      isPartOf: WITRYNA(),
      publisher: ORGANIZACJA(),
      // Bez SearchAction: pole wyszukiwania w wynikach wymaga strony wyników otwartej dla robota,
      // a /portal/szukaj jest zamknięte w robots.txt (backend/nexus/portal/kanaly.py, ZAMKNIETE)
      // i ma noindex. Deklaracja celu niedostępnego dla robota byłaby sygnałem sprzecznym.
    },
  ];
}

/** Tytuł z „Nexus” dłuższy niż to nie dostaje przyrostka marki (powtórzenie i tytuł ponad 60 znaków). */
const PROG_TYTULU_Z_NEXUS = 50;

/**
 * Tytuł strony z marką po półpauzie – chyba że tytuł już ją niesie albo zawiera „Nexus” i ma
 * ponad 50 znaków (wtedy przyrostek wypchnąłby go poza 60 znaków). Ta sama reguła po stronie
 * serwera: `z_marka` w `backend/nexus/api/markers.py`.
 */
export function tytulZMarka(tytul: string): string {
  if (tytul.includes(NAZWA_WITRYNY)) return tytul;
  if (tytul.includes("Nexus") && tytul.length > PROG_TYTULU_Z_NEXUS) return tytul;
  return `${tytul} – ${NAZWA_WITRYNY}`;
}

/** Znaczniki nagłówka strony: to samo zestawienie ustawia przeglądarka i buduje prerender. */
export interface ZnacznikiStrony {
  /** Tytuł dokumentu z marką. */
  tytul: string;
  /** Znaczniki `<meta>`: atrybut, klucz i treść, w kolejności zapisu. */
  meta: ["name" | "property", string, string][];
  /** Adres kanoniczny albo `null` (strona z „noindex”). */
  kanoniczny: string | null;
  /** Dane strukturalne zapisane jako JSON albo `null`. */
  daneStrukturalne: string | null;
}

/** Znaczniki nagłówka dla danych pozycjonowania – jedno źródło dla efektu i dla prerenderu. */
export function znacznikiStrony(dane: DanePozycjonowania): ZnacznikiStrony {
  const pelny = tytulZMarka(dane.tytul);
  const obraz = adresBezwzgledny(dane.obraz ?? OBRAZ_DOMYSLNY);
  const obrazOpis = dane.obraz ? (dane.obrazOpis ?? dane.tytul) : OBRAZ_OPIS_DOMYSLNY;
  const adres = adresBezwzgledny(dane.sciezka);
  return {
    tytul: pelny,
    meta: [
      ["name", "description", dane.opis],
      ["name", "robots", dane.noindex ? "noindex, follow" : ROBOTY_INDEKSUJ],
      ["property", "og:title", pelny],
      ["property", "og:description", dane.opis],
      ["property", "og:type", dane.rodzaj ?? "website"],
      ["property", "og:url", adres],
      ["property", "og:site_name", NAZWA_WITRYNY],
      ["property", "og:locale", "pl_PL"],
      ["property", "og:image", obraz],
      ["property", "og:image:alt", obrazOpis],
      ["name", "twitter:card", "summary_large_image"],
      ["name", "twitter:title", pelny],
      ["name", "twitter:description", dane.opis],
      ["name", "twitter:image", obraz],
      ["name", "twitter:image:alt", obrazOpis],
    ],
    kanoniczny: dane.noindex ? null : adres,
    daneStrukturalne: dane.dane ? JSON.stringify(dane.dane) : null,
  };
}

/** Ustawia znaczniki head dla bieżącej strony portalu. */
export function usePozycjonowanie(dane: DanePozycjonowania): void {
  const klucz = JSON.stringify(dane);
  // Prerender zbiera znaczniki w trakcie renderu (efekty na serwerze nie działają).
  useZbieraczGlowy()?.(dane);
  useEffect(() => {
    const poprzedniTytul = document.title;
    const przywrocenia: Przywrocenie[] = [];
    const znaczniki = znacznikiStrony(dane);
    document.title = znaczniki.tytul;
    wyczysc();
    for (const [atrybut, nazwa, wartosc] of znaczniki.meta) ustawMeta(przywrocenia, atrybut, nazwa, wartosc);
    ustawKanoniczny(przywrocenia, znaczniki.kanoniczny);
    if (znaczniki.daneStrukturalne) {
      const skrypt = document.createElement("script");
      skrypt.type = "application/ld+json";
      skrypt.textContent = znaczniki.daneStrukturalne;
      skrypt.setAttribute(ZNACZNIK, "1");
      document.head.appendChild(skrypt);
    }
    return () => {
      wyczysc();
      for (const przywroc of przywrocenia.reverse()) przywroc();
      document.title = poprzedniTytul;
    };
    // Znaczniki zależą wyłącznie od wartości danych – klucz zapobiega odtwarzaniu ich co render.
  }, [klucz]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
