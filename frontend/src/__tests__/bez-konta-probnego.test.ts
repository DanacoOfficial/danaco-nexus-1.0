// Wejście bez konta i własne dokumenty prawne portalu zostały usunięte (umowa planów platformy):
// regulamin, prywatność, cookies i kontakt są w Nexus Home, a jedynym śladem „/wyprobuj” jest
// przekierowanie na zakładanie konta w kontoHome.ts.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ZRODLA = import.meta.glob(["../**/*.{ts,tsx}", "!../**/__tests__/**", "!../**/*.test.{ts,tsx}"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const KATALOG_TRESCI = path.resolve(import.meta.dirname, "../../../docs/portal");
const TRESCI_PORTALU: Record<string, string> = Object.fromEntries(
  readdirSync(KATALOG_TRESCI, { recursive: true, encoding: "utf8" })
    .filter((plik) => plik.startsWith("tresci-") && plik.endsWith(".md"))
    .map((plik) => [plik, readFileSync(path.join(KATALOG_TRESCI, plik), "utf8")]),
);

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

  it("treści portalu nie zawierają sformułowań o koncie próbnym", () => {
    expect(Object.keys(TRESCI_PORTALU).length).toBeGreaterThan(10);
    expect(naruszenia(TRESCI_PORTALU)).toEqual([]);
  });

  it("portal nie trzyma własnych wersji regulaminu, polityki prywatności i cookies", () => {
    const wlasne = Object.keys(ZRODLA).filter((plik) => /tresc-prawna|strony\/(Regulamin|Prywatnosc|Cookies|Kontakt)\.tsx$/.test(plik));
    expect(wlasne).toEqual([]);
  });

  it("„/wyprobuj” występuje tylko w przekierowaniu na zakładanie konta", () => {
    const z_wyprobuj = Object.entries(ZRODLA)
      .filter(([, tresc]) => tresc.includes("/wyprobuj"))
      .map(([plik]) => plik);
    expect(z_wyprobuj).toEqual(["../kontoHome.ts"]);
  });
});
