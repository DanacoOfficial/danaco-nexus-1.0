// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/sklad-portal.test.tsx
// Responsibility:   Implements sklad-portal.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Skład artykułów portalu: proza nie łamie wierszy w środku zdań, a zajawka nie dubluje
// pierwszego akapitu.
//
// Obie usterki wyszły dopiero na zrzucie gotowej strony — odpowiedź API mówiła wyłącznie
// tyle, że treść jest. Pliki źródłowe materiałów są zawijane na ok. 95 znakach dla
// czytelności w repozytorium, a `marked` z `breaks: true` zamieniał każde takie zawinięcie
// na `<br>`.

import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../components/markdown";
import zrodloWpisu from "../portal/pages/entry.tsx?raw";

const AKAPIT = "Pierwsze zdanie akapitu, zawinięte\nw pliku źródłowym na dwa wiersze.";

describe("renderowanie prozy", () => {
  it("pojedyncze zawinięcie wiersza nie staje się przełamaniem", () => {
    expect(renderMarkdown(AKAPIT, false)).not.toContain("<br");
  });

  it("w rozmowie przełamanie zostaje — tam użytkownik nacisnął Enter świadomie", () => {
    expect(renderMarkdown(AKAPIT)).toContain("<br");
  });

  it("pusty wiersz dalej rozdziela akapity w obu trybach", () => {
    const dwa = "Pierwszy akapit.\n\nDrugi akapit.";
    expect((renderMarkdown(dwa, false).match(/<p>/g) ?? []).length).toBe(2);
    expect((renderMarkdown(dwa).match(/<p>/g) ?? []).length).toBe(2);
  });
});

describe("zajawka na stronie wpisu", () => {
  it("nie jest rysowana, gdy jest po prostu wstępem artykułu", () => {
    // Zachowania nie da się sprawdzić bez zmontowania całej strony z trasowaniem portalu,
    // więc test pilnuje samego warunku — i tego, że pomocnicza w ogóle istnieje.
    expect(zrodloWpisu).toContain("!zaczynaSieOd(pozycja.body, pozycja.excerpt)");
    expect(zrodloWpisu).toContain("function zaczynaSieOd(");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
