// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/capabilities/preview-recordings.tsx
// Responsibility:   Implements preview-recordings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd działania narzędzia na karcie: statyczny plakat, nagranie dopiero na żądanie.
//
// Nagrania stanów ważą po ok. 1,2 MB, a katalog ma kilkadziesiąt kart, więc wejście do
// Narzędzi pobierało kilka megabajtów, zanim ktokolwiek najechał na kartę. Teraz karta
// pokazuje plakat (pole z inicjałem narzędzia), źródła nagrania podpina dopiero po
// wejściu karty w widok (IntersectionObserver, `preload="none"`), a bajty schodzą
// dopiero przy pierwszym odtworzeniu (wskazanie, fokus albo dotknięcie karty).
// Przy ograniczonym ruchu nagranie nie jest ani pobierane, ani odtwarzane.

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../../ui/use-reduced-motion";
import { odtworz } from "./playback";

/** Tak długo karta musi być wskazana, zanim zacznie się pobieranie i odtwarzanie nagrania. */
export const ZWLOKA_ODTWARZANIA_MS = 250;

export interface PodgladNagraniaProps {
  nagranie: { mp4?: string; webm?: string } | null;
  /** Inicjał narzędzia na plakacie. */
  inicjal: string;
  /** Wskazanie, fokus albo dotknięcie karty – nagranie ma się odtwarzać. */
  aktywny: boolean;
}

function useWidoczne(pole: React.RefObject<HTMLElement | null>): boolean {
  const [widoczne, setWidoczne] = useState(false);
  useEffect(() => {
    const element = pole.current;
    if (!element) return;
    if (typeof IntersectionObserver !== "function") {
      setWidoczne(true);
      return;
    }
    const obserwator = new IntersectionObserver(
      (wpisy) => {
        if (wpisy.some((wpis) => wpis.isIntersecting)) {
          setWidoczne(true);
          obserwator.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    obserwator.observe(element);
    return () => obserwator.disconnect();
  }, [pole]);
  return widoczne;
}

export function PodgladNagrania({ nagranie, inicjal, aktywny }: PodgladNagraniaProps) {
  const pole = useRef<HTMLDivElement>(null);
  const wideo = useRef<HTMLVideoElement>(null);
  const widoczne = useWidoczne(pole);
  const ograniczony = useReducedMotion();
  const [gra, setGra] = useState(false);
  const podpiete = Boolean(nagranie) && widoczne && !ograniczony;

  // Źródła dochodzą po wejściu w widok. Bez `load()`: element bez źródeł sam rozpoczyna wybór
  // zasobu po dodaniu <source> i przy preload="none" czeka z pobraniem na pierwsze odtworzenie,
  // a jawne load() kazało przeglądarce pobrać cały plik (zmierzone: 1,2 MB na kartę).
  useEffect(() => {
    const element = wideo.current;
    if (!element || !podpiete) return;
    if (!aktywny) {
      element.pause();
      return;
    }
    // Zwłoka: kursor przejeżdżający po liście przy przewijaniu nie pobiera nagrania każdej mijanej karty.
    const zegar = setTimeout(() => odtworz(element), ZWLOKA_ODTWARZANIA_MS);
    return () => clearTimeout(zegar);
  }, [aktywny, podpiete]);

  return (
    <div
      ref={pole}
      aria-hidden="true"
      data-podglad={nagranie ? (gra ? "gra" : "plakat") : "brak"}
      className="relative aspect-video overflow-hidden border-b border-line/60 bg-[radial-gradient(ellipse_70%_70%_at_50%_40%,var(--hover)_0%,var(--app)_100%)]"
    >
      {/* Plakat: także dla narzędzi bez nagrania – pole o tych samych proporcjach, żeby rząd kart nie miał dziur. */}
      <span className="absolute inset-0 flex items-center justify-center font-heading text-3xl font-bold text-subtle/60">
        {inicjal}
      </span>
      {nagranie && (
        <video
          ref={wideo}
          className={`absolute inset-0 size-full object-cover transition-opacity ${gra ? "opacity-100" : "opacity-0"}`}
          muted
          loop
          playsInline
          preload="none"
          onPlaying={() => setGra(true)}
        >
          {podpiete && nagranie.webm && <source src={nagranie.webm} type="video/webm" />}
          {podpiete && nagranie.mp4 && <source src={nagranie.mp4} type="video/mp4" />}
        </video>
      )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
