// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/sources.ts
// Responsibility:   Implements sources.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Źródła plików wspólnego podglądu: rozpoznanie typu oraz adaptery odczytu i zapisu
// (pliki rozmów, Chmura, projekt Kodu, szkic strony).

import { ApiError, apiFetch } from "../../api";
import { downloadUrl as adresChmury } from "../../modules/cloud/api";
import { downloadFileUrl as adresPobraniaKodu } from "../../modules/code/api";

import type { RodzajZrodla, ZrodloPliku } from "../../shell/panels/model";

export type { RodzajZrodla, ZrodloPliku };

/** Ile bajtów tekstu pokazuje podgląd; dłuższy plik jest ucinany (z komunikatem i pobraniem). */
export const LIMIT_TEKSTU = 5 * 1024 * 1024;

export type RodzajPodgladu = "html" | "obraz" | "markdown" | "json" | "tekst" | "pdf" | "audio" | "wideo" | "inny";

/** Języki edytora kodu; `tekst` = bez podświetlania. */
export type JezykKodu =
  | "python"
  | "javascript"
  | "typescript"
  | "json"
  | "markdown"
  | "html"
  | "css"
  | "sql"
  | "yaml"
  | "tekst";

interface WpisTypu {
  rodzaj: RodzajPodgladu;
  jezyk?: JezykKodu;
  mime?: string;
}

const PO_ROZSZERZENIU: Record<string, WpisTypu> = {
  html: { rodzaj: "html", jezyk: "html", mime: "text/html" },
  htm: { rodzaj: "html", jezyk: "html", mime: "text/html" },
  png: { rodzaj: "obraz", mime: "image/png" },
  jpg: { rodzaj: "obraz", mime: "image/jpeg" },
  jpeg: { rodzaj: "obraz", mime: "image/jpeg" },
  gif: { rodzaj: "obraz", mime: "image/gif" },
  webp: { rodzaj: "obraz", mime: "image/webp" },
  avif: { rodzaj: "obraz", mime: "image/avif" },
  bmp: { rodzaj: "obraz", mime: "image/bmp" },
  ico: { rodzaj: "obraz", mime: "image/x-icon" },
  svg: { rodzaj: "obraz", mime: "image/svg+xml" },
  md: { rodzaj: "markdown", jezyk: "markdown", mime: "text/markdown" },
  markdown: { rodzaj: "markdown", jezyk: "markdown", mime: "text/markdown" },
  json: { rodzaj: "json", jezyk: "json", mime: "application/json" },
  txt: { rodzaj: "tekst", jezyk: "tekst", mime: "text/plain" },
  log: { rodzaj: "tekst", jezyk: "tekst", mime: "text/plain" },
  csv: { rodzaj: "tekst", jezyk: "tekst", mime: "text/csv" },
  tsv: { rodzaj: "tekst", jezyk: "tekst", mime: "text/tab-separated-values" },
  ini: { rodzaj: "tekst", jezyk: "tekst" },
  toml: { rodzaj: "tekst", jezyk: "tekst" },
  env: { rodzaj: "tekst", jezyk: "tekst" },
  xml: { rodzaj: "tekst", jezyk: "html", mime: "application/xml" },
  py: { rodzaj: "tekst", jezyk: "python", mime: "text/x-python" },
  js: { rodzaj: "tekst", jezyk: "javascript", mime: "text/javascript" },
  mjs: { rodzaj: "tekst", jezyk: "javascript", mime: "text/javascript" },
  cjs: { rodzaj: "tekst", jezyk: "javascript", mime: "text/javascript" },
  jsx: { rodzaj: "tekst", jezyk: "javascript", mime: "text/javascript" },
  ts: { rodzaj: "tekst", jezyk: "typescript", mime: "text/typescript" },
  tsx: { rodzaj: "tekst", jezyk: "typescript", mime: "text/typescript" },
  css: { rodzaj: "tekst", jezyk: "css", mime: "text/css" },
  sql: { rodzaj: "tekst", jezyk: "sql", mime: "application/sql" },
  yaml: { rodzaj: "tekst", jezyk: "yaml", mime: "application/yaml" },
  yml: { rodzaj: "tekst", jezyk: "yaml", mime: "application/yaml" },
  sh: { rodzaj: "tekst", jezyk: "tekst", mime: "text/x-shellscript" },
  bash: { rodzaj: "tekst", jezyk: "tekst" },
  go: { rodzaj: "tekst", jezyk: "tekst" },
  rs: { rodzaj: "tekst", jezyk: "tekst" },
  java: { rodzaj: "tekst", jezyk: "tekst" },
  c: { rodzaj: "tekst", jezyk: "tekst" },
  h: { rodzaj: "tekst", jezyk: "tekst" },
  cpp: { rodzaj: "tekst", jezyk: "tekst" },
  rb: { rodzaj: "tekst", jezyk: "tekst" },
  php: { rodzaj: "tekst", jezyk: "tekst" },
  pdf: { rodzaj: "pdf", mime: "application/pdf" },
  mp3: { rodzaj: "audio", mime: "audio/mpeg" },
  wav: { rodzaj: "audio", mime: "audio/wav" },
  ogg: { rodzaj: "audio", mime: "audio/ogg" },
  m4a: { rodzaj: "audio", mime: "audio/mp4" },
  mp4: { rodzaj: "wideo", mime: "video/mp4" },
  webm: { rodzaj: "wideo", mime: "video/webm" },
  mov: { rodzaj: "wideo", mime: "video/quicktime" },
};

const PO_MIME: Record<string, WpisTypu> = {
  "text/html": PO_ROZSZERZENIU.html,
  "application/xhtml+xml": PO_ROZSZERZENIU.html,
  "text/markdown": PO_ROZSZERZENIU.md,
  "text/x-markdown": PO_ROZSZERZENIU.md,
  "application/json": PO_ROZSZERZENIU.json,
  "text/json": PO_ROZSZERZENIU.json,
  "application/pdf": PO_ROZSZERZENIU.pdf,
  "text/x-python": PO_ROZSZERZENIU.py,
  "application/x-python-code": PO_ROZSZERZENIU.py,
  "text/javascript": PO_ROZSZERZENIU.js,
  "application/javascript": PO_ROZSZERZENIU.js,
  "text/typescript": PO_ROZSZERZENIU.ts,
  "text/css": PO_ROZSZERZENIU.css,
  "application/sql": PO_ROZSZERZENIU.sql,
  "application/yaml": PO_ROZSZERZENIU.yaml,
  "text/yaml": PO_ROZSZERZENIU.yaml,
  "application/xml": PO_ROZSZERZENIU.xml,
  "text/xml": PO_ROZSZERZENIU.xml,
};

export function rozszerzenie(nazwa: string): string {
  const nazwaPliku = nazwa.split(/[\\/]/).pop() ?? nazwa;
  const kropka = nazwaPliku.lastIndexOf(".");
  return kropka <= 0 ? "" : nazwaPliku.slice(kropka + 1).toLowerCase();
}

function czystyMime(mime: string): string {
  return (mime.split(";")[0] ?? "").trim().toLowerCase();
}

/** Rozpoznaje typ podglądu: najpierw po rozszerzeniu nazwy, potem po typie MIME. */
export function rozpoznajTyp(nazwa: string, mime = ""): { rodzaj: RodzajPodgladu; jezyk: JezykKodu } {
  const zRozszerzenia = PO_ROZSZERZENIU[rozszerzenie(nazwa)];
  if (zRozszerzenia) return { rodzaj: zRozszerzenia.rodzaj, jezyk: zRozszerzenia.jezyk ?? "tekst" };
  const typ = czystyMime(mime);
  const zMime = PO_MIME[typ];
  if (zMime) return { rodzaj: zMime.rodzaj, jezyk: zMime.jezyk ?? "tekst" };
  if (typ.startsWith("image/")) return { rodzaj: "obraz", jezyk: "tekst" };
  if (typ.startsWith("audio/")) return { rodzaj: "audio", jezyk: "tekst" };
  if (typ.startsWith("video/")) return { rodzaj: "wideo", jezyk: "tekst" };
  if (typ.startsWith("text/")) return { rodzaj: "tekst", jezyk: "tekst" };
  return { rodzaj: "inny", jezyk: "tekst" };
}

/** Typ MIME potrzebny do zbudowania adresu obiektu (gdy serwer podaje ogólny typ binarny). */
export function mimeDlaNazwy(nazwa: string, mime: string): string {
  const typ = czystyMime(mime);
  if (typ && typ !== "application/octet-stream") return typ;
  return PO_ROZSZERZENIU[rozszerzenie(nazwa)]?.mime ?? "application/octet-stream";
}

/** Typy tekstowe, które można edytować w oknie (adapter musi też umieć zapisywać). */
export function czyEdytowalny(rodzaj: RodzajPodgladu): boolean {
  return rodzaj === "html" || rodzaj === "markdown" || rodzaj === "json" || rodzaj === "tekst";
}

// ---------------------------------------------------------------------------------------------
// Błędy i pomocnicze odczyty

/** 412: plik zmieniono po wczytaniu; niesie wersję z serwera. */
export class KonfliktWersji extends Error {
  constructor(
    public wersjaSerwera: string,
    public sha256: string,
  ) {
    super("Plik został zmieniony na serwerze od chwili wczytania.");
    this.name = "KonfliktWersji";
  }
}

/** 409: w projekcie trwa praca agenta. */
export class ZajetyProjekt extends Error {
  constructor(message = "W projekcie trwa praca agenta – zapis po jej zakończeniu.") {
    super(message);
    this.name = "ZajetyProjekt";
  }
}

/** Komunikat po polsku dla użytkownika; nie ujawnia szczegółów technicznych. */
export function komunikatBledu(blad: unknown): string {
  if (blad instanceof KonfliktWersji) return blad.message;
  if (blad instanceof ZajetyProjekt) return blad.message;
  if (blad instanceof ApiError) {
    if (blad.status === 0) return "Brak połączenia z serwerem. Sprawdź sieć i spróbuj ponownie.";
    if (blad.status === 401) return "Sesja wygasła. Zaloguj się ponownie.";
    if (blad.status === 403) return "Brak dostępu do tego pliku.";
    if (blad.status === 404) return "Nie znaleziono pliku. Mógł zostać przeniesiony lub usunięty.";
    if (blad.status === 413) return "Plik jest za duży, aby go zapisać.";
    return blad.message || `Nie udało się wykonać operacji (kod ${blad.status}).`;
  }
  return "Brak połączenia z serwerem. Sprawdź sieć i spróbuj ponownie.";
}

async function komunikatOdpowiedzi(odpowiedz: Response): Promise<string> {
  try {
    const dane = await odpowiedz.json();
    if (typeof dane?.detail === "string") return dane.detail;
  } catch {
    /* odpowiedź bez treści JSON */
  }
  return `Błąd serwera (${odpowiedz.status})`;
}

async function pobierzOdpowiedz(url: string, init?: RequestInit): Promise<Response> {
  let odpowiedz: Response;
  try {
    odpowiedz = await apiFetch(url, init);
  } catch (blad) {
    if ((blad as { name?: string })?.name === "AbortError") throw blad;
    throw new ApiError(0, "Brak połączenia z serwerem.");
  }
  if (!odpowiedz.ok) throw new ApiError(odpowiedz.status, await komunikatOdpowiedzi(odpowiedz));
  return odpowiedz;
}

/** Czyta ciało odpowiedzi; przy `limit` zatrzymuje się po tylu bajtach i oznacza wynik jako ucięty. */
async function czytajCialo(odpowiedz: Response, limit?: number): Promise<{ dane: ArrayBuffer; obciety: boolean }> {
  if (limit === undefined || !odpowiedz.body) return { dane: await odpowiedz.arrayBuffer(), obciety: false };
  const czytnik = odpowiedz.body.getReader();
  const kawalki: Uint8Array[] = [];
  let suma = 0;
  let obciety = false;
  for (;;) {
    const { done, value } = await czytnik.read();
    if (done) break;
    suma += value.byteLength;
    kawalki.push(value);
    if (suma > limit) {
      obciety = true;
      await czytnik.cancel().catch(() => undefined);
      break;
    }
  }
  const wynik = new Uint8Array(Math.min(suma, limit));
  let przesuniecie = 0;
  for (const kawalek of kawalki) {
    const reszta = wynik.length - przesuniecie;
    if (reszta <= 0) break;
    wynik.set(kawalek.subarray(0, reszta), przesuniecie);
    przesuniecie += Math.min(kawalek.byteLength, reszta);
  }
  return { dane: wynik.buffer as ArrayBuffer, obciety };
}

/** SHA-256 bajtów (małe litery, szesnastkowo) – wartość nagłówka If-Match. */
export async function sha256Hex(dane: ArrayBuffer | Uint8Array): Promise<string> {
  const podtle = globalThis.crypto?.subtle;
  if (!podtle) throw new Error("Przeglądarka nie udostępnia obliczania skrótów (wymagane bezpieczne połączenie).");
  const bajty = dane instanceof Uint8Array ? dane : new Uint8Array(dane);
  const skrot = await podtle.digest("SHA-256", bajty as BufferSource);
  return Array.from(new Uint8Array(skrot), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function kodujTekst(tekst: string): Uint8Array {
  return new TextEncoder().encode(tekst);
}

/** Dekoduje UTF-8 bez gubienia BOM; `null`, gdy bajty nie są poprawnym UTF-8. */
export function dekodujTekst(dane: ArrayBuffer | Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(dane);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Adaptery

export interface WynikOdczytu {
  dane: ArrayBuffer;
  obciety: boolean;
}

export interface AdapterZrodla {
  /** Całość pliku (bajty). */
  pobierz(sciezka: string, sygnal?: AbortSignal): Promise<ArrayBuffer>;
  /** Początek pliku do `limit` bajtów; `obciety`, gdy plik jest dłuższy. */
  pobierzFragment(sciezka: string, limit: number, sygnal?: AbortSignal): Promise<WynikOdczytu>;
  /** Adres do wyświetlenia (obraz, wideo, audio). */
  adresSurowy(sciezka: string): string;
  /** Adres pobrania z zapisem na dysk. */
  adresPobrania(sciezka: string): string;
  /**
   * Adres do odtwarzania audio i wideo oraz pobrania, gdy sam adres synchroniczny nie wystarcza
   * (szkic strony: adres podglądu z tokenem pobierany z serwera).
   */
  adresBezposredni?(sciezka: string, sygnal?: AbortSignal): Promise<string>;
  /**
   * Adres dokumentu HTML z nagłówkiem CSP po stronie serwera (tylko projekt Kodu). Ramka w piaskownicy
   * nie niesie ciasteczek sesji, więc adres jest podpisany (`GET …/preview-address`); przy błędzie – wyjątek,
   * a podgląd wraca do dokumentu wstawianego przez srcdoc.
   */
  adresHtml?(sciezka: string, sygnal?: AbortSignal): Promise<string>;
  /** Zapis z kontrolą wersji: `sha256` = skrót bajtów wczytanego pliku (If-Match). */
  zapisz?(sciezka: string, tresc: string, sha256: string, sygnal?: AbortSignal): Promise<{ sha256: string }>;
}

const koduj = encodeURIComponent;
const zSegmentami = (sciezka: string) => sciezka.split("/").map(koduj).join("/");

/** Tłumaczy odpowiedź zapisu: 412 → KonfliktWersji, 409 → ZajetyProjekt, inne błędy → ApiError. */
async function odczytajZapis(odpowiedz: Response, zapisane: Uint8Array): Promise<{ sha256: string }> {
  if (odpowiedz.status === 412) {
    let dane: { wersja_serwera?: unknown; sha256?: unknown } = {};
    try {
      dane = await odpowiedz.json();
    } catch {
      /* brak treści – konflikt bez podglądu wersji serwera */
    }
    throw new KonfliktWersji(String(dane.wersja_serwera ?? ""), String(dane.sha256 ?? ""));
  }
  if (odpowiedz.status === 409) throw new ZajetyProjekt();
  if (!odpowiedz.ok) throw new ApiError(odpowiedz.status, await komunikatOdpowiedzi(odpowiedz));
  let sha = "";
  try {
    const dane = await odpowiedz.json();
    if (typeof dane?.sha256 === "string") sha = dane.sha256;
  } catch {
    /* serwer nie zwrócił skrótu – liczymy z wysłanych bajtów */
  }
  return { sha256: sha || (await sha256Hex(zapisane)) };
}

async function wyslijZapis(url: string, init: RequestInit, zapisane: Uint8Array): Promise<{ sha256: string }> {
  let odpowiedz: Response;
  try {
    odpowiedz = await apiFetch(url, init);
  } catch (blad) {
    if ((blad as { name?: string })?.name === "AbortError") throw blad;
    throw new ApiError(0, "Brak połączenia z serwerem.");
  }
  return odczytajZapis(odpowiedz, zapisane);
}

function adapterZAdresow(opcje: {
  adres: (sciezka: string, inline: boolean) => string;
  adresPobrania: (sciezka: string) => string;
  adresHtml?: AdapterZrodla["adresHtml"];
  zapisz?: AdapterZrodla["zapisz"];
}): AdapterZrodla {
  return {
    async pobierz(sciezka, sygnal) {
      return (await czytajCialo(await pobierzOdpowiedz(opcje.adres(sciezka, true), { signal: sygnal }))).dane;
    },
    async pobierzFragment(sciezka, limit, sygnal) {
      return czytajCialo(await pobierzOdpowiedz(opcje.adres(sciezka, true), { signal: sygnal }), limit);
    },
    adresSurowy: (sciezka) => opcje.adres(sciezka, true),
    adresPobrania: opcje.adresPobrania,
    adresHtml: opcje.adresHtml,
    zapisz: opcje.zapisz,
  };
}

/** Pliki rozmów: `kontekst` = id pliku. Zapis: `PUT /api/files/{id}/content` (surowe bajty pliku, If-Match). */
function adapterPlikowRozmow(id: string): AdapterZrodla {
  const baza = `/api/files/${koduj(id)}`;
  return adapterZAdresow({
    adres: () => `${baza}/download?inline=1`,
    adresPobrania: () => `${baza}/download`,
    zapisz: (_sciezka, tresc, sha256, sygnal) => {
      const bajty = kodujTekst(tresc);
      return wyslijZapis(
        `${baza}/content`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/octet-stream", "If-Match": sha256 },
          body: bajty as BodyInit,
          signal: sygnal,
        },
        bajty,
      );
    },
  });
}

/** Chmura: ścieżka pliku w chmurze. Zapis: `PUT /api/cloud/file?path=` (bajty, If-Match). */
function adapterChmury(kontekst: string): AdapterZrodla {
  const sciezkaChmury = (sciezka: string) => sciezka || kontekst;
  return adapterZAdresow({
    adres: (sciezka, inline) => adresChmury(sciezkaChmury(sciezka), inline),
    adresPobrania: (sciezka) => adresChmury(sciezkaChmury(sciezka), false),
    zapisz: (sciezka, tresc, sha256, sygnal) => {
      const bajty = kodujTekst(tresc);
      return wyslijZapis(
        `/api/cloud/file?path=${koduj(sciezkaChmury(sciezka))}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/octet-stream", "If-Match": sha256 },
          body: bajty as BodyInit,
          signal: sygnal,
        },
        bajty,
      );
    },
  });
}

/** Projekt Kodu: `kontekst` = nazwa projektu. Zapis: `PUT /api/kod/projects/{name}/file?sciezka=`. */
function adapterProjektuKodu(nazwa: string): AdapterZrodla {
  const baza = `/api/kod/projects/${koduj(nazwa)}`;
  return adapterZAdresow({
    adres: (sciezka) => adresPobraniaKodu(nazwa, sciezka),
    adresPobrania: (sciezka) => adresPobraniaKodu(nazwa, sciezka),
    adresHtml: async (sciezka, sygnal) => {
      const odpowiedz = await pobierzOdpowiedz(`${baza}/preview-address`, { signal: sygnal });
      const { adres } = (await odpowiedz.json()) as { adres?: string };
      if (!adres) throw new ApiError(0, "Serwer nie podał adresu podglądu.");
      // Adres kończy się kreską (katalog projektu); ścieżki względne w dokumencie działają od niego.
      return adres.replace(/\/?$/, "/") + zSegmentami(sciezka);
    },
    zapisz: (sciezka, tresc, sha256, sygnal) => {
      const bajty = kodujTekst(tresc);
      return wyslijZapis(
        `${baza}/file?sciezka=${koduj(sciezka)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json", "If-Match": sha256 },
          body: JSON.stringify({ tresc }),
          signal: sygnal,
        },
        bajty,
      );
    },
  });
}

/**
 * Szkic strony: `kontekst` = id strony. Pliki (tekstowe i binarne) czytane są spod adresu podglądu z tokenem
 * (`preview_url` z `GET /api/pages/{id}`): serwer oddaje je z nagłówkami CSP, a punkt `…/pliki/{ścieżka}`
 * zwraca wyłącznie JSON z plikami tekstowymi. Wygasły token (403) jest pobierany ponownie jeden raz. Bez zapisu.
 */
function adapterSzkicuStrony(adres: string): AdapterZrodla {
  const baza = `/api/pages/${koduj(adres)}`;
  let zapamietany: string | null = null;

  const pobierzAdresPodgladu = async (sygnal?: AbortSignal): Promise<string> => {
    const dane = (await (await pobierzOdpowiedz(baza, { signal: sygnal })).json()) as { preview_url?: string };
    if (!dane.preview_url) throw new ApiError(0, "Serwer nie podał adresu podglądu.");
    zapamietany = dane.preview_url.replace(/\/?$/, "/");
    return zapamietany;
  };
  const adresPodgladu = async (sygnal?: AbortSignal, odswiez = false): Promise<string> =>
    !odswiez && zapamietany ? zapamietany : pobierzAdresPodgladu(sygnal);
  /** Adres pliku pod podglądem; do czasu pierwszego odczytu – zapasowy punkt JSON (tylko pliki tekstowe). */
  const adresSynchroniczny = (sciezka: string) =>
    zapamietany ? zapamietany + zSegmentami(sciezka) : `${baza}/files/${zSegmentami(sciezka)}`;

  const otworz = async (sciezka: string, sygnal?: AbortSignal): Promise<Response> => {
    try {
      return await pobierzOdpowiedz((await adresPodgladu(sygnal)) + zSegmentami(sciezka), { signal: sygnal });
    } catch (blad) {
      if (!(blad instanceof ApiError) || blad.status !== 403) throw blad;
      // Token wygasł: jedno ponowienie z nowym adresem.
      return pobierzOdpowiedz((await adresPodgladu(sygnal, true)) + zSegmentami(sciezka), { signal: sygnal });
    }
  };

  return {
    async pobierz(sciezka, sygnal) {
      return (await czytajCialo(await otworz(sciezka, sygnal))).dane;
    },
    async pobierzFragment(sciezka, limit, sygnal) {
      return czytajCialo(await otworz(sciezka, sygnal), limit);
    },
    adresSurowy: adresSynchroniczny,
    adresPobrania: adresSynchroniczny,
    adresBezposredni: async (sciezka, sygnal) => (await adresPodgladu(sygnal, true)) + zSegmentami(sciezka),
    // Ramka pod adresem serwera (nie srcdoc): ścieżki względne do CSS i obrazów strony działają.
    adresHtml: async (sciezka, sygnal) => (await adresPodgladu(sygnal, true)) + zSegmentami(sciezka),
  };
}

export function adapterZrodla(zrodlo: ZrodloPliku): AdapterZrodla {
  switch (zrodlo.rodzaj) {
    case "plikiRozmow":
      return adapterPlikowRozmow(zrodlo.kontekst);
    case "chmura":
      return adapterChmury(zrodlo.kontekst);
    case "projektKodu":
      return adapterProjektuKodu(zrodlo.kontekst);
    case "szkicStrony":
      return adapterSzkicuStrony(zrodlo.kontekst);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
