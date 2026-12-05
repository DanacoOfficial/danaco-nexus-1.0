// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/cards.tsx
// Responsibility:   Implements cards.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karty (role=tablist) z obsługą klawiatury: strzałki, Home i End; fokus podąża za wyborem.

import { useRef, type ReactNode } from "react";
import { CEL_DOTYKU } from "./targets-touch";

export interface Karta {
  id: string;
  etykieta: string;
}

export function Karty({
  karty,
  aktywna,
  naZmiane,
  etykieta,
  prefiks,
}: {
  karty: Karta[];
  aktywna: string;
  naZmiane: (id: string) => void;
  etykieta: string;
  /** Unikalny przedrostek identyfikatorów (łączy karty z panelami). */
  prefiks: string;
}) {
  const przyciski = useRef<Record<string, HTMLButtonElement | null>>({});

  const przenies = (indeks: number) => {
    const cel = karty[(indeks + karty.length) % karty.length];
    naZmiane(cel.id);
    przyciski.current[cel.id]?.focus();
  };

  return (
    <div role="tablist" aria-label={etykieta} className="flex gap-1 border-b border-line px-2">
      {karty.map((karta, indeks) => {
        const wybrana = karta.id === aktywna;
        return (
          <button
            key={karta.id}
            ref={(element) => {
              przyciski.current[karta.id] = element;
            }}
            type="button"
            role="tab"
            id={`${prefiks}-karta-${karta.id}`}
            aria-selected={wybrana}
            aria-controls={`${prefiks}-panel-${karta.id}`}
            tabIndex={wybrana ? 0 : -1}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${CEL_DOTYKU} ${
              wybrana ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg"
            }`}
            onClick={() => naZmiane(karta.id)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") przenies(indeks + 1);
              else if (event.key === "ArrowLeft") przenies(indeks - 1);
              else if (event.key === "Home") przenies(0);
              else if (event.key === "End") przenies(karty.length - 1);
              else return;
              event.preventDefault();
            }}
          >
            {karta.etykieta}
          </button>
        );
      })}
    </div>
  );
}

export function PanelKarty({ id, prefiks, children }: { id: string; prefiks: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`${prefiks}-panel-${id}`} aria-labelledby={`${prefiks}-karta-${id}`} className="min-h-0 flex-1">
      {children}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
