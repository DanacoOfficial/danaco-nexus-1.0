// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/context-panels.tsx
// Responsibility:   Implements context-panels.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Kontrakt otwierania zawartości w panelach okna roboczego.
//
// Dostawcę (`DostawcaPaneli`) montuje powłoka (Workspace) nad oboma panelami. Karty plików,
// kroki rozmowy, drzewo projektu Kodu i edytor stron wołają `useOtwieraniePaneli()`; poza oknem
// roboczym (kompaktowy panel, moduły twórcze, testy bez powłoki) hak zwraca null i komponent
// wybiera zachowanie zastępcze, np. okno podglądu.

import { createContext, useContext } from "react";
import type { FileInfo } from "../../api";
import type { ZawartoscPanelu, ZrodloPliku } from "./model";

/** Obraz dołączany do rozmowy razem z tekstem (zrzut podglądu, wycinek elementu). */
export interface ZalacznikDoRozmowy {
  nazwa: string;
  mime: string;
  blob: Blob;
}

export interface OtwieraniePaneli {
  /**
   * Otwiera zawartość w drugim panelu; gdy drugi panel już jest, podmienia jego zawartość,
   * chyba że jest przypięta (wtedy podmienia panel aktywny). Poniżej 1024 px – jako karta.
   */
  otworzObok: (zawartosc: ZawartoscPanelu) => void;
  /** Podmienia zawartość panelu aktywnego. */
  otworzTutaj: (zawartosc: ZawartoscPanelu) => void;
  /**
   * Wstawia tekst (fragment pliku, element strony) do pola wiadomości rozmowy w panelu aktywnym albo sąsiednim.
   * Trzeci parametr (opcjonalny) to obraz, np. zrzut podglądu: powłoka wgrywa go jako plik rozmowy
   * i dodaje kartę pliku do pola wiadomości.
   */
  dolaczDoRozmowy: (tekst: string, zrodlo?: ZrodloPliku, zalacznik?: ZalacznikDoRozmowy) => void;
  /** Pliki-wyniki rozmowy z panelu rozmowy, w kolejności pojawienia się (strzałki podglądu – 7.7). */
  wynikiRozmowy: FileInfo[];
  /** Zawartość otwartych paneli; pozwala hostowi sprawdzić, czy otwarty przez niego panel nadal jest w oknie. */
  otwartePanele?: ZawartoscPanelu[];
}

const Kontekst = createContext<OtwieraniePaneli | null>(null);

export const DostawcaPaneli = Kontekst.Provider;

/** null poza oknem roboczym – wtedy komponent używa zachowania zastępczego. */
export function useOtwieraniePaneli(): OtwieraniePaneli | null {
  return useContext(Kontekst);
}

/** Zawartość panelu „plik” dla pliku rozmowy (karta pliku, wynik zadania). */
export function zawartoscPlikuRozmowy(plik: FileInfo): ZawartoscPanelu {
  return {
    rodzaj: "plik",
    zrodlo: { rodzaj: "plikiRozmow", kontekst: plik.id },
    sciezka: plik.name,
    nazwa: plik.name,
    mime: plik.mime,
  };
}

/**
 * Adres panelu „podglad-www”: ścieżka strony własnej (np. `/api/strony/…/podglad/…`,
 * `/api/kod/podglad/…`) otwiera podgląd z inspekcją (PodgladWww), a adres z przedrostkiem
 * `na-zywo:` – przeglądarkę agenta na żywo (PrzegladarkaNaZywo); po przedrostku może stać
 * adres strony do otwarcia, pusty = bieżąca sesja przeglądarki konta.
 */
export const PRZEDROSTEK_NA_ZYWO = "na-zywo:";

export function adresNaZywo(adresStrony = ""): string {
  return `${PRZEDROSTEK_NA_ZYWO}${adresStrony}`;
}

export function czyNaZywo(adres: string): boolean {
  return adres.startsWith(PRZEDROSTEK_NA_ZYWO);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
