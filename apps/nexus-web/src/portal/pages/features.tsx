// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/features.tsx
// Responsibility:   Implements features.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Funkcje: pełny wykaz możliwości pogrupowany według obszaru pracy.

import { okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { FUNKCJONALNOSCI } from "../content";
import { sciezka } from "../routes";
import { NaglowekStrony, OdsylaczPrzycisk, Sekcja } from "../ui";
import { BlokMedium, Karta, SiatkaKart, Wezwanie } from "../../website";
import { petlaStanu } from "../okladki";
import type { IdStanu } from "../../motion";
import { ADRES_ZALOZENIA_KONTA } from "../../account-home";

/** Hasło i pętla stanu aplikacji dla każdej grupy funkcji. */
const GRUPY: Record<string, { tytul: string; petla: IdStanu }> = {
  Rozmowa: { tytul: "Mówisz, piszesz, wracasz do wątku", petla: "czytanie" },
  Dokumenty: { tytul: "Porządek w papierach bez wysiłku", petla: "ocr" },
  Biuro: { tytul: "Poczta, kalendarz i pliki pod ręką", petla: "automatyzacja" },
  "Obraz i dźwięk": { tytul: "Zdjęcia, grafika i nagrania bez programów", petla: "odnawianie" },
  "Wiedza i badania": { tytul: "Odpowiedzi ze źródłem", petla: "wiedza" },
  Wytwarzanie: { tytul: "Strony i aplikacje z opisu", petla: "sukces" },
  "Urządzenia": { tytul: "Na komputerze i w telefonie", petla: "polaczenie" },
};

const OPIS =
  "Pełny wykaz tego, co Nexus robi po zalogowaniu – w siedmiu obszarach pracy. Zadanie zlecasz jednym zdaniem, a Nexus dobiera, czym je wykonać.";

export function Funkcje() {
  usePozycjonowanie({
    ...seoStrony("/portal/funkcje"),
    sciezka: sciezka("funkcje"),
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: "Funkcje", sciezka: sciezka("funkcje") },
    ]),
  });

  const grupy = [...new Set(FUNKCJONALNOSCI.map((funkcja) => funkcja.grupa))];
  return (
    <>
      <NaglowekStrony
        okruszki={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: "Funkcje", sciezka: sciezka("funkcje") },
        ]}
        nad="Funkcje"
        tytul="Wszystko, czego potrzebujesz, w jednym oknie"
        opis={OPIS}
      />
      {grupy.map((grupa, indeks) => {
        const opis = GRUPY[grupa];
        return (
          <Sekcja key={grupa} nad={`${String(indeks + 1).padStart(2, "0")} · ${grupa}`} tytul={opis?.tytul ?? grupa} identyfikator={`grupa-${indeks}`}>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
              <div className="lg:sticky lg:top-24">
                <BlokMedium zrodla={opis ? petlaStanu(opis.petla) : null} opis={`Nagranie: ${grupa} w aplikacji`} />
              </div>
              <SiatkaKart kolumny={2}>
                {FUNKCJONALNOSCI.filter((funkcja) => funkcja.grupa === grupa).map((funkcja) => (
                  <Karta key={funkcja.nazwa} tytul={funkcja.nazwa} opis={funkcja.opis} />
                ))}
              </SiatkaKart>
            </div>
          </Sekcja>
        );
      })}
      <Wezwanie
        tytul="Zleć pierwsze zadanie jeszcze dziś"
        opis="Przepisz skan, spisz nagranie albo zaprojektuj logo. Gotowy plik dostaniesz w tej samej rozmowie – wystarczy konto Nexus Home."
      >
        <OdsylaczPrzycisk adres={ADRES_ZALOZENIA_KONTA}>Załóż konto</OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={sciezka("dokumentacja")} wariant="drugorzedny">
          Szczegóły w dokumentacji
        </OdsylaczPrzycisk>
      </Wezwanie>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
