// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/nexus-one.ts
// Responsibility:   Implements nexus-one.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from "react";

import { startApi } from "./shell/start-api";

const SCHEMAT = "nexus://nexus-newtab/";
let znany: Promise<boolean> | null = null;

/** Odnośnik otwierający adres w Nexus One; tylko dla http(s), bo `chrome://` i `javascript:` przeglądarka odrzuca. */
export function adresWNexusOne(adres: string): string | null {
  try {
    const url = new URL(adres);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return `${SCHEMAT}?open=${encodeURIComponent(url.href)}`;
  } catch {
    return null;
  }
}

/** Czy konto ma przeglądarkę Nexus One; pytanie idzie raz na kartę, a błąd znaczy „nie”. */
export function useNexusOne(): boolean {
  const [polaczony, setPolaczony] = useState(false);
  useEffect(() => {
    let aktualny = true;
    znany ??= Promise.resolve()
      .then(() => startApi.nexusOne())
      .then((odpowiedz) => odpowiedz.polaczony)
      .catch(() => false);
    void znany.then((wynik) => {
      if (aktualny) setPolaczony(wynik);
    });
    return () => {
      aktualny = false;
    };
  }, []);
  return polaczony;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
