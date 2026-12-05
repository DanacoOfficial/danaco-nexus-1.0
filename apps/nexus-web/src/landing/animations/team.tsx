// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/team.tsx
// Responsibility:   Implements team.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Zespół”: siedem ról z akapitu sekcji 05 krąży wokół znaku, kolejno zapala się
// i wpada w punkt, a na końcu wchodzi podtytuł sekcji. Pętla 8 s w kadrze; przy ograniczonym
// ruchu nieruchomy pierścień ról.

import { ZnakRuchu } from "../../motion";
import { useGra } from "./play";

const ROLE = ["Programista", "Grafik", "Analityk", "Copywriter", "Projektant", "Konsultant", "Osobisty asystent"];

export function Zespol() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  return (
    <div ref={wezel} className="anim-karta zespol landing-karta" data-gra={gra ? "true" : "false"}>
      <div className="zespol__orbita" aria-hidden="true">
        <div className="zespol__pierscien">
          {ROLE.map((rola, i) => (
            <span key={rola} className="zespol__rola" style={{ "--i": i, "--n": ROLE.length } as React.CSSProperties}>
              <span>{rola}</span>
            </span>
          ))}
        </div>
        <ZnakRuchu moment="spoczynek" rozmiar={88} className="zespol__znak" />
      </div>
      <p className="zespol__zdanie">Specjaliści dostępni zawsze, gdy ich potrzebujesz</p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
