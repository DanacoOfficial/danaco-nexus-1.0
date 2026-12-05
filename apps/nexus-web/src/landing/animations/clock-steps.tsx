// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/clock-steps.tsx
// Responsibility:   Implements clock-steps.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Zegar”: wskazówka obiega tarczę proporcjonalnie do przewinięcia sekcji 09,
// przy każdej ćwiartce zapala się znacznik kroku z `KROKI`, a na końcu tarcza oddaje miejsce
// punktowi znaku. Przy ograniczonym ruchu tarcza stoi w stanie końcowym.

import { useEffect } from "react";

import { KROKI } from "../content";
import { przewiniecie, useGra } from "./play";

export function ZegarKrokow() {
  const { wezel, blisko, ograniczony } = useGra<HTMLDivElement>("200px");
  useEffect(() => {
    const cel = wezel.current;
    if (!cel || !blisko || ograniczony) return;
    return przewiniecie(cel);
  }, [blisko, ograniczony, wezel]);

  return (
    <div ref={wezel} className="anim-karta zegar landing-karta" data-ograniczony={ograniczony ? "true" : "false"}>
      <svg className="zegar__tarcza" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
        <circle cx="100" cy="100" r="82" className="zegar__obwod" />
        <circle cx="100" cy="100" r="82" className="zegar__postep" pathLength={100} />
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} className="zegar__kreska" style={{ "--i": i } as React.CSSProperties} cx={100 + 82 * Math.sin((i + 1) * Math.PI / 2)} cy={100 - 82 * Math.cos((i + 1) * Math.PI / 2)} r="6" />
        ))}
        <line x1="100" y1="100" x2="100" y2="34" className="zegar__wskazowka" />
        <circle cx="100" cy="100" r="11" className="zegar__punkt" />
      </svg>
      <ul className="zegar__kroki">
        {KROKI.map((k, i) => (
          <li key={k.znacznik} style={{ "--i": i } as React.CSSProperties}>
            {k.znacznik}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
