// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/scripts/prerender-lib.ts
// Responsibility:   Implements prerender-lib.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Czyste funkcje prerenderu (bez odwołań do systemu plików i sieci): składanie dokumentu,
// zapis znaczników nagłówka, ścieżki plików wyniku. Używa ich `prerender.ts`, sprawdzają je testy.
// Tylko składnia usuwalna przez Node (bez enum i właściwości w konstruktorach): plik działa
// bez kroku budowy i bez dodatkowych zależności.

export interface Znaczniki {
  tytul: string;
  meta: ["name" | "property", string, string][];
  kanoniczny: string | null;
  daneStrukturalne: string | null;
}

export interface DaneDokumentu {
  html: string;
  glowa: Znaczniki | null;
  /** Dane początkowe już zapisane jako znacznik `<script type="application/json">`. */
  daneStart: string;
}

const ZNACZNIK = "data-portal-seo";

const ucieczka = (tekst: string): string =>
  tekst.split("&").join("&amp;").split("<").join("&lt;").split(">").join("&gt;").split('"').join("&quot;");

/** Ścieżka pliku wyniku względem `dist/prerender`: `/` → `index.html`, `/portal/blog/x` → `portal/blog/x/index.html`. */
export function sciezkaPliku(sciezka: string): string {
  const czysta = sciezka.split(/[?#]/)[0].replace(/^\/+|\/+$/g, "");
  return czysta ? `${czysta}/index.html` : "index.html";
}

/** Ścieżki z mapy witryny (`sitemap.xml`): tylko ścieżka, bez hosta, bez powtórzeń, w kolejności mapy. */
export function sciezkiZMapy(xml: string): string[] {
  const wynik: string[] = [];
  for (const dopasowanie of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    let sciezka: string;
    try {
      sciezka = new URL(dopasowanie[1].split("&amp;").join("&")).pathname;
    } catch {
      continue;
    }
    const czysta = sciezka.length > 1 ? sciezka.replace(/\/+$/, "") : sciezka;
    if (!wynik.includes(czysta)) wynik.push(czysta);
  }
  return wynik;
}

function metaRegex(atrybut: string, klucz: string): RegExp {
  const bezpieczny = klucz.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`<meta\\s[^>]*?\\b${atrybut}="${bezpieczny}"[^>]*>`, "i");
}

/** Podmienia znacznik w miejscu albo dopisuje nowy (z atrybutem `data-portal-seo`) przed `</head>`. */
function ustawZnacznik(dokument: string, wzorzec: RegExp, nowy: string, dopisek: string): string {
  if (wzorzec.test(dokument)) return dokument.replace(wzorzec, () => nowy);
  return dokument.replace("</head>", () => `    ${dopisek}\n  </head>`);
}

/** Zapisuje znaczniki nagłówka strony portalu w dokumencie: tak samo, jak zrobi to przeglądarka po hydratacji. */
export function zastosujGlowe(dokument: string, glowa: Znaczniki): string {
  let wynik = dokument.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${ucieczka(glowa.tytul)}</title>`);
  for (const [atrybut, klucz, wartosc] of glowa.meta) {
    if (!wartosc) continue;
    const znacznik = `<meta ${atrybut}="${klucz}" content="${ucieczka(wartosc)}" />`;
    wynik = ustawZnacznik(wynik, metaRegex(atrybut, klucz), znacznik, `<meta ${atrybut}="${klucz}" content="${ucieczka(wartosc)}" ${ZNACZNIK}="1" />`);
  }
  const kanoniczny = /<link\s[^>]*?rel="canonical"[^>]*>/i;
  if (glowa.kanoniczny) {
    const znacznik = `<link rel="canonical" href="${ucieczka(glowa.kanoniczny)}" />`;
    wynik = ustawZnacznik(wynik, kanoniczny, znacznik, `<link rel="canonical" href="${ucieczka(glowa.kanoniczny)}" ${ZNACZNIK}="1" />`);
  } else {
    wynik = wynik.replace(kanoniczny, "");
  }
  if (glowa.daneStrukturalne) {
    const json = glowa.daneStrukturalne.split("<").join("\\u003c");
    wynik = wynik.replace(
      "</head>",
      () => `    <script type="application/ld+json" ${ZNACZNIK}="1">${json}</script>\n  </head>`,
    );
  }
  return wynik;
}

/** React wynosi na początek wyniku podpowiedzi ładowania obrazów (`<link rel="preload" as="image">`);
 * w dokumencie jest ich miejsce w `<head>`, a nie w `#root`. */
export function wydzielPreloady(html: string): { html: string; preloady: string[] } {
  const poczatek = /^(?:<link rel="preload"[^>]*>)+/.exec(html);
  if (!poczatek) return { html, preloady: [] };
  return { html: html.slice(poczatek[0].length), preloady: poczatek[0].match(/<link rel="preload"[^>]*>/g) ?? [] };
}

/** Składa dokument strony z powłoki `dist/index.html`, wyrenderowanej treści i danych początkowych. */
export function zlozDokument(powloka: string, dane: DaneDokumentu): string {
  if (!powloka.includes('<div id="root"></div>')) {
    throw new Error('Powłoka nie zawiera pustego <div id="root"></div>');
  }
  const { html, preloady } = wydzielPreloady(dane.html);
  let wynik = powloka.replace('<div id="root"></div>', () => `<div id="root">${html}</div>`);
  if (preloady.length) {
    wynik = wynik.replace("</head>", () => `    ${preloady.join("\n    ")}\n  </head>`);
  }
  // Komunikat „potrzebuje JavaScriptu” dotyczył pustej powłoki; strona z prerenderu jest czytelna bez skryptu.
  wynik = wynik.replace(/\s*<noscript>[\s\S]*?<\/noscript>/i, "");
  // Znacznik na korzeniu dokumentu: arkusz wyłącza wtedy animacje wjazdu (strona stoi w stanie końcowym).
  wynik = wynik.replace(/<html\b/i, '<html data-prerender="1"');
  const skrypt = /<script\s+type="module"/i;
  wynik = skrypt.test(wynik)
    ? wynik.replace(skrypt, (dopasowanie) => `${dane.daneStart}\n    ${dopasowanie}`)
    : wynik.replace("</body>", () => `    ${dane.daneStart}\n  </body>`);
  return dane.glowa ? zastosujGlowe(wynik, dane.glowa) : wynik;
}

export interface WpisWykazu {
  file: string;
  css?: string[];
  imports?: string[];
  dynamicImports?: string[];
  src?: string;
}

/**
 * Arkusze kawałka wejściowego strony (`src/landing/landing.tsx`, `src/portal/portal.tsx`): jego własne
 * i kawałków importowanych statycznie; z `zLeniwymi` także kawałków, które kawałek ładuje leniwie na
 * pierwszym poziomie (strony portalu). Bez nich pierwszy rysunek z prerenderu nie miałby stylów strony,
 * dopóki skrypt nie dociągnie kawałka.
 */
export function arkuszeKawalka(wykaz: Record<string, WpisWykazu>, zrodlo: string, zLeniwymi = false): string[] {
  const wynik: string[] = [];
  const odwiedzone = new Set<string>();
  const wejdz = (klucz: string, poziomLeniwy: boolean) => {
    if (odwiedzone.has(klucz) || !wykaz[klucz]) return;
    odwiedzone.add(klucz);
    for (const arkusz of wykaz[klucz].css ?? []) if (!wynik.includes(arkusz)) wynik.push(arkusz);
    for (const inny of wykaz[klucz].imports ?? []) wejdz(inny, poziomLeniwy);
    if (poziomLeniwy) for (const inny of wykaz[klucz].dynamicImports ?? []) wejdz(inny, false);
  };
  wejdz(zrodlo, zLeniwymi);
  return wynik;
}

/** Dopisuje arkusze na końcu `<head>` (po arkuszu powłoki: kolejność kaskady jak przy leniwym ładowaniu). */
export function dolaczArkusze(dokument: string, arkusze: string[]): string {
  const brakujace = arkusze.filter((arkusz) => !dokument.includes(`href="/${arkusz}"`));
  if (!brakujace.length) return dokument;
  const linki = brakujace.map((arkusz) => `<link rel="stylesheet" crossorigin href="/${arkusz}">`).join("\n    ");
  return dokument.replace("</head>", () => `    ${linki}\n  </head>`);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
