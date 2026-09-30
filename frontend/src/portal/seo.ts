// Metadane strony portalu: tytuł, opis, Open Graph, adres kanoniczny i dane strukturalne schema.org.
//
// Portal jest aplikacją jednostronicową, więc znaczniki head wymieniane są przy każdej zmianie
// trasy: te z index.html w miejscu i przywracane po wyjściu, dopisane — z atrybutem
// data-portal-seo, który znika razem z nimi. Strona nigdy nie ma dwóch opisów.

import { useEffect } from "react";

import { adresBezwzgledny } from "../adresPubliczny";
import { useZbieraczGlowy } from "../prerender/kontekst";

export interface DanePozycjonowania {
  tytul: string;
  opis: string;
  /** Ścieżka kanoniczna w tej witrynie, np. /portal/blog/pierwsze-kroki. */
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
const OBRAZ_OPIS_DOMYSLNY = "Znak Danaco Nexus i hasło „Powiedz, co zrobić. Odbierz gotowe.”";
const ROBOTY_INDEKSUJ = "index, follow, max-image-preview:large";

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
  autor: string;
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
    author: { "@type": dane.autor ? "Person" : "Organization", name: dane.autor || NAZWA_WITRYNY },
    publisher: { "@type": "Organization", name: NAZWA_WITRYNY },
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
  const platne = dane.plany.filter((plan) => plan.cenaMiesiacGr > 0);
  if (platne.length === 0) return null;
  const kwoty = platne.map((plan) => plan.cenaMiesiacGr);
  const adres = adresBezwzgledny(dane.sciezka);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: NAZWA_WITRYNY,
    description: dane.opis,
    url: adres,
    brand: { "@type": "Brand", name: NAZWA_WITRYNY },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: dane.waluta,
      lowPrice: cena(Math.min(...kwoty)),
      highPrice: cena(Math.max(...kwoty)),
      offerCount: platne.length,
      offers: platne.map((plan) => ({
        "@type": "Offer",
        name: plan.nazwa,
        description: plan.opis,
        sku: plan.kod,
        price: cena(plan.cenaMiesiacGr),
        priceCurrency: dane.waluta,
        url: adres,
        availability: plan.doKupienia ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
      })),
    },
  };
}

/** Dane strukturalne witryny i wydawcy (strona główna portalu). */
export function witryna(): Record<string, unknown>[] {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: NAZWA_WITRYNY,
      url: adresBezwzgledny("/"),
      logo: adresBezwzgledny("/icons/icon-512.png"),
      description: "Prywatny asystent AI do pracy z dokumentami, pocztą, kalendarzem i wiedzą.",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: NAZWA_WITRYNY,
      url: adresBezwzgledny("/"),
      inLanguage: "pl-PL",
      // Bez SearchAction: pole wyszukiwania w wynikach wymaga strony wyników otwartej dla robota,
      // a /portal/szukaj jest zamknięte w robots.txt (backend/nexus/portal/kanaly.py, ZAMKNIETE)
      // i ma noindex. Deklaracja celu niedostępnego dla robota byłaby sygnałem sprzecznym.
    },
  ];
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
  // Marka dochodzi tylko wtedy, gdy tytuł jej nie ma (tytuły SEO redakcji już ją niosą);
  // ta sama reguła działa po stronie serwera (`z_marka` w `backend/nexus/api/znaczniki.py`).
  const pelny = dane.tytul.includes(NAZWA_WITRYNY) ? dane.tytul : `${dane.tytul} — ${NAZWA_WITRYNY}`;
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
