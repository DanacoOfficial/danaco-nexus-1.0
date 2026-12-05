// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/commands.ts
// Responsibility:   Implements commands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Polecenia palety (Ctrl K): jedna tablica opisuje wszystko, co paleta potrafi poza przejściem do modułu
// i rozmowy. Nowe polecenie to nowy wpis w `POLECENIA_PALETY` i, gdy trzeba, nowa akcja w `AkcjePalety`;
// żadnego skrótu klawiszowego nie pokazujemy bez obsługi.

import type { ComponentType } from "react";
import { FileIcon, LogoutIcon, SunIcon } from "../components/icons";
import { ChatIcon, LayoutIcon, SplitIcon, TerminalIcon } from "./icons";

/** Działania, które powłoka udostępnia paletę. */
export interface AkcjePalety {
  nowaRozmowa: () => void;
  zmienMotyw: () => void;
  wyloguj: () => void;
  otworzModul: (id: string) => void;
  nowyKatalog: (nazwa: string) => void;
  nowaStrona: (nazwa: string) => void;
  /** Dzieli okno na dwa panele (nowa rozmowa obok); brak = okno nie ma paneli i polecenia nie ma na liście. */
  podzielOkno?: () => void;
  /** Otwiera terminal w drugim panelu; brak = polecenia nie ma na liście. */
  otworzTerminal?: () => void;
}

/** Skrót obsługiwany przez powłokę okna: podział okna (Ctrl+\). */
export const SKROT_PODZIALU_OKNA = ["Ctrl", "\\"];

export interface PolecenieDefinicja {
  id: string;
  label: string;
  description?: string;
  ikona: ComponentType<{ size?: number }>;
  /** Skrót klawiszowy pokazany przy poleceniu; tylko taki, który powłoka obsługuje. */
  skrot?: string[];
  /** Akcja powłoki, bez której polecenie nie ma sensu (paleta poza oknem z panelami jej nie ma). */
  wymaga?: keyof AkcjePalety;
  /** Wykonanie polecenia; brak = polecenie tylko podpowiada wpis (`wpisz`). */
  uruchom?: (akcje: AkcjePalety) => void;
  /** Tekst wstawiany do pola, gdy polecenie wymaga nazwy; paleta zostaje otwarta. */
  wpisz?: string;
  /** Po wpisaniu „<przedrostek> <nazwa>” pojawia się pozycja wykonująca polecenie z tą nazwą. */
  zNazwa?: { przedrostek: string; etykieta: (nazwa: string) => string; uruchom: (akcje: AkcjePalety, nazwa: string) => void };
}

export const POLECENIA_PALETY: PolecenieDefinicja[] = [
  {
    id: "nowa-rozmowa",
    label: "Nowa rozmowa",
    ikona: ChatIcon,
    uruchom: (akcje) => akcje.nowaRozmowa(),
  },
  {
    id: "motyw",
    label: "Zmień motyw",
    description: "Ciemny, jasny, zgodny z systemem",
    ikona: SunIcon,
    uruchom: (akcje) => akcje.zmienMotyw(),
  },
  {
    id: "nowy-katalog",
    label: "Nowy katalog",
    description: "Wpisz nazwę i zatwierdź – katalog powstanie w Plikach",
    ikona: FileIcon,
    wpisz: "Nowy katalog ",
    zNazwa: {
      przedrostek: "nowy katalog",
      etykieta: (nazwa) => `Utwórz katalog „${nazwa}”`,
      uruchom: (akcje, nazwa) => akcje.nowyKatalog(nazwa),
    },
  },
  {
    id: "nowa-strona",
    label: "Nowa strona",
    description: "Wpisz nazwę i zatwierdź – strona powstanie w module Strony",
    ikona: LayoutIcon,
    wpisz: "Nowa strona ",
    zNazwa: {
      przedrostek: "nowa strona",
      etykieta: (nazwa) => `Utwórz stronę „${nazwa}”`,
      uruchom: (akcje, nazwa) => akcje.nowaStrona(nazwa),
    },
  },
  {
    id: "wyloguj",
    label: "Wyloguj",
    description: "Zakończ sesję na tym urządzeniu",
    ikona: LogoutIcon,
    uruchom: (akcje) => akcje.wyloguj(),
  },
  {
    id: "podziel-okno",
    label: "Podziel okno",
    description: "Druga rozmowa obok, każda z własnym polem i zadaniem",
    ikona: SplitIcon,
    skrot: SKROT_PODZIALU_OKNA,
    wymaga: "podzielOkno",
    uruchom: (akcje) => akcje.podzielOkno?.(),
  },
  {
    id: "terminal",
    label: "Terminal",
    description: "Powłoka w drugim panelu okna",
    ikona: TerminalIcon,
    wymaga: "otworzTerminal",
    uruchom: (akcje) => akcje.otworzTerminal?.(),
  },
];

/** Tekst bez wielkości liter i znaków diakrytycznych – do porównań w palecie. */
export function normalizuj(tekst: string): string {
  return tekst
    .toLocaleLowerCase("pl-PL")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ł/g, "l");
}

/**
 * Ranga dopasowania: zgodność etykiety wygrywa ze zgodnością opisu.
 * 0 – etykieta zaczyna się od zapytania, 1 – etykieta je zawiera, 2 – tylko opis; `null` – brak dopasowania.
 */
export function rangaDopasowania(etykieta: string, opis: string | undefined, zapytanie: string): number | null {
  const igla = normalizuj(zapytanie.trim());
  if (!igla) return 0;
  const nazwa = normalizuj(etykieta);
  if (nazwa.startsWith(igla)) return 0;
  if (nazwa.includes(igla)) return 1;
  if (opis && normalizuj(opis).includes(igla)) return 2;
  return null;
}

/** Zawęża i porządkuje listę według rangi (stabilnie: przy równej randze zostaje kolejność wejściowa). */
export function filtrujWgRangi<T extends { label: string; description?: string }>(pozycje: T[], zapytanie: string): T[] {
  return pozycje
    .map((pozycja, indeks) => ({ pozycja, indeks, ranga: rangaDopasowania(pozycja.label, pozycja.description, zapytanie) }))
    .filter((wpis): wpis is { pozycja: T; indeks: number; ranga: number } => wpis.ranga !== null)
    .sort((a, b) => a.ranga - b.ranga || a.indeks - b.indeks)
    .map((wpis) => wpis.pozycja);
}

/** Nazwa po przedrostku polecenia („nowy katalog Faktury” → „Faktury”); pusta, gdy zapytanie nie pasuje. */
export function nazwaPoPrzedrostku(zapytanie: string, przedrostek: string): string {
  const tekst = zapytanie.trim();
  if (!normalizuj(tekst).startsWith(normalizuj(przedrostek))) return "";
  const reszta = tekst.slice(przedrostek.length);
  return reszta.startsWith(" ") ? reszta.trim() : "";
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
