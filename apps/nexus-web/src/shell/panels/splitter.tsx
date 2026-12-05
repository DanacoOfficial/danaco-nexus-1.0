// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/splitter.tsx
// Responsibility:   Implements splitter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Rozdzielacz dwóch paneli: mysz, dotyk (pointer events) i klawiatura dają ten sam skutek.
//
// Wzorzec „window splitter” z ARIA: role="separator" z wartością w procentach szerokości
// lewego panelu. Strzałki zmieniają ją o 5 punktów, Home i End dają położenia skrajne,
// podwójne kliknięcie – 50/50. Przeciąganie ma odpowiedniki bez przeciągania (klawiatura
// i przyciski w menu panelu), zgodnie z WCAG 2.5.7.

import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

export const KROK_PROPORCJI = 0.05;

// Pole chwytu ma 24 px szerokości i nachodzi na sąsiednie panele po 12 px z każdej strony (ujemne
// marginesy), więc w układzie nie zajmuje miejsca: panele dostają dokładnie swoją proporcję.

interface Props {
  /** Udział lewego panelu, 0..1. */
  proporcja: number;
  /** Granice dozwolone przy bieżącej szerokości, 0..1. */
  min: number;
  max: number;
  /** Element, względem którego liczy się położenie wskaźnika (kontener obu paneli). */
  kontener: RefObject<HTMLElement | null>;
  naZmiane: (proporcja: number) => void;
}

const procent = (v: number) => Math.round(v * 100);

export function Rozdzielacz({ proporcja, min, max, kontener, naZmiane }: Props) {
  const przeciaga = useRef(false);
  // Klawisze naciśnięte szybciej niż odświeżenie widoku (powtarzanie klawisza) liczą krok od ostatnio
  // ustawionej wartości, a nie od tej z poprzedniego rysowania.
  const biezaca = useRef(proporcja);
  biezaca.current = proporcja;

  const ustaw = (v: number) => {
    const wartosc = Math.min(max, Math.max(min, v));
    biezaca.current = wartosc;
    naZmiane(wartosc);
  };

  const naKlawisz = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") ustaw(biezaca.current - KROK_PROPORCJI);
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") ustaw(biezaca.current + KROK_PROPORCJI);
    else if (e.key === "Home") ustaw(min);
    else if (e.key === "End") ustaw(max);
    else return;
    e.preventDefault();
  };

  const naPrzesuniecie = (e: PointerEvent<HTMLDivElement>) => {
    if (!przeciaga.current) return;
    const ramka = kontener.current?.getBoundingClientRect();
    if (!ramka || ramka.width <= 0) return;
    ustaw((e.clientX - ramka.left) / ramka.width);
  };

  const zakoncz = (e: PointerEvent<HTMLDivElement>) => {
    if (!przeciaga.current) return;
    przeciaga.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Wskaźnik mógł już zostać zwolniony (na przykład anulowany dotyk).
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Rozdzielacz paneli"
      aria-valuenow={procent(proporcja)}
      aria-valuemin={procent(min)}
      aria-valuemax={procent(max)}
      aria-valuetext={`Lewy panel ${procent(proporcja)} procent szerokości`}
      tabIndex={0}
      data-rozdzielacz
      onKeyDown={naKlawisz}
      onDoubleClick={() => ustaw(0.5)}
      onPointerDown={(e) => {
        if (e.button !== undefined && e.button !== 0) return;
        przeciaga.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Bez przechwycenia przeciąganie działa, dopóki wskaźnik jest nad rozdzielaczem.
        }
        e.preventDefault();
      }}
      onPointerMove={naPrzesuniecie}
      onPointerUp={zakoncz}
      onPointerCancel={zakoncz}
      className="group relative z-10 -mx-3 flex w-6 flex-none cursor-col-resize touch-none select-none justify-center outline-none"
    >
      <span
        aria-hidden="true"
        className="h-full w-px bg-line-strong transition-[width,background-color] group-hover:w-0.5 group-hover:bg-accent group-focus-visible:w-1 group-focus-visible:bg-accent"
      />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
