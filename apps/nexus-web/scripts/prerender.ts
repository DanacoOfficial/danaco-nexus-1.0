// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/scripts/prerender.ts
// Responsibility:   Implements prerender.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Prerender stron witryny i portalu.
//
//   npm run prerender -- --dist dist [--baza http://127.0.0.1:8930] [--sciezka /portal/blog/x ...]
//                        [--wyjscie katalog]
//
// Wymaga zbudowanych: `dist/` (vite build) i `dist-ssr/` (vite build --ssr src/entry-server.tsx
// --outDir dist-ssr). Dla każdego adresu z mapy witryny (14 stron stałych + pozycje treści)
// zapisuje `dist/prerender/<ścieżka>/index.html` – pełny `dist/index.html` z wypełnionym `#root`,
// znacznikami nagłówka strony i danymi początkowymi w `<script type="application/json"
// id="dane-poczatkowe">`. Serwer podaje ten plik zamiast pustej powłoki.
// `--sciezka` można powtarzać; `--wyjscie` (domyślnie `<dist>/prerender`) wskazuje katalog wyniku,
// gdy `dist` jest tylko do odczytu (wydanie na serwerze zapisuje pliki do katalogu danych).
// Każdy plik powstaje przez zapis do pliku tymczasowego i zmianę nazwy: serwer nie odczyta połowy pliku.
// Kod wyjścia: 0 – wszystkie adresy zapisane; 1 – którykolwiek zawiódł.

import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { arkuszeKawalka, dolaczArkusze, sciezkaPliku, sciezkiZMapy, zlozDokument, type WpisWykazu } from "./prerender-lib.ts";

process.env.NODE_ENV = "production";

function argument(nazwa: string, domyslna?: string): string | undefined {
  const indeks = process.argv.indexOf(`--${nazwa}`);
  return indeks >= 0 ? process.argv[indeks + 1] : domyslna;
}

const dist = resolve(argument("dist", "dist") as string);
const ssr = resolve(argument("ssr", "dist-ssr") as string);
const baza = (argument("baza", process.env.PRERENDER_BAZA ?? "http://127.0.0.1:8930") as string).replace(/\/+$/, "");
const wyjscie = resolve(argument("wyjscie", join(dist, "prerender")) as string);
const wskazane = process.argv.flatMap((wartosc, indeks, wszystkie) =>
  wartosc === "--sciezka" && wszystkie[indeks + 1] ? [wszystkie[indeks + 1]] : [],
);

// Komponenty pobierają dane względnymi adresami (`/api/…`); serwer nie ma „strony”, więc
// względne adresy kierujemy na instancję z `--baza`.
const fetchPrzegladarki = globalThis.fetch;
globalThis.fetch = ((wejscie: RequestInfo | URL, opcje?: RequestInit) =>
  fetchPrzegladarki(typeof wejscie === "string" && wejscie.startsWith("/") ? `${baza}${wejscie}` : wejscie, opcje)) as typeof fetch;

/** Wczytuje pakiet serwerowy. DOMPurify (Markdown treści) tworzy instancję przy wczytaniu modułu
 * i potrzebuje wtedy `window`; dają go jsdom, a po wczytaniu wszystkich kawałków okno znika,
 * żeby kod stron widział środowisko serwerowe (`typeof window === "undefined"`). */
async function wczytajPakiet(): Promise<{
  render: (sciezka: string) => Promise<{
    html: string;
    glowa: import("./prerender-lib.ts").Znaczniki | null;
    daneStart: string;
  }>;
  czyPrzeniesiona: (sciezka: string) => boolean;
}> {
  const { JSDOM } = await import("jsdom");
  const okno = new JSDOM("<!doctype html><html><body></body></html>").window;
  const globalne = globalThis as Record<string, unknown>;
  globalne.window = okno;
  globalne.document = okno.document;
  try {
    const pakiet = await import(pathToFileURL(join(ssr, "entry-server.js")).href);
    const kawalki = (await readdir(join(ssr, "assets"))).filter((nazwa) => nazwa.endsWith(".js"));
    for (const nazwa of kawalki) await import(pathToFileURL(join(ssr, "assets", nazwa)).href);
    return pakiet;
  } finally {
    delete globalne.window;
    delete globalne.document;
  }
}

async function adresy(): Promise<string[]> {
  if (wskazane.length) return wskazane;
  const odpowiedz = await fetch("/sitemap.xml");
  if (!odpowiedz.ok) throw new Error(`Mapa witryny niedostępna: HTTP ${odpowiedz.status}`);
  return sciezkiZMapy(await odpowiedz.text());
}

const powloka = await readFile(join(dist, "index.html"), "utf-8");
const wykaz = JSON.parse(await readFile(join(dist, ".vite", "manifest.json"), "utf-8")) as Record<string, WpisWykazu>;
const { render, czyPrzeniesiona } = await wczytajPakiet();
// Strony przeniesione do Nexus Home (dokumenty prawne, konto) mają tylko przekierowanie: mapa witryny
// instancji z danymi może je jeszcze podawać, ale nie powstaje dla nich plik strony.
const lista = (await adresy()).filter((sciezka) => !czyPrzeniesiona(sciezka));

let bledy = 0;
let zapisane = 0;
for (const sciezka of lista) {
  try {
    const wynik = await render(sciezka);
    const zrodlo = sciezka === "/" || sciezka === "/start" ? "src/landing/landing.tsx" : "src/portal/portal.tsx";
    const dokument = dolaczArkusze(
      zlozDokument(powloka, { html: wynik.html, glowa: wynik.glowa, daneStart: wynik.daneStart }),
      arkuszeKawalka(wykaz, zrodlo, zrodlo === "src/portal/portal.tsx"),
    );
    const plik = join(wyjscie, sciezkaPliku(sciezka));
    await mkdir(dirname(plik), { recursive: true });
    const tymczasowy = `${plik}.${process.pid}.tmp`;
    await writeFile(tymczasowy, dokument, "utf-8");
    await rename(tymczasowy, plik);
    zapisane += 1;
    console.log(`prerender: ${sciezka} -> ${plik.slice(wyjscie.length + 1)} (${dokument.length} B)`);
  } catch (blad) {
    bledy += 1;
    console.error(`prerender: BŁĄD ${sciezka}: ${blad instanceof Error ? blad.message : String(blad)}`);
  }
}
console.log(`prerender: zapisano ${zapisane}, błędów ${bledy}, adresów ${lista.length}`);
process.exit(bledy ? 1 : 0);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
