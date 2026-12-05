// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/targets-touch.test.tsx
// Responsibility:   Implements targets-touch.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PodgladPliku } from "../preview-file";

vi.mock("../view-code", async () => (await import("./mocks")).atrapaWidokuKodu());

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const DOTYK_W = "pointer-coarse:min-h-11";
const DOTYK_S = "pointer-coarse:min-w-11";

describe("pasek podglądu pliku – cele dotykowe", () => {
  it("przyciski paska mają 44 × 44 px na ekranie dotykowym, a przełącznik silnika 44 px wysokości", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("linia")));
    render(
      <PodgladPliku
        zrodlo={{ rodzaj: "plikiRozmow", kontekst: "f1" }}
        sciezka="a.txt"
        nazwa="a.txt"
        mime="text/plain"
        naEdycje={() => undefined}
        naZamknij={() => undefined}
      />,
    );
    await screen.findByRole("button", { name: "Edytuj" });
    for (const nazwa of ["Zawijanie wierszy", "Edytuj", "Pobierz", "Zamknij"]) {
      const element = screen.getByRole(nazwa === "Pobierz" ? "link" : "button", { name: nazwa });
      expect(element.className, nazwa).toContain(DOTYK_W);
      expect(element.className, nazwa).toContain(DOTYK_S);
    }
    const wybor = screen.getByRole("combobox", { name: "Silnik edytora kodu" });
    expect(wybor.closest("div.w-40")?.className).toContain("pointer-coarse:[&_[role=combobox]]:min-h-11");
  });

  it("karty widoku strony i markdown mają ten sam cel dotykowy", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<h1>x</h1>")));
    render(<PodgladPliku zrodlo={{ rodzaj: "plikiRozmow", kontekst: "f2" }} sciezka="b.html" nazwa="b.html" mime="text/html" />);
    const karta = await screen.findByRole("tab", { name: "Strona" });
    expect(karta.className).toContain(DOTYK_W);
    expect(karta.className).toContain(DOTYK_S);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
