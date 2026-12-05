// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/counter.tsx
// Responsibility:   Implements counter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Licznik w sekcji „Zaufanie”: liczba odlicza się od zera, gdy karta wejdzie w pole widzenia.
//
// Wartość bierzemy z tekstu („1050”, „2 GB”, „6 h”) — liczy się sama liczba, jednostka stoi
// obok bez zmian. Czytnik ekranu dostaje od razu wartość końcową, a wyświetlana zmienia się
// tylko wzrokowo. Przy ograniczonym ruchu i bez `requestAnimationFrame` liczba stoi od razu
// w stanie końcowym.

import { useEffect, useState } from "react";
import { ograniczonyRuch } from "../motion";

/** Czas odliczania (ms). */
const CZAS = 1400;

export function Licznik({ tekst, start }: { tekst: string; start: boolean }) {
  const dopasowanie = /^(\d+)(.*)$/.exec(tekst);
  const cel = dopasowanie ? Number(dopasowanie[1]) : null;
  const reszta = dopasowanie ? dopasowanie[2] : "";
  const [wartosc, setWartosc] = useState<number | null>(null);

  useEffect(() => {
    if (
      !start ||
      cel === null ||
      ograniczonyRuch() ||
      typeof requestAnimationFrame !== "function"
    )
      return;
    let klatka = 0;
    const poczatek = performance.now();
    const krok = (teraz: number) => {
      const postep = Math.min(1, (teraz - poczatek) / CZAS);
      // Wygaszanie wykładnicze: szybki start, łagodne dojście do celu.
      const krzywa = postep === 1 ? 1 : 1 - Math.pow(2, -10 * postep);
      setWartosc(Math.round(cel * krzywa));
      if (postep < 1) klatka = requestAnimationFrame(krok);
      else setWartosc(null);
    };
    klatka = requestAnimationFrame(krok);
    return () => cancelAnimationFrame(klatka);
  }, [start, cel]);

  if (cel === null || wartosc === null) return <>{tekst}</>;
  return (
    <>
      <span className="sr-only">{tekst}</span>
      <span aria-hidden="true">
        {wartosc}
        {reszta}
      </span>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
