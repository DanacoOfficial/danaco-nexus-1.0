// Reguła „Aurora nie na tekście” (DESIGN_SYSTEM, sekcje „Architektura tokenów” i „Aurora i delikatny neon”): gradient Aurory znaczy
// „AI pracuje” — znak, awatar asystenta, wysyłka, stan agenta — i nie jest kolorem tekstu.
// Jedyny wyjątek to druga połowa nagłówka strony produktu, i to tylko w motywie ciemnym:
// w jasnym ten sam tekst ma barwę treści, bo wypełniony Aurorą miał kontrast od 1,7:1.

import { describe, expect, it } from "vitest";

const zrodla = import.meta.glob(["../**/*.tsx", "../**/*.ts", "!../**/*.test.ts", "!../**/*.test.tsx"], {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Pliki, w których klasa może wystąpić, i ile razy. */
const WYJATKI: Record<string, number> = { "../landing/Landing.tsx": 1 };

async function arkusz(): Promise<string> {
  // Arkusz z dysku: vitest podaje pliki CSS jako puste moduły, także z `?raw`.
  const modul = "node:fs";
  const fs = (await import(/* @vite-ignore */ modul)) as {
    readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
  };
  return fs.readFileSync("src/styles.css", "utf-8");
}

describe("Aurora nie na tekście", () => {
  it("klasa aurora-tekst występuje tylko w nagłówku strony produktu", () => {
    const trafienia: Record<string, number> = {};
    for (const [plik, zrodlo] of Object.entries(zrodla)) {
      const liczba = (zrodlo as string).split("aurora-tekst").length - 1;
      if (liczba > 0) trafienia[plik] = liczba;
    }
    expect(trafienia).toEqual(WYJATKI);

    const wiersze = (zrodla["../landing/Landing.tsx"] as string).split("\n");
    const indeks = wiersze.findIndex((wiersz) => wiersz.includes("aurora-tekst"));
    expect(wiersze[indeks - 1]).toMatch(/<h1\b/);
  });

  it("w motywie jasnym aurora-tekst ma barwę treści zamiast gradientu", async () => {
    const css = await arkusz();
    const regula = css.match(/:root:not\(\.dark\) \.aurora-tekst \{([^}]*)\}/);
    expect(regula).not.toBeNull();
    const cialo = regula?.[1] ?? "";
    expect(cialo).toContain("background: none;");
    expect(cialo).toContain("-webkit-background-clip: border-box;");
    expect(cialo).toContain("background-clip: border-box;");
    expect(cialo).toContain("color: var(--fg);");
  });
});
