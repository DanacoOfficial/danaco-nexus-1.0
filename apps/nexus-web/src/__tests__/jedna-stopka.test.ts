// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
// Jedna stopka i jeden pasek witryny (uwaga właściciela 5): żaden plik poza `witryna/`
// nie definiuje własnej stopki ani stałego paska nawigacji strony publicznej.

import { describe, expect, it } from "vitest";

const ZRODLA = import.meta.glob(["../landing/**/*.tsx", "../portal/**/*.tsx", "../demo/**/*.tsx", "../components/Login.tsx", "../App.tsx"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("jedna stopka i jeden pasek witryny", () => {
  it("poza witryna/ nie ma elementu <footer> ani stałego paska z logotypem", () => {
    const pliki = Object.entries(ZRODLA).filter(([sciezka]) => !sciezka.includes(".test."));
    expect(pliki.length).toBeGreaterThan(20);
    for (const [sciezka, tresc] of pliki) {
      expect(tresc, sciezka).not.toMatch(/<footer[\s>]/);
      expect(tresc, sciezka).not.toMatch(/<header[^>]*fixed inset-x-0 top-0/);
    }
  });
});
