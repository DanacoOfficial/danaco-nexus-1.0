// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/from-pomyslu-to-dziela.tsx
// Responsibility:   Implements from-pomyslu-to-dziela.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Od pomysłu do dzieła”: pisze się zdanie z akapitu sekcji 04, a punkt światła
// rysuje obrys trzech dzieł – znaku, plakatu i kadru filmu. Pętla 9 s w kadrze, przy
// ograniczonym ruchu trzy gotowe dzieła z podpisami.

import { useGra } from "./play";

export function OdPomysluDoDziela() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  return (
    <div ref={wezel} className="anim-karta dzielo landing-karta" data-gra={gra ? "true" : "false"}>
      <p className="dzielo__zdanie font-mono">
        <span>Opisz efekt, który chcesz osiągnąć</span>
      </p>
      <svg className="dzielo__dziela" viewBox="0 0 600 220" aria-hidden="true" focusable="false">
        <g className="dzielo__dzielo" style={{ "--i": 0 } as React.CSSProperties}>
          <rect x="40" y="40" width="140" height="140" rx="28" pathLength={100} />
          <path d="M80 150V105A30 30 0 0 1 140 105V150" pathLength={100} />
          <text x="110" y="208">Logo</text>
        </g>
        <g className="dzielo__dzielo" style={{ "--i": 1 } as React.CSSProperties}>
          <rect x="245" y="20" width="110" height="160" rx="10" pathLength={100} />
          <path d="M265 60H335M265 80H315" pathLength={100} />
          <text x="300" y="208">Plakat</text>
        </g>
        <g className="dzielo__dzielo" style={{ "--i": 2 } as React.CSSProperties}>
          <rect x="400" y="55" width="170" height="96" rx="10" pathLength={100} />
          <path d="M473 85L503 103L473 121Z" pathLength={100} />
          <text x="485" y="208">Film</text>
        </g>
      </svg>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
