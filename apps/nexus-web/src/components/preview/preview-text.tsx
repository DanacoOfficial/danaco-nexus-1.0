// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/preview-text.tsx
// Responsibility:   Implements preview-text.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd tekstu i kodu: numeracja wierszy, Ctrl+F, zawijanie, podświetlanie składni (tylko odczyt).

import { WidokKodu } from "./view-code";
import type { OpcjeKodu } from "./types";
import type { JezykKodu } from "./sources";

export function PodgladTekstu({
  tekst,
  jezyk,
  nazwa,
  opcje,
}: {
  tekst: string;
  jezyk: JezykKodu;
  nazwa: string;
  opcje: OpcjeKodu;
}) {
  return (
    <div className="size-full min-h-0">
      <WidokKodu
        wartosc={tekst}
        jezyk={jezyk}
        tylkoOdczyt
        zawijanie={opcje.zawijanie}
        silnik={opcje.silnik}
        naDolaczZaznaczenie={opcje.naDolaczZaznaczenie && ((zaznaczenie) => opcje.naDolaczZaznaczenie?.(zaznaczenie, jezyk))}
        etykieta={`Treść pliku ${nazwa} (tylko do odczytu)`}
      />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
