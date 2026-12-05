// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/animations/chat-vs-nexus.tsx
// Responsibility:   Implements chat-vs-nexus.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Czat odpowiada – Nexus kończy plikiem”: to samo polecenie w dwóch oknach;
// zwykły czat odpowiada strumieniem instrukcji, Nexus odhacza kroki i oddaje plik. Pętla 11 s
// w kadrze; przy ograniczonym ruchu oba stany końcowe.

import { useGra } from "./play";

const KROKI = ["Czytam faktury", "Liczę sumy", "Składam arkusz"];

export function CzatVsNexus() {
  const { wezel, gra } = useGra<HTMLDivElement>();
  return (
    <div ref={wezel} className="anim-karta czat-nexus landing-karta" data-gra={gra ? "true" : "false"}>
      <p className="czat-nexus__polecenie">Zrób z tych faktur zestawienie</p>
      <div className="czat-nexus__okna">
        <div className="czat-nexus__okno czat-nexus__okno--czat">
          <p className="czat-nexus__etykieta">Zwykły czat</p>
          <span aria-hidden="true" className="czat-nexus__strumien">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} style={{ "--i": i } as React.CSSProperties} />
            ))}
          </span>
        </div>
        <div className="czat-nexus__okno czat-nexus__okno--nexus">
          <p className="czat-nexus__etykieta">Nexus</p>
          <ol>
            {KROKI.map((k, i) => (
              <li key={k} style={{ "--i": i } as React.CSSProperties}>
                <span aria-hidden="true" className="czat-nexus__haczyk" />
                {k}
              </li>
            ))}
          </ol>
          <p className="czat-nexus__wynik">
            <span>Zestawienie faktur w arkuszu XLSX</span>
            <span className="czat-nexus__pobierz">Pobierz</span>
          </p>
        </div>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
