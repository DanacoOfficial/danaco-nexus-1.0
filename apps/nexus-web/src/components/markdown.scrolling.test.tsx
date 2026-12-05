// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/markdown.scrolling.test.tsx
// Responsibility:   Implements markdown.scrolling.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Markdown, renderMarkdown } from "./markdown";

const TABELE = "## Kategorie danych\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\nTekst.\n\n| C | D |\n|---|---|\n| 3 | 4 |\n";

describe("przewijanie w Markdown dostępne z klawiatury", () => {
  it("tabela leży w obszarze z fokusem, rolą region i nazwą", () => {
    const kontener = document.createElement("div");
    kontener.innerHTML = renderMarkdown(TABELE, false);
    const obszary = kontener.querySelectorAll<HTMLElement>(".tabela-przewijana");
    expect(obszary).toHaveLength(2);
    obszary.forEach((obszar) => {
      expect(obszar.getAttribute("tabindex")).toBe("0");
      expect(obszar.getAttribute("role")).toBe("region");
      expect(obszar.firstElementChild?.tagName).toBe("TABLE");
    });
    expect(obszary[0].getAttribute("aria-label")).toBe("Tabela: Kategorie danych");
    expect(obszary[1].getAttribute("aria-label")).toBe("Tabela: Kategorie danych (2)");
  });

  it("tabela bez nagłówka przed nią dostaje nazwę z nagłówków kolumn, a tabele o tych samych kolumnach różni pierwsza komórka", () => {
    const kontener = document.createElement("div");
    kontener.innerHTML = renderMarkdown("| Kategoria | Cel |\n|---|---|\n| a | b |\n\n| Kategoria | Cel |\n|---|---|\n| c | d |\n", false);
    const nazwy = [...kontener.querySelectorAll(".tabela-przewijana")].map((e) => e.getAttribute("aria-label"));
    expect(nazwy).toEqual(["Tabela: Kategoria, Cel – a", "Tabela: Kategoria, Cel – c"]);
  });

  it("ta sama nazwa w jednym wywołaniu dostaje numer", () => {
    const kontener = document.createElement("div");
    kontener.innerHTML = renderMarkdown("## Dane\n\n| A |\n|---|\n| 1 |\n\n| A |\n|---|\n| 2 |\n", false);
    const nazwy = [...kontener.querySelectorAll(".tabela-przewijana")].map((e) => e.getAttribute("aria-label"));
    expect(nazwy).toEqual(["Tabela: Dane", "Tabela: Dane (2)"]);
  });

  it("blok kodu przyjmuje fokus", () => {
    const { container } = render(<Markdown text={"```\nlinia\n```"} />);
    expect(container.querySelector("pre")?.getAttribute("tabindex")).toBe("0");
  });

  it("oczyszczanie nadal usuwa skrypty i formularze", () => {
    const html = renderMarkdown('<script>alert(1)</script><form><input></form>\n\n| A |\n|---|\n| 1 |', false);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<form");
    expect(html).toContain("tabela-przewijana");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
