// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/sorting.ts
// Responsibility:   Implements sorting.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Sortowanie i opis rodzaju plików w przeglądarce plików.

import type { PlikPrzestrzeni } from "./api";

export type KluczSortowania = "nazwa" | "data" | "rozmiar" | "rodzaj";

export interface Sortowanie {
  klucz: KluczSortowania;
  malejaco: boolean;
}

export const DOMYSLNE_SORTOWANIE: Sortowanie = { klucz: "data", malejaco: true };

export const KLUCZE_SORTOWANIA: { id: KluczSortowania; etykieta: string }[] = [
  { id: "nazwa", etykieta: "Nazwa" },
  { id: "data", etykieta: "Data" },
  { id: "rozmiar", etykieta: "Rozmiar" },
  { id: "rodzaj", etykieta: "Rodzaj" },
];

/** Nazwa pokazywana użytkownikowi: własna (`tytul`) albo nazwa pliku. */
export const nazwaPliku = (plik: PlikPrzestrzeni): string => plik.tytul || plik.name;

/** Rodzaj po polsku, z typu nośnika. */
export function rodzajPliku(mime: string): string {
  const typ = mime.split(";")[0].trim().toLowerCase();
  if (typ.startsWith("image/")) return "Obraz";
  if (typ.startsWith("video/")) return "Nagranie wideo";
  if (typ.startsWith("audio/")) return "Nagranie dźwiękowe";
  if (typ === "application/pdf") return "Dokument PDF";
  if (typ.startsWith("text/") || typ === "application/json") return "Tekst";
  if (/zip|tar|gzip|rar|7z/.test(typ)) return "Archiwum";
  return "Plik";
}

const porownajNazwy = (a: string, b: string) => a.localeCompare(b, "pl", { numeric: true, sensitivity: "base" });

/** Nowa lista w zadanym porządku; przy remisie rozstrzyga nazwa, żeby układ był stały. */
export function sortuj(pliki: PlikPrzestrzeni[], { klucz, malejaco }: Sortowanie): PlikPrzestrzeni[] {
  const znak = malejaco ? -1 : 1;
  const wartosc = (a: PlikPrzestrzeni, b: PlikPrzestrzeni): number => {
    switch (klucz) {
      case "nazwa":
        return porownajNazwy(nazwaPliku(a), nazwaPliku(b));
      case "data":
        return Date.parse(a.created_at) - Date.parse(b.created_at);
      case "rozmiar":
        return a.size - b.size;
      case "rodzaj":
        return porownajNazwy(rodzajPliku(a.mime), rodzajPliku(b.mime));
    }
  };
  return [...pliki].sort((a, b) => znak * wartosc(a, b) || porownajNazwy(nazwaPliku(a), nazwaPliku(b)));
}

/** Zakres indeksów zaznaczenia od `od` do `do` włącznie (Shift+klik, Shift+strzałka). */
export function zakres<T>(lista: T[], od: number, doIndeksu: number): T[] {
  const [a, b] = od <= doIndeksu ? [od, doIndeksu] : [doIndeksu, od];
  return lista.slice(Math.max(0, a), b + 1);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
