// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/hero-variants.tsx
// Responsibility:   Implements hero-variants.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Hasła pierwszego ekranu zmieniane w pętli z przenikaniem. Hasło i podhasło wariantu leżą razem
// w jednej komórce siatki z pozostałymi wariantami, więc wysokość bloku jest stała (bez przeskoku
// układu), a prerender ma w HTML-u pierwszy wariant widoczny i pozostałe ukryte przed czytnikami
// ekranu. Pod nimi kreska postępu: segment na wariant, każdy przełącza hasło ręcznie.

import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "../ui/use-reduced-motion";
import { HeroRuch } from "./animations/hero-motion";
import { HERO_WARIANTY } from "./content";

const CZAS_WARIANTU_MS = 8000;

export function HeroWarianty({ style }: { style?: React.CSSProperties }) {
  const ograniczony = useReducedMotion();
  const [aktywny, ustawAktywny] = useState(0);
  const [wstrzymany, ustawWstrzymany] = useState(false);
  // Czas, który został aktywnemu wariantowi: pauza przy wskazaniu nie zaczyna odliczania od nowa,
  // tak jak wypełnienie segmentu, które przy pauzie staje w miejscu.
  const zostalo = useRef({ indeks: 0, ms: CZAS_WARIANTU_MS });

  const pokaz = (indeks: number) => {
    zostalo.current = { indeks, ms: CZAS_WARIANTU_MS };
    ustawAktywny(indeks);
  };

  useEffect(() => {
    if (ograniczony || wstrzymany) return;
    if (zostalo.current.indeks !== aktywny) zostalo.current = { indeks: aktywny, ms: CZAS_WARIANTU_MS };
    const start = Date.now();
    const zegar = window.setTimeout(() => pokaz((aktywny + 1) % HERO_WARIANTY.length), zostalo.current.ms);
    return () => {
      window.clearTimeout(zegar);
      if (zostalo.current.indeks === aktywny) {
        zostalo.current.ms = Math.max(0, zostalo.current.ms - (Date.now() - start));
      }
    };
  }, [aktywny, ograniczony, wstrzymany]);

  return (
    <div
      className="wejscie relative mt-4 sm:mt-0"
      style={style}
      onMouseEnter={() => ustawWstrzymany(true)}
      onMouseLeave={() => ustawWstrzymany(false)}
      onFocus={() => ustawWstrzymany(true)}
      onBlur={() => ustawWstrzymany(false)}
    >
      <HeroRuch wariant={aktywny} wstrzymany={wstrzymany} />
      <div className="grid" data-wariant={aktywny}>
        {HERO_WARIANTY.map((wariant, indeks) => (
          <div
            key={wariant.haslo}
            aria-hidden={indeks !== aktywny}
            data-aktywny={indeks === aktywny ? "true" : "false"}
            className={`col-start-1 row-start-1 transition-opacity duration-(--duration-slower) ${
              indeks === aktywny ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <p className="mx-auto max-w-[61.25rem] font-heading text-[1.6rem] leading-[1.15] font-semibold tracking-tight text-balance text-fg sm:text-[clamp(1.75rem,3vw,2.6rem)]">
              {wariant.haslo}
            </p>
            <p className="mx-auto mt-3 max-w-[56.25rem] font-heading text-[1.15rem] leading-[1.3] font-medium text-balance text-muted sm:text-[clamp(1.15rem,1.8vw,1.5rem)]">
              {wariant.podhaslo}
            </p>
          </div>
        ))}
      </div>
      {/* Segment ma 44 × 44 px celu dotykowego, a widać z niego kreskę 40 × 3 px. */}
      <div
        role="group"
        aria-label="Hasła Nexusa"
        className="hero-postep mt-1.5 flex justify-center"
        data-wstrzymany={wstrzymany ? "true" : "false"}
        style={{ "--czas-wariantu": `${CZAS_WARIANTU_MS}ms` } as React.CSSProperties}
      >
        {HERO_WARIANTY.map((wariant, indeks) => (
          <button
            key={wariant.haslo}
            type="button"
            aria-label={`Hasło ${indeks + 1} z ${HERO_WARIANTY.length}`}
            aria-pressed={indeks === aktywny}
            data-miniony={indeks < aktywny ? "true" : "false"}
            onClick={() => indeks !== aktywny && pokaz(indeks)}
            className="hero-postep-segment grid h-11 w-11 place-items-center"
          >
            <span className="block h-[3px] w-10 overflow-hidden rounded-full">
              {indeks === aktywny && <span className="hero-postep-wypelnienie block h-full rounded-full" />}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
