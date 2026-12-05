// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/okladki.ts
// Responsibility:   Implements okladki.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okładki i pętle stron portalu: oferta, listy materiałów i artykuły dostają obraz z pakietu
// kampanii albo nagranie stanu aplikacji (plan spójności witryny, rozdz. 4.2).

import { KAMPANIA } from "../media/catalog";
import { zrodlaStanu, type IdStanu } from "../motion";

export type Temat = "analityka" | "automatyzacja" | "firmy" | "funkcje" | "marka" | "produktywnosc" | "wiedza" | "wyszukiwanie";
export type Kadr = "16x9" | "1x1" | "9x16";

/** Okładka kampanii w danym kadrze; tematy bez kadru 1:1 dostają okładkę 16:9. */
export function okladkaKampanii(temat: Temat, kadr: Kadr = "16x9"): string {
  const id = `nexus-${temat}-${kadr}`;
  const pozycja = KAMPANIA.find((wpis) => wpis.id === id) ?? KAMPANIA.find((wpis) => wpis.id === `nexus-${temat}-16x9`);
  return pozycja?.plakat ?? `/kampania/okladki/nexus-${temat}-16x9.webp`;
}

/** Źródła nagrania kampanii (do bloku medium) albo null, gdy kadru nie ma w pakiecie. */
export function nagranieKampanii(temat: Temat, kadr: Kadr = "16x9"): { mp4?: string; webm?: string } | null {
  return KAMPANIA.find((wpis) => wpis.id === `nexus-${temat}-${kadr}`)?.zrodla ?? null;
}

/** Pętla stanu aplikacji (16:9, bez plakatu). */
export function petlaStanu(id: IdStanu): { mp4?: string; webm?: string } | null {
  return zrodlaStanu(id);
}

/** Pozycja oferty → temat kampanii (nazwy z `OFERTA` w `portal/content.ts`). */
export const TEMAT_OFERTY: Record<string, Temat> = {
  "Koniec z przekładaniem": "produktywnosc",
  "Znak i materiały": "marka",
  "Witryna firmy": "firmy",
  "Spotkania i zdjęcia": "produktywnosc",
  "Dokumenty w obcym języku": "analityka",
  "Twój komputer": "automatyzacja",
  "Stos skanów": "analityka",
  "Materiał do decyzji": "wiedza",
};

/** Znacznik materiału → temat okładki. Pierwszy znany znacznik wygrywa. */
const TEMAT_ZNACZNIKA: Record<string, Temat> = {
  ocr: "analityka",
  skany: "analityka",
  faktury: "analityka",
  "tłumaczenie": "analityka",
  dokumenty: "analityka",
  transkrypcja: "produktywnosc",
  nagrania: "produktywnosc",
  logo: "marka",
  grafika: "marka",
  "strony www": "marka",
  poczta: "automatyzacja",
  kalendarz: "automatyzacja",
  zgody: "automatyzacja",
  agent: "automatyzacja",
  wiedza: "wiedza",
  "agent ai": "wiedza",
  "pojęcia": "wiedza",
  plany: "firmy",
  cennik: "firmy",
  wydanie: "funkcje",
  "urządzenia": "funkcje",
  formaty: "funkcje",
  prywatność: "wyszukiwanie",
};

/** Kolejne tematy dla materiałów bez znanego znacznika – lista nie dostaje ośmiu takich samych okładek. */
const ZAPAS: Temat[] = ["funkcje", "wiedza", "produktywnosc", "automatyzacja", "analityka", "firmy", "marka", "wyszukiwanie"];

export function tematMaterialu(znaczniki: string[], slug = ""): Temat {
  for (const znacznik of znaczniki) {
    const temat = TEMAT_ZNACZNIKA[znacznik.toLocaleLowerCase("pl")];
    if (temat) return temat;
  }
  let suma = 0;
  for (const znak of slug) suma = (suma + znak.charCodeAt(0)) % 997;
  return ZAPAS[suma % ZAPAS.length];
}

/** Strony zastosowań (`/portal/s/<slug>`) z własną pętlą stanu. */
export const PETLA_STRONY: Record<string, IdStanu> = {
  "ocr-skan-na-tekst-i-arkusz": "ocr",
  "transkrypcja-nagran": "transkrypcja",
  "tlumaczenie-pdf-z-zachowaniem-ukladu": "czytanie",
  "odnawianie-zdjec": "odnawianie",
};

/** Strony dokumentacji z własną pętlą stanu. */
export const PETLA_DOKUMENTACJI: Record<string, IdStanu> = {
  "pierwsze-uruchomienie": "pierwsze-uruchomienie",
  "jak-zlecac-zadania": "pusta-rozmowa",
  "pliki-i-chmura": "synchronizacja",
  "urzadzenia-i-zgody": "polaczenie",
  "ustawienia-okna": "widoki",
  "mapa-modulow": "szuflada",
  "poczta-i-kalendarz": "automatyzacja",
  "strony-www": "sukces",
  "praca-glosem": "czytanie",
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
