// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/day-with-nexus.tsx
// Responsibility:   Implements day-with-nexus.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Dzień z Nexusem”: słońce-punkt wędruje po łuku dnia w miarę przewijania sekcji,
// a przy trzech porach zapalają się zdania akapitu sekcji 03. Przy ograniczonym ruchu słońce
// stoi w zenicie i wszystkie trzy zdania są widoczne.

import { useEffect } from "react";

import { przewiniecie, useGra } from "./play";

const PORY = [
  { pora: "Rano", tekst: "Pomaga organizować codzienne obowiązki, planować podróże, znajdować najlepsze oferty" },
  { pora: "Po południu", tekst: "Może wyszukać restaurację, zamówić jedzenie na dowóz, zaplanować wakacje" },
  { pora: "Wieczorem", tekst: "To wsparcie dostępne zawsze wtedy, gdy go potrzebujesz." },
];

export function DzienZNexusem() {
  const { wezel, blisko, ograniczony } = useGra<HTMLDivElement>("200px");
  useEffect(() => {
    const cel = wezel.current;
    if (!cel || !blisko || ograniczony) return;
    return przewiniecie(cel);
  }, [blisko, ograniczony, wezel]);

  return (
    <div ref={wezel} className="anim-karta dzien landing-karta" data-ograniczony={ograniczony ? "true" : "false"}>
      <svg className="dzien__luk" viewBox="0 0 600 300" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="dzien-luk" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-brand-apricot)" />
            <stop offset="0.5" stopColor="var(--color-brand-rose)" />
            <stop offset="1" stopColor="var(--color-brand-sky)" />
          </linearGradient>
        </defs>
        <path d="M60 280A240 240 0 0 1 540 280" stroke="url(#dzien-luk)" />
        <g className="dzien__obrot">
          <circle className="dzien__slonce" cx="60" cy="280" r="18" />
        </g>
      </svg>
      <ol className="dzien__pory">
        {PORY.map((p, i) => (
          <li key={p.pora} style={{ "--i": i } as React.CSSProperties}>
            <span className="dzien__pora">{p.pora}</span>
            <span className="dzien__tekst">{p.tekst}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
