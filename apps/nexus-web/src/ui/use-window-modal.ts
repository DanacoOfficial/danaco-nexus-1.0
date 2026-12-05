// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/use-window-modal.ts
// Responsibility:   Implements use-window-modal.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klawiatura dla nakładek modalnych rysowanych bez elementu <dialog>: uwięzienie fokusu,
// Esc i powrót fokusu do wyzwalacza (WCAG 2.2: 2.1.2, 2.4.3).

import { useEffect, useRef, type RefObject } from "react";

const OGNISKOWALNE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "video[controls]",
  "audio[controls]",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

function dostepna(element: HTMLElement): boolean {
  if (element.hidden || element.closest("[aria-hidden='true'], [inert]")) return false;
  const styl = getComputedStyle(element);
  return styl.display !== "none" && styl.visibility !== "hidden";
}

function ogniskowalne(panel: HTMLElement): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>(OGNISKOWALNE)].filter(dostepna);
}

/** Trzyma fokus w nakładce, zamyka ją Esc i oddaje fokus wyzwalaczowi. Panel wymaga `tabIndex={-1}`. */
export function useOknoModalne(panel: RefObject<HTMLElement | null>, onZamknij: () => void): void {
  // Zamknięcie w referencji: w zależnościach efektu każde przerysowanie zabierałoby fokus.
  const zamknij = useRef(onZamknij);
  zamknij.current = onZamknij;

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const poprzedni = document.activeElement as HTMLElement | null;
    const pierwszy = ogniskowalne(element)[0];
    (pierwszy ?? element).focus();

    const naKlawisz = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === "Escape") {
        // Otwarte menu albo lista w oknie mają pierwszeństwo: pierwszy Esc zamyka je, drugi – okno.
        if (zdarzenie.target instanceof Element && zdarzenie.target.closest('[role="menu"], [role="listbox"]')) return;
        zdarzenie.stopPropagation();
        zamknij.current();
        return;
      }
      if (zdarzenie.key !== "Tab") return;
      const lista = ogniskowalne(element);
      if (lista.length === 0) {
        zdarzenie.preventDefault();
        element.focus();
        return;
      }
      const skrajny = zdarzenie.shiftKey ? lista[0] : lista[lista.length - 1];
      const cel = zdarzenie.shiftKey ? lista[lista.length - 1] : lista[0];
      if (document.activeElement === skrajny || !element.contains(document.activeElement)) {
        zdarzenie.preventDefault();
        cel?.focus();
      }
    };

    document.addEventListener("keydown", naKlawisz, true);
    return () => {
      document.removeEventListener("keydown", naKlawisz, true);
      if (poprzedni?.isConnected) poprzedni.focus();
    };
  }, [panel]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
