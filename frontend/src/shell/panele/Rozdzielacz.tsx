// Rozdzielacz dwóch paneli: mysz, dotyk (pointer events) i klawiatura dają ten sam skutek.
//
// Wzorzec „window splitter” z ARIA: role="separator" z wartością w procentach szerokości
// lewego panelu. Strzałki zmieniają ją o 5 punktów, Home i End dają położenia skrajne,
// podwójne kliknięcie – 50/50. Przeciąganie ma odpowiedniki bez przeciągania (klawiatura
// i przyciski w menu panelu), zgodnie z WCAG 2.5.7.

import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

export const KROK_PROPORCJI = 0.05;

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

  const ustaw = (v: number) => naZmiane(Math.min(max, Math.max(min, v)));

  const naKlawisz = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") ustaw(proporcja - KROK_PROPORCJI);
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") ustaw(proporcja + KROK_PROPORCJI);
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
      // Wskaźnik mógł już zostać zwolniony (np. anulowany dotyk).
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
      className="group relative z-10 -mx-2 flex w-6 flex-none cursor-col-resize touch-none select-none justify-center"
    >
      <span
        aria-hidden="true"
        className="h-full w-px bg-line-strong transition-[width,background-color] group-hover:w-0.5 group-hover:bg-accent group-focus-visible:w-0.5 group-focus-visible:bg-accent"
      />
    </div>
  );
}
