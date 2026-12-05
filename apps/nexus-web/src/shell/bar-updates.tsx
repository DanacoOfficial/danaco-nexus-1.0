// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/bar-updates.tsx
// Responsibility:   Implements bar-updates.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pasek „jest nowa wersja” nad rozmową.
//
// Nowa wersja zgłaszała się dotąd wyłącznie przyciskiem w stopce panelu rozmów. Pomiar na
// zbudowanym interfejsie (21.09.2026) pokazał, że panel ma na telefonie `visibility:
// hidden` — a telefon jest podstawowym miejscem tej aplikacji, bo klient to instalacja PWA.
// Znaczyło to, że użytkownik telefonu dowiadywał się o nowej wersji tylko wtedy, gdy sam
// otworzył szufladę z historią rozmów. Service worker sprawdza aktualizacje co godzinę,
// więc niezauważona aktualizacja potrafiła czekać dowolnie długo.
//
// Pasek stoi tam, gdzie „brak połączenia” i pasek planu — pod nagłówkiem, na każdej
// szerokości. Nie znika sam: zamknięcie jest decyzją użytkownika, a odświeżenie przeładuje
// aplikację, więc nie można go zrobić bez pytania.

import { useState } from "react";
import { usePwa } from "../pwa";
import { Button } from "../ui";

export function PasekAktualizacji() {
  const pwa = usePwa();
  const [schowany, setSchowany] = useState(false);
  if (!pwa.updateReady || schowany) return null;
  return (
    <div className="flex flex-nowrap items-center gap-x-3 border-b border-line/60 bg-accent-soft px-4 py-2 text-sm">
      <span className="shrink-0 font-medium whitespace-nowrap text-accent">Jest nowa wersja</span>
      {/* Na telefonie w wierszu mieści się tylko tyle, ile naprawdę trzeba powiedzieć. */}
      <span className="hidden min-w-0 flex-1 truncate text-muted sm:inline">
        Odświeżenie wczyta ją od razu. Rozmowy i pliki zostają na koncie.
      </span>
      <Button
        variant="primary"
        size="sm"
        className="ml-auto"
        onClick={pwa.update}
      >
        Odśwież
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setSchowany(true)}
      >
        Później
      </Button>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
