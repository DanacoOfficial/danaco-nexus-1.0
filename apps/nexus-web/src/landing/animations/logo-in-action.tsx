// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/logo-in-action.tsx
// Responsibility:   Implements logo-in-action.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Logo w akcji”: znak myśli, kończy pracę skokiem i odpoczywa, a obok wchodzą
// kroki zadania – ten sam ruch, który gość zobaczy w aplikacji. Przy ograniczonym ruchu znak
// stoi w spoczynku, a kroki są widoczne od razu.

import { useEffect, useState } from "react";

import { ZnakRuchu, type MomentZnaku } from "../../motion";
import { useGra } from "./play";

const KROKI = ["Czytam dokument", "Składam plik", "Gotowe"];
const FAZY: { moment: MomentZnaku; ms: number }[] = [
  { moment: "mysli", ms: 4800 },
  { moment: "sukces", ms: 900 },
  { moment: "spoczynek", ms: 1500 },
];

export function LogoWAkcji() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  const [faza, ustawFaze] = useState(2);
  const [cykl, ustawCykl] = useState(0);

  useEffect(() => {
    if (!gra) return;
    const zegar = window.setTimeout(() => {
      const nastepna = (faza + 1) % FAZY.length;
      if (nastepna === 0) ustawCykl((c) => c + 1);
      ustawFaze(nastepna);
    }, FAZY[faza].ms);
    return () => window.clearTimeout(zegar);
  }, [gra, faza]);

  const moment = gra ? FAZY[faza].moment : "spoczynek";
  return (
    <div ref={wezel} className="anim-karta logo-w-akcji landing-karta" data-gra={gra ? "true" : "false"} data-faza={faza}>
      <ZnakRuchu moment={moment} rozmiar={112} odtworzenie={cykl} />
      <ol className="logo-w-akcji__kroki" aria-label="Kroki zadania">
        {KROKI.map((krok, i) => (
          <li key={`${krok}-${cykl}`} style={{ "--i": i } as React.CSSProperties}>
            <span aria-hidden="true" className="logo-w-akcji__haczyk" />
            {krok}
          </li>
        ))}
      </ol>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
