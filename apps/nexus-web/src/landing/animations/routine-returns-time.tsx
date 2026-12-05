// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/routine-returns-time.tsx
// Responsibility:   Implements routine-returns-time.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Rutyna oddaje czas”: karty powtarzalnych czynności z akapitu sekcji 06 sypią
// się na stos, dostają haczyk i składają w jedną kartę „Zrobione”, a obok wypełnia się pierścień
// czasu. Pętla 10 s w kadrze; przy ograniczonym ruchu karta „Zrobione” i pełny pierścień.

import { useGra } from "./play";

const CZYNNOSCI = ["Automatyzować powtarzalne zadania", "Organizować informacje", "Tworzyć dokumenty", "Realizować procesy"];

export function RutynaOddajeCzas() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  return (
    <div ref={wezel} className="anim-karta rutyna landing-karta" data-gra={gra ? "true" : "false"}>
      <div className="rutyna__stos">
        {CZYNNOSCI.map((c, i) => (
          <span key={c} className="rutyna__karta" style={{ "--i": i } as React.CSSProperties}>
            <span aria-hidden="true" className="rutyna__haczyk" />
            {c}
          </span>
        ))}
        <span className="rutyna__zrobione">Zrobione</span>
      </div>
      <svg className="rutyna__pierscien" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <circle cx="60" cy="60" r="48" className="rutyna__tor" />
        <circle cx="60" cy="60" r="48" className="rutyna__czas" pathLength={100} />
        <circle cx="60" cy="12" r="6" className="rutyna__punkt" />
      </svg>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
