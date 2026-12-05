// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/minor-fixes.test.tsx
// Responsibility:   Implements minor-fixes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta 4.15 (strona produktu): podpisy pokazu instalacji, katalog narzędzi bez identyfikatorów,
// kalkulator grupy bez akapitu w liście opisów, cele dotykowe stopki i kropek karuzeli.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DZIEDZINY } from "../data/tools";
import { PokazInstalacji } from "./show-installation";
import { Stopka } from "./landing";


afterEach(cleanup);

describe("pokaz instalacji", () => {
  it("atrapa przeglądarki ma przycisk „Zainstaluj”, a podpis etapu – „Kliknięcie”", () => {
    const { container } = render(<PokazInstalacji />);
    expect(container.textContent).not.toContain("POBIERAM");
    expect(container.querySelector(".pokaz__monit-zainstaluj")?.textContent).toBe("Zainstaluj");
    expect(screen.getByText("Kliknięcie „Pobierz Nexus”")).toBeTruthy();
    expect(container.textContent).not.toContain("Klik „");
  });
});

describe("katalog narzędzi na stronie produktu", () => {
  it("opisy i przykłady nie zawierają identyfikatorów ani nazw środowisk", () => {
    for (const dziedzina of DZIEDZINY) {
      for (const narzedzie of dziedzina.narzedzia) {
        const tekst = `${narzedzie.opis} ${narzedzie.przyklad}`;
        expect(tekst, narzedzie.id).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
        expect(tekst, narzedzie.id).not.toContain("(dzwiek)");
      }
    }
  });
});

describe("cele dotykowe", () => {
  it("odsyłacze stopki mają min-h-11 przy wskaźniku dotykowym", () => {
    const { container } = render(<Stopka />);
    const odsylacze = [...container.querySelectorAll("a.stopka-odsylacz")];
    expect(odsylacze.length).toBeGreaterThan(5);
    for (const a of odsylacze) expect(a.className).toContain("pointer-coarse:min-h-11");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
