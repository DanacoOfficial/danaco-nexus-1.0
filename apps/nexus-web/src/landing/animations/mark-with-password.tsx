// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/mark-with-password.tsx
// Responsibility:   Implements mark-with-password.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Z ruchu powstaje logo Nexusa” z hasłem: przy wejściu wezwania końcowego w kadr znak rysuje
// się momentem `uruchomienie` (intro znaku, 2400 ms), potem zjeżdża w lewo, wordmark „Nexus.”
// pisze się literą po literze, a tytuł i podtytuł wezwania końcowego (hasło wariantu 2) wchodzą kaskadą
// (`animations.css`). Bez skryptu i przy ograniczonym ruchu – kadr końcowy.

import { useEffect, useState } from "react";

import { ZnakRuchu } from "../../motion";
import { useGra } from "./play";

const WORDMARK = "Nexus.";
const INTRO_MS = 2400;

export function ZnakZHaslem() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  const [faza, ustawFaze] = useState<"czeka" | "intro" | "haslo">("czeka");

  useEffect(() => {
    if (!gra || faza !== "czeka") return;
    ustawFaze("intro");
  }, [gra, faza]);

  useEffect(() => {
    if (faza !== "intro") return;
    const zegar = window.setTimeout(() => ustawFaze("haslo"), INTRO_MS);
    return () => window.clearTimeout(zegar);
  }, [faza]);

  return (
    <div ref={wezel} className="znak-haslo" data-faza={faza} aria-hidden="true">
      <ZnakRuchu moment={faza === "czeka" ? "spoczynek" : "uruchomienie"} rozmiar={96} />
      <span className="znak-haslo__wordmark font-heading">
        {[...WORDMARK].map((litera, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties}>
            {litera}
          </span>
        ))}
      </span>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
