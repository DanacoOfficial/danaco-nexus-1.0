// Słownik wezwań do działania (docs/tresci/wezwania.md): jedno działanie — jedno brzmienie.
// Brzmienia wycofane nie wracają do kodu aplikacji; przyciski zakupu podają nazwę planu.

import { describe, expect, it } from "vitest";

const zrodla = import.meta.glob(["../**/*.tsx", "../**/*.ts", "!../**/*.test.ts", "!../**/*.test.tsx"], {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Brzmienia zastąpione przez słownik; w nawiasie — to, co obowiązuje. */
const WYCOFANE: Record<string, string> = {
  "Wejdź bez rejestracji": "Wypróbuj bez rejestracji",
  "Otwórz aplikację bez rejestracji": "Wypróbuj bez rejestracji",
  "Kup w aplikacji": "Wybierz plan …",
  "Zaloguj się do portalu": "Zaloguj się",
};

describe("słownik wezwań do działania", () => {
  it("kod aplikacji nie używa wycofanych brzmień", () => {
    const trafienia: string[] = [];
    for (const [plik, zrodlo] of Object.entries(zrodla)) {
      for (const [stare, nowe] of Object.entries(WYCOFANE)) {
        if ((zrodlo as string).includes(stare)) trafienia.push(`${plik}: „${stare}” → „${nowe}”`);
      }
    }
    expect(trafienia).toEqual([]);
  });

  it("przyciski zakupu na stronie produktu i w cenniku portalu podają nazwę planu", () => {
    expect(zrodla["../landing/sekcje.tsx"]).toContain("`Wybierz plan ${plan.nazwa}`");
    expect(zrodla["../portal/strony/Cennik.tsx"]).toContain("Wybierz plan {nazwa}");
    expect(zrodla["../landing/tresc.ts"]).not.toMatch(/przycisk: "Wybierz plan",/);
  });
});
