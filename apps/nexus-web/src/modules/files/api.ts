// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/api.ts
// Responsibility:   Implements api.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klient API przestrzeni plików konta (moduł Pliki).

import { apiFetch, bladOdpowiedzi, bladPolaczenia } from "../../api";
import { zglosSiec } from "../../errors";
import { requestJson, waitForJob, type JobState } from "../_creative/http";
import { call } from "../_office/http";

export interface Katalog {
  id: string;
  parent_id: string | null;
  nazwa: string;
  opis: string;
  rodzaj: "katalog" | "projekt";
  kolor: string;
  przypiety: boolean;
  plikow: number;
  updated_at: string;
}

export interface PlikPrzestrzeni {
  id: string;
  name: string;
  tytul: string;
  mime: string;
  size: number;
  created_at: string;
  katalog_id: string | null;
}

export interface Przestrzen {
  zajete: number;
  limit: number;
  opis_limitu: string;
  plan: string;
}

export interface Zawartosc {
  pliki: PlikPrzestrzeni[];
  przestrzen: Przestrzen;
}

/** Filtry paska nad listą; puste znaczy „wszystko”. */
export type RodzajTresci = "" | "zdjecia" | "dokumenty" | "nagrania" | "archiwa";

export const RODZAJE: { id: RodzajTresci; etykieta: string }[] = [
  { id: "", etykieta: "Wszystko" },
  { id: "zdjecia", etykieta: "Zdjęcia" },
  { id: "dokumenty", etykieta: "Dokumenty" },
  { id: "nagrania", etykieta: "Nagrania" },
  { id: "archiwa", etykieta: "Archiwa" },
];

function zapytanie(parametry: Record<string, string | number | boolean | undefined>): string {
  const pary = Object.entries(parametry).filter(([, wartosc]) => wartosc !== undefined && wartosc !== "");
  if (!pary.length) return "";
  return "?" + new URLSearchParams(pary.map(([klucz, wartosc]) => [klucz, String(wartosc)])).toString();
}

export const plikiApi = {
  katalogi: () => call<Katalog[]>("GET", "/api/storage/directories"),
  utworzKatalog: (dane: { nazwa: string; rodzaj?: string; opis?: string; kolor?: string }) =>
    call<Katalog>("POST", "/api/storage/directories", dane),
  zmienKatalog: (id: string, dane: Partial<Pick<Katalog, "nazwa" | "opis" | "kolor" | "przypiety">>) =>
    call<Katalog>("PATCH", `/api/storage/directories/${id}`, dane),
  usunKatalog: (id: string, zPlikami = false) =>
    call<{ ok: boolean; usuniete_pliki: number }>("DELETE", `/api/storage/directories/${id}${zPlikami ? "?z_plikami=true" : ""}`),
  zawartosc: (parametry: { katalog_id?: string; rodzaj?: RodzajTresci; q?: string; bez_katalogu?: boolean }) =>
    call<Zawartosc>("GET", `/api/storage${zapytanie(parametry)}`),
  /** Metadane jednego pliku konta (404, gdy nie istnieje albo jest cudzy) – dla plików spoza okna listy. */
  opis: (id: string) => call<PlikPrzestrzeni>("GET", `/api/storage/${encodeURIComponent(id)}`),
  przypisz: (pliki: string[], katalog_id: string | null) =>
    call<{ ok: boolean; przeniesione: number }>("POST", "/api/storage/assign", { pliki, katalog_id }),
  zmienTytul: (id: string, tytul: string) => call<PlikPrzestrzeni>("PATCH", `/api/storage/${id}`, { tytul }),
  usun: (id: string) => call<{ ok: boolean }>("DELETE", `/api/storage/${id}`),
  usunPliki: (ids: string[]) => call<{ ok: boolean; usuniete: number }>("POST", "/api/storage/delete", { ids }),
};

/** Adres miniatury; `wersja` (sha256 po zapisie) omija pamięć podręczną przeglądarki. */
export const miniaturaUrl = (id: string, wersja?: string): string =>
  `/api/files/${id}/thumbnail${wersja ? `?v=${wersja.slice(0, 12)}` : ""}`;

export const pobierzUrl = (id: string): string => `/api/files/${id}/download`;

export async function odczytaj(odpowiedz: Response): Promise<Response> {
  zglosSiec(true);
  if (!odpowiedz.ok) {
    throw await bladOdpowiedzi(odpowiedz);
  }
  return odpowiedz;
}

export async function wyslij(url: string, init: RequestInit): Promise<Response> {
  try {
    return await apiFetch(url, init);
  } catch (blad) {
    throw bladPolaczenia(blad);
  }
}

/** Archiwum ZIP z zaznaczonych plików (składa je serwer). */
export async function pobierzZip(ids: string[]): Promise<Blob> {
  const odpowiedz = await wyslij("/api/storage/zip", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  return (await odczytaj(odpowiedz)).blob();
}

/** Wgrywa plik na konto; przy podanym katalogu od razu go tam przypisuje. */
export async function wgrajPlik(plik: File, katalogId: string | null): Promise<PlikPrzestrzeni> {
  const dane = new FormData();
  dane.append("file", plik);
  const odpowiedz = await odczytaj(await wyslij("/api/files", { method: "POST", body: dane }));
  const wyslany = (await odpowiedz.json()) as PlikPrzestrzeni;
  if (katalogId) await plikiApi.przypisz([wyslany.id], katalogId);
  return wyslany;
}

/** Surowe bajty obrazu i ich znacznik (`ETag`) do edycji. */
export async function wczytajObraz(id: string): Promise<{ blob: Blob; etag: string }> {
  const odpowiedz = await odczytaj(await wyslij(`/api/files/${id}/content`, {}));
  return { blob: await odpowiedz.blob(), etag: odpowiedz.headers.get("ETag") ?? "" };
}

/** Zleca usunięcie zamalowanego obszaru (maska PNG jako data URL) i czeka na nowy plik. */
export async function popraw(idPliku: string, maska: string, sygnal?: AbortSignal): Promise<JobState> {
  const zlecenie = await requestJson<JobState>("POST", "/api/images/eraser", { file_id: idPliku, mask: maska }, sygnal);
  return waitForJob("/api/images", zlecenie, () => undefined, sygnal);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
