// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/one-footer.test.ts
// Responsibility:   Implements one-footer.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Jedna stopka i jeden pasek witryny (uwaga właściciela 5): żaden plik poza `website/`
// nie definiuje własnej stopki ani stałego paska nawigacji strony publicznej.

import { describe, expect, it } from "vitest";

const ZRODLA = import.meta.glob(["../landing/**/*.tsx", "../portal/**/*.tsx", "../demo/**/*.tsx", "../components/login.tsx", "../app.tsx"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("jedna stopka i jeden pasek witryny", () => {
  it("poza website/ nie ma elementu <footer> ani stałego paska z logotypem", () => {
    const pliki = Object.entries(ZRODLA).filter(([sciezka]) => !sciezka.includes(".test."));
    expect(pliki.length).toBeGreaterThan(20);
    for (const [sciezka, tresc] of pliki) {
      expect(tresc, sciezka).not.toMatch(/<footer[\s>]/);
      expect(tresc, sciezka).not.toMatch(/<header[^>]*fixed inset-x-0 top-0/);
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
