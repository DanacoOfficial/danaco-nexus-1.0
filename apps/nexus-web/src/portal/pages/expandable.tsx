// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/expandable.tsx
// Responsibility:   Implements expandable.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Rozwijany blok dla telefonu: zwinięty pod nagłówkiem, a od zadanej szerokości zawsze widoczny.

import { useEffect, useState, type ReactNode } from "react";

/**
 * Element `details` z nazwą, który na wąskim ekranie można zwinąć, a od szerokości `odSzerokosci`
 * jest rozwinięty na stałe (bez możliwości zwinięcia). Treść zostaje w DOM także po zwinięciu,
 * więc odsyłacze są widoczne dla robotów i czytników ekranu.
 */
export function Rozwijany({
  etykieta,
  otwartyDomyslnie,
  odSzerokosci = 1024,
  children,
}: {
  etykieta: string;
  otwartyDomyslnie: boolean;
  odSzerokosci?: number;
  children: ReactNode;
}) {
  const [otwarty, setOtwarty] = useState(otwartyDomyslnie);
  const [szeroki, setSzeroki] = useState(false);
  useEffect(() => {
    const zapytanie = window.matchMedia?.(`(min-width: ${odSzerokosci}px)`);
    if (!zapytanie) return;
    const odczytaj = () => setSzeroki(zapytanie.matches);
    odczytaj();
    zapytanie.addEventListener?.("change", odczytaj);
    return () => zapytanie.removeEventListener?.("change", odczytaj);
  }, [odSzerokosci]);
  // Zmiana domyślnego stanu (na przykład wybór zagadnienia) zwija albo rozwija blok od nowa.
  useEffect(() => setOtwarty(otwartyDomyslnie), [otwartyDomyslnie]);
  return (
    <details
      open={szeroki || otwarty}
      onToggle={(zdarzenie) => {
        if (!szeroki) setOtwarty(zdarzenie.currentTarget.open);
      }}
    >
      <summary
        className={`text-sm font-semibold tracking-wide text-subtle uppercase select-none ${
          szeroki ? "pointer-events-none mb-1 list-none py-1" : "min-h-11 cursor-pointer border-b border-line py-3"
        }`}
        onClick={(zdarzenie) => {
          if (szeroki) zdarzenie.preventDefault();
        }}
      >
        {etykieta}
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
