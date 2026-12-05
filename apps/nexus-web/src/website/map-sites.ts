// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/map-sites.ts
// Responsibility:   Implements map-sites.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Mapa witryny: jedno źródło odsyłaczy paska, menu na telefonie, stopki i strony 404
// dla strony produktu i portalu. Adresy portalu idą z trasownika (`portal/routes.ts`),
// więc zmiana ścieżki nie zostawia martwego odsyłacza w żadnym z tych miejsc.

import { ADRES_ZALOZENIA_KONTA, adresPaneluKonta, DOKUMENTY_PLATFORMY } from "../account-home";
import { sciezka } from "../portal/routes";

export interface Odsylacz {
  etykieta: string;
  adres: string;
}

/** Gdzie stoi pasek albo stopka: kotwice strony produktu działają w miejscu tylko na niej samej. */
export type Miejsce = "produkt" | "portal";

/** Kotwica sekcji strony produktu: w miejscu na niej samej, z każdej innej strony przez „/”. */
export function kotwica(id: string, miejsce: Miejsce): string {
  return miejsce === "produkt" ? `#${id}` : `/#${id}`;
}

/** Sekcje strony produktu w pasku: kolejność jak na stronie. */
export const SEKCJE_PRODUKTU = [
  { id: "przyklady", etykieta: "Przykłady" },
  { id: "funkcje", etykieta: "Funkcje" },
  { id: "jak-dziala", etykieta: "Jak działa" },
  { id: "prywatnosc", etykieta: "Prywatność" },
  { id: "instalacja", etykieta: "Instalacja" },
  { id: "cennik", etykieta: "Cennik" },
  { id: "pytania", etykieta: "Pytania" },
];

/** Strony portalu w pasku. */
export const STRONY_PORTALU: Odsylacz[] = [
  { etykieta: "Oferta", adres: sciezka("oferta") },
  { etykieta: "Funkcje", adres: sciezka("funkcje") },
  { etykieta: "Zastosowania", adres: sciezka("zastosowania") },
  { etykieta: "Narzędzia", adres: sciezka("narzedzia") },
  { etykieta: "Cennik", adres: sciezka("cennik") },
];

/** Materiały – w pasku portalu pod jednym rozwijanym przyciskiem. */
export const MATERIALY: Odsylacz[] = [
  { etykieta: "Dokumentacja", adres: sciezka("dokumentacja") },
  { etykieta: "Blog", adres: sciezka("blog") },
  { etykieta: "Centrum wiedzy", adres: sciezka("wiedza") },
  { etykieta: "Szukaj", adres: sciezka("szukaj") },
];

/** Dokumenty, do których gość musi trafić z każdej strony (RODO, art. 13) — wspólne dla platformy, w Nexus Home. */
export const ODSYLACZE_PRAWNE: Odsylacz[] = [
  { etykieta: "Polityka prywatności", adres: DOKUMENTY_PLATFORMY.prywatnosc },
  { etykieta: "Regulamin", adres: DOKUMENTY_PLATFORMY.regulamin },
  { etykieta: "Pliki cookie", adres: DOKUMENTY_PLATFORMY.cookies },
];

/** Kolumny stopki – te same na każdej stronie witryny i na stronie 404. */
export function kolumnyStopki(miejsce: Miejsce): { tytul: string; pozycje: Odsylacz[] }[] {
  return [
    {
      tytul: "Produkt",
      pozycje: [
        { etykieta: "Przykłady", adres: kotwica("przyklady", miejsce) },
        { etykieta: "Funkcje", adres: sciezka("funkcje") },
        { etykieta: "Jak działa", adres: kotwica("jak-dziala", miejsce) },
        { etykieta: "Zastosowania", adres: sciezka("zastosowania") },
        { etykieta: "Narzędzia", adres: sciezka("narzedzia") },
        { etykieta: "Instalacja", adres: kotwica("instalacja", miejsce) },
      ],
    },
    {
      tytul: "Plany i konto",
      pozycje: [
        { etykieta: "Cennik", adres: sciezka("cennik") },
        { etykieta: "Oferta", adres: sciezka("oferta") },
        { etykieta: "Konto", adres: adresPaneluKonta() },
        { etykieta: "Załóż konto", adres: ADRES_ZALOZENIA_KONTA },
        { etykieta: "Pytania", adres: kotwica("pytania", miejsce) },
      ],
    },
    {
      tytul: "Materiały",
      pozycje: [
        { etykieta: "Portal", adres: sciezka("glowna") },
        { etykieta: "Dokumentacja", adres: sciezka("dokumentacja") },
        { etykieta: "Centrum wiedzy", adres: sciezka("wiedza") },
        { etykieta: "Blog", adres: sciezka("blog") },
        { etykieta: "O Danaco Nexus", adres: sciezka("strona", "o-danaco-nexus") },
        { etykieta: "Szukaj", adres: sciezka("szukaj") },
      ],
    },
    {
      tytul: "Firma",
      pozycje: [
        { etykieta: "Danaco Group", adres: "https://danaco-group.pl" },
        { etykieta: "Kontakt", adres: DOKUMENTY_PLATFORMY.kontakt },
        { etykieta: "Pomoc", adres: "mailto:support@danaco-nexus.pl" },
        { etykieta: "Kanał Atom", adres: "/portal/atom.xml" },
        { etykieta: "Mapa witryny", adres: "/sitemap.xml" },
      ],
    },
  ];
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
