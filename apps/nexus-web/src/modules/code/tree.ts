// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/tree.ts
// Responsibility:   Implements tree.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Czyste funkcje drzewa plików Kodu: spłaszczenie widocznych wierszy, ścieżki, nazwy i znaczniki git.

import { changeLabel, type GitChange, type TreeEntry } from "./api";

export interface WierszDrzewa {
  wpis: TreeEntry;
  /** Głębokość od zera (korzeń projektu). */
  poziom: number;
  /** Liczba rodzeństwa i pozycja wśród niego (aria-setsize, aria-posinset). */
  rozmiar: number;
  pozycja: number;
}

/** Widoczne wiersze: katalogi rozwinięte pokazują swoją zawartość zaraz po sobie. */
export function wierszeDrzewa(wpisy: Record<string, TreeEntry[]>, otwarte: ReadonlySet<string>): WierszDrzewa[] {
  const wynik: WierszDrzewa[] = [];
  const dodaj = (katalog: string, poziom: number) => {
    const lista = wpisy[katalog] ?? [];
    lista.forEach((wpis, indeks) => {
      wynik.push({ wpis, poziom, rozmiar: lista.length, pozycja: indeks + 1 });
      if (wpis.type === "dir" && otwarte.has(wpis.path)) dodaj(wpis.path, poziom + 1);
    });
  };
  dodaj("", 0);
  return wynik;
}

export const nazwaWpisu = (sciezka: string): string => sciezka.split("/").pop() ?? sciezka;

export const rodzicSciezki = (sciezka: string): string => (sciezka.includes("/") ? sciezka.slice(0, sciezka.lastIndexOf("/")) : "");

export const polaczSciezke = (katalog: string, nazwa: string): string => (katalog ? `${katalog}/${nazwa}` : nazwa);

/** Katalogi nadrzędne ścieżki, od najwyższego (bez korzenia). */
export function przodkowie(sciezka: string): string[] {
  const czesci = sciezka.split("/").slice(0, -1);
  return czesci.map((_, indeks) => czesci.slice(0, indeks + 1).join("/"));
}

/** Komunikat o niepoprawnej nazwie pliku lub katalogu albo pusty tekst (reguły serwera: bez ukośników i „.git”). */
export function bladNazwyWpisu(nazwa: string): string {
  if (!nazwa.trim()) return "Podaj nazwę.";
  if (/[\\/]/.test(nazwa)) return "Nazwa nie może zawierać ukośników.";
  if (nazwa === "." || nazwa === "..") return "Ta nazwa jest niedozwolona.";
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(nazwa)) return "Nazwa zawiera niedozwolone znaki.";
  if (nazwa.length > 255) return "Nazwa może mieć najwyżej 255 znaków.";
  if (nazwa.toLowerCase() === ".git") return "Ta nazwa jest zastrzeżona.";
  return "";
}

export type TonZnacznika = "add" | "del" | "mod";

export interface ZnacznikGit {
  litera: string;
  opis: string;
  ton: TonZnacznika;
}

const LITERY: Record<string, string> = { nowy: "N", zmieniony: "Z", usunięty: "U", przeniesiony: "P" };

/** Znaczniki stanu git: dokładne ścieżki plików oraz katalogi zawierające zmiany. */
export function znacznikiGit(zmiany: GitChange[]): {
  plik: (sciezka: string) => ZnacznikGit | null;
  katalog: (sciezka: string) => boolean;
} {
  const pliki = new Map<string, ZnacznikGit>();
  const katalogiNowe: Array<{ prefiks: string; znacznik: ZnacznikGit }> = [];
  const katalogiZmian = new Set<string>();
  for (const zmiana of zmiany) {
    const { label, tone } = changeLabel(zmiana);
    const znacznik: ZnacznikGit = { litera: LITERY[label] ?? "Z", opis: label, ton: tone };
    const sciezka = zmiana.path;
    if (sciezka.endsWith("/")) katalogiNowe.push({ prefiks: sciezka, znacznik });
    else pliki.set(sciezka, znacznik);
    for (const przodek of przodkowie(sciezka.endsWith("/") ? `${sciezka}x` : sciezka)) katalogiZmian.add(przodek);
  }
  return {
    plik: (sciezka) => pliki.get(sciezka) ?? katalogiNowe.find((wpis) => sciezka.startsWith(wpis.prefiks))?.znacznik ?? null,
    katalog: (sciezka) => katalogiZmian.has(sciezka),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
