// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/accordion.tsx
// Responsibility:   Implements accordion.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Akordeon pytań – ten sam wygląd i zachowanie co pytania na stronie produktu: numer, pytanie,
// zajawka odpowiedzi pod zamkniętym pytaniem i jedno pytanie otwarte naraz (`name`).

import { PlusIcon } from "../components/icons";
import { zajawka } from "../landing/sections";
import { kaskada, useWidocznosc } from "../motion";
import "../landing/sections-bottom.css";

export function Akordeon({ pytania, nazwa = "pytania" }: { pytania: { pytanie: string; odpowiedz: string }[]; nazwa?: string }) {
  const [lista, widoczne] = useWidocznosc<HTMLDivElement>();
  return (
    <div ref={lista} className="space-y-3">
      {pytania.map(({ pytanie, odpowiedz }, indeks) => (
        <details
          key={pytanie}
          name={nazwa}
          className="pytanie ui-ujawnij group rounded-2xl"
          data-widoczny={widoczne ? "true" : "false"}
          style={kaskada(indeks)}
        >
          <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 font-medium md:px-6 md:py-5 [&::-webkit-details-marker]:hidden">
            <span className="w-7 shrink-0 font-heading text-sm font-semibold text-accent tabular-nums">
              {String(indeks + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block">{pytanie}</span>
              <span className="mt-1 block truncate text-sm font-normal text-muted group-open:hidden">{zajawka(odpowiedz)}</span>
            </span>
            <span className="pytanie-znak grid size-8 shrink-0 place-items-center rounded-full">
              <PlusIcon size={16} />
            </span>
          </summary>
          <p className="px-5 pb-5 pl-16 leading-relaxed text-muted md:px-6 md:pr-16 md:pl-[4.25rem]">{odpowiedz}</p>
        </details>
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
