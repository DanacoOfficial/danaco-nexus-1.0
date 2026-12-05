// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/screen-logout.tsx
// Responsibility:   Implements screen-logout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ekran wylogowania: ujęcie „moment-wylogowanie” z pakietu ruchu zamiast skoku do logowania.
//
// Pakiet ruchu wydał osobne ujęcie na tę chwilę i jako jedyne nie było podpięte:
// kliknięcie „Wyloguj” gasiło aplikację natychmiast, bez żadnego domknięcia. Ujęcie trwa
// krócej niż sekundę — tyle, żeby wyjście wyglądało na wyjście, a nie na awarię.
//
// Zamknięcie sesji leci od razu (nie czeka na film); ekran tylko przykrywa ten moment.

import { EkranPrzejscia } from "../motion";

export function EkranWylogowania({ onKoniec }: { onKoniec: () => void }) {
  return (
    <EkranPrzejscia
      nazwa="moment-wylogowanie"
      etykieta="Wylogowywanie"
      onKoniec={onKoniec}
      bezpiecznikMs={1600}
      className="max-h-[40vh] w-auto"
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
