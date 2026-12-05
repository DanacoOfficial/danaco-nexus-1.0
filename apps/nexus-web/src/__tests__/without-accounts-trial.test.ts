// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/without-accounts-trial.test.ts
// Responsibility:   Implements without-accounts-trial.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wejście bez konta i własne dokumenty prawne portalu zostały usunięte (umowa planów platformy):
// regulamin, prywatność, cookies i kontakt są w Nexus Home, a jedynym śladem „/wyprobuj” jest
// przekierowanie na zakładanie konta w account-home.ts. Treści portalu (docs/architecture/nexus/portal) pilnuje
// backend/tests/test_content_portal_without_accounts_trial.py.

import { describe, expect, it } from "vitest";

const ZRODLA = import.meta.glob(["../**/*.{ts,tsx}", "!../**/__tests__/**", "!../**/*.test.{ts,tsx}"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const ZAKAZANE = [
  /wej(ście|scie) bez rejestracji/i,
  /wypróbuj (nexusa )?bez rejestracji/i,
  /kont(o|a|em|ie) próbn/i,
  /okres(ie|u)? próbn/i,
  /dni próbnych/i,
  /plan(ie|y|ach)? (Osobist|Pro\b|Grup)/,
];

function naruszenia(pliki: Record<string, string>): string[] {
  return Object.entries(pliki).flatMap(([plik, tresc]) =>
    ZAKAZANE.filter((wzor) => wzor.test(tresc)).map((wzor) => `${plik}: ${wzor}`),
  );
}

describe("bez konta próbnego i własnych dokumentów prawnych", () => {
  it("kod aplikacji, strony i portalu nie zawiera sformułowań o koncie próbnym", () => {
    expect(Object.keys(ZRODLA).length).toBeGreaterThan(100);
    expect(naruszenia(ZRODLA)).toEqual([]);
  });

  it("portal nie trzyma własnych wersji regulaminu, polityki prywatności i cookies", () => {
    const wlasne = Object.keys(ZRODLA).filter((plik) => /tresc-prawna|strony\/(Regulamin|Prywatnosc|Cookies|Kontakt)\.tsx$/.test(plik));
    expect(wlasne).toEqual([]);
  });

  it("„/wyprobuj” występuje tylko w przekierowaniu na zakładanie konta", () => {
    const z_wyprobuj = Object.entries(ZRODLA)
      .filter(([, tresc]) => tresc.includes("/wyprobuj"))
      .map(([plik]) => plik);
    expect(z_wyprobuj).toEqual(["../account-home.ts"]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
