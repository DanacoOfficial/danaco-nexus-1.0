// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/preview-markdown.test.tsx
// Responsibility:   Implements preview-markdown.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PodgladMarkdown } from "../preview-markdown";

vi.mock("../view-code", async () => (await import("./mocks")).atrapaWidokuKodu());
afterEach(cleanup);

const opcje = { silnik: "codemirror" as const, zawijanie: true };

describe("PodgladMarkdown", () => {
  it("usuwa skrypty, procedury zdarzeń i adresy javascript:", () => {
    const zlosliwy = '# Tytuł\n\n<script>window.x=1</script>\n<img src=x onerror="window.x=2">\n\n[kliknij](javascript:alert(1))';
    const { container } = render(<PodgladMarkdown tekst={zlosliwy} nazwa="a.md" opcje={opcje} />);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[onerror]")).toBeNull();
    expect(container.innerHTML).not.toMatch(/javascript:/i);
    expect(screen.getByRole("heading", { name: "Tytuł" })).toBeTruthy();
  });

  it("renderuje w klasie prose (markdown)", () => {
    const { container } = render(<PodgladMarkdown tekst="**tłusty**" nazwa="a.md" opcje={opcje} />);
    expect(container.querySelector(".markdown strong")?.textContent).toBe("tłusty");
  });

  it("ma trzy karty: Podgląd, Źródło, Obok siebie", () => {
    render(<PodgladMarkdown tekst="tekst" nazwa="a.md" opcje={opcje} />);
    const karty = screen.getAllByRole("tab").map((k) => k.textContent);
    expect(karty).toEqual(["Podgląd", "Źródło", "Obok siebie"]);
    expect(screen.getByRole("tablist").getAttribute("aria-label")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Obok siebie" }));
    expect(screen.getByTestId("kod")).toBeTruthy();
    expect(document.querySelector(".markdown")).not.toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Źródło" }));
    expect(document.querySelector(".markdown")).toBeNull();
  });

  it("odnośnik względny nie przenosi aplikacji, zewnętrzny otwiera nową kartę", () => {
    const { container } = render(<PodgladMarkdown tekst="[a](/czat) i [b](https://przyklad.pl)" nazwa="a.md" opcje={opcje} />);
    const [wewnetrzny, zewnetrzny] = Array.from(container.querySelectorAll("a"));
    expect(fireEvent.click(wewnetrzny)).toBe(false);
    expect(fireEvent.click(zewnetrzny)).toBe(true);
    expect(zewnetrzny.getAttribute("rel")).toContain("noopener");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
