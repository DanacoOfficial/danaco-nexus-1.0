// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/use-esc-stop.ts
// Responsibility:   Implements use-esc-stop.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klawisz Esc zatrzymuje pracującego agenta (DESIGN_SYSTEM, sekcja „Zasady projektowe” — „praca agenta
// jest jawna i przerywalna”), ale wyłącznie w widoku czatu tej rozmowy. Esc użyty do zamknięcia
// menu, listy, edycji nazwy, okna albo palety należy do nich i zadania nie rusza. Przy dwóch rozmowach
// obok siebie Esc zatrzymuje tylko tę, w której jest fokus; bez fokusu – rozmowę panelu aktywnego.

import { useEffect, useRef, type RefObject } from "react";

/** Pole wiadomości: jedyny `textarea`, w którym Esc ma zatrzymywać zadanie. */
export const POLE_WIADOMOSCI = 'textarea[aria-label="Wiadomość do Nexusa"]';

/** Elementy, w których Esc służy do czego innego (zamknięcie, anulowanie edycji). */
const WLASNY_ESC = 'input, textarea, [role="menu"], [role="listbox"], [aria-expanded="true"]';

/**
 * Nasłuch klawisza Esc, aktywny tylko wtedy, gdy trwa bieg w widoku czatu.
 * `obszar` to korzeń widoku rozmowy (treść i pole wiadomości): fokus poza nim nie zatrzymuje zadania.
 * `aktywny` – widok jest w panelu aktywnym; tylko taki widok reaguje na Esc bez fokusu.
 */
export function useEscZatrzymaj(
  biegTrwa: boolean,
  zatrzymaj: () => void,
  obszar?: RefObject<Element | null>,
  aktywny = true,
): void {
  const uchwyt = useRef(zatrzymaj);
  uchwyt.current = zatrzymaj;
  useEffect(() => {
    if (!biegTrwa) return;
    const onKey = (event: KeyboardEvent) => {
      if (!czyZatrzymac(event, document, obszar?.current ?? null, aktywny)) return;
      event.preventDefault();
      uchwyt.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [biegTrwa, obszar, aktywny]);
}

/**
 * Czy to zdarzenie ma zatrzymać bieg (funkcja czysta — do testu bez powłoki).
 * Prawda tylko dla Esc, którego nikt inny nie obsłużył, gdy nie ma okna dialogowego, a fokus jest
 * w polu wiadomości albo na treści rozmowy (także bez fokusu – kliknięcie w tekst rozmowy
 * zostawia fokus na `body`); bez fokusu decyduje `aktywny`. Zdarzenia z innych pól i z otwartych menu,
 * list i rozwijań są pomijane.
 */
export function czyZatrzymac(
  event: Pick<KeyboardEvent, "key" | "defaultPrevented"> & { target?: EventTarget | null },
  dokument: Document,
  obszar?: Element | null,
  aktywny = true,
): boolean {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  if (dokument.querySelector('[role="dialog"], dialog[open]') !== null) return false;
  const cel = event.target instanceof Element ? event.target : null;
  const bezFokusu = cel === null || cel === dokument.body || cel === dokument.documentElement;
  if (bezFokusu) return aktywny;
  if (obszar && !obszar.contains(cel)) return false;
  if (cel.closest(POLE_WIADOMOSCI)) return true;
  return cel.closest(WLASNY_ESC) === null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
