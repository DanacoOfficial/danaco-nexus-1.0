// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/selection-code.test.tsx
// Responsibility:   Implements selection-code.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorView } from "@codemirror/view";
import { PodgladPliku } from "../preview-file";
import { WidokKodu } from "../view-code";
import { tekstZaznaczenia } from "../selection";

const brakMedia = { matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} };
// jsdom nie mierzy tekstu; CodeMirror rysuje zaznaczenie na podstawie prostokątów zakresu.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => brakMedia);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const widok = () => EditorView.findFromDOM(document.querySelector(".cm-editor") as HTMLElement)!;
const zaznacz = async (od: number, doo: number) => {
  await waitFor(() => expect(document.querySelector(".cm-editor")).not.toBeNull());
  act(() => widok().dispatch({ selection: { anchor: od, head: doo } }));
};

describe("tekstZaznaczenia", () => {
  it("opisuje plik i wiersze oraz ogradza kod", () => {
    expect(tekstZaznaczenia("a.py", { tekst: "x = 1", odWiersza: 3, doWiersza: 3 }, "python")).toBe("Fragment pliku a.py (wiersz 3):\n```python\nx = 1\n```");
    expect(tekstZaznaczenia("a.txt", { tekst: "a\nb", odWiersza: 2, doWiersza: 4 })).toBe("Fragment pliku a.txt (wiersze 2–4):\n```\na\nb\n```");
  });
  it("dłuższe ogrodzenie, gdy fragment sam zawiera potrójne grawisy", () => {
    expect(tekstZaznaczenia("a.md", { tekst: "```js\nx\n```", odWiersza: 1, doWiersza: 3 })).toMatch(/^Fragment pliku a\.md \(wiersze 1–3\):\n````\n```js/);
  });
});

describe("zaznaczenie w edytorze (CodeMirror)", () => {
  it("pasek pojawia się po zaznaczeniu, znika po odznaczeniu", async () => {
    render(<WidokKodu wartosc={"alfa\nbeta\ngamma"} jezyk="tekst" tylkoOdczyt zawijanie silnik="codemirror" etykieta="a.txt" />);
    expect(screen.queryByRole("toolbar", { name: "Zaznaczony fragment" })).toBeNull();
    await zaznacz(0, 4);
    expect((await screen.findByTestId("opis-zaznaczenia")).textContent).toContain("4 zn.");
    act(() => widok().dispatch({ selection: { anchor: 2 } }));
    await waitFor(() => expect(screen.queryByRole("toolbar", { name: "Zaznaczony fragment" })).toBeNull());
  });

  it("„Dołącz do rozmowy” przekazuje fragment z numerami wierszy", async () => {
    const dolacz = vi.fn();
    render(<WidokKodu wartosc={"alfa\nbeta\ngamma"} jezyk="tekst" tylkoOdczyt zawijanie silnik="codemirror" etykieta="a.txt" naDolaczZaznaczenie={dolacz} />);
    await zaznacz(5, 15);
    fireEvent.click(await screen.findByRole("button", { name: "Dołącz do rozmowy" }));
    expect(dolacz).toHaveBeenCalledWith({ tekst: "beta\ngamma", odWiersza: 2, doWiersza: 3 });
    expect(screen.getByRole("status").textContent).toContain("Dołączono do rozmowy");
  });

  it("zaznaczenie kończące się na początku wiersza nie liczy tego wiersza", async () => {
    const dolacz = vi.fn();
    render(<WidokKodu wartosc={"alfa\nbeta\ngamma"} jezyk="tekst" tylkoOdczyt zawijanie silnik="codemirror" etykieta="a.txt" naDolaczZaznaczenie={dolacz} />);
    await zaznacz(0, 5);
    fireEvent.click(await screen.findByRole("button", { name: "Dołącz do rozmowy" }));
    expect(dolacz).toHaveBeenCalledWith({ tekst: "alfa\n", odWiersza: 1, doWiersza: 1 });
  });

  it("„Kopiuj” zapisuje zaznaczony tekst w schowku", async () => {
    const zapisz = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: zapisz } });
    render(<WidokKodu wartosc={"alfa\nbeta"} jezyk="tekst" tylkoOdczyt zawijanie silnik="codemirror" etykieta="a.txt" />);
    await zaznacz(0, 4);
    expect(screen.queryByRole("button", { name: "Dołącz do rozmowy" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Kopiuj" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledWith("alfa"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Skopiowano"));
  });
});

describe("PodgladPliku – dołączenie zaznaczenia do rozmowy", () => {
  it("host dostaje nagłówek z nazwą pliku, wiersze i źródło", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("def f():\n    return 1\n")));
    const naDolaczDoRozmowy = vi.fn();
    const zrodlo = { rodzaj: "projektKodu" as const, kontekst: "sklep" };
    render(<PodgladPliku zrodlo={zrodlo} sciezka="src/a.py" nazwa="a.py" mime="text/x-python" naDolaczDoRozmowy={naDolaczDoRozmowy} />);
    await zaznacz(0, 8);
    fireEvent.click(await screen.findByRole("button", { name: "Dołącz do rozmowy" }));
    expect(naDolaczDoRozmowy).toHaveBeenCalledWith("Fragment pliku a.py (wiersz 1):\n```python\ndef f():\n```", zrodlo);
  });

  it("bez hosta pasek ma tylko „Kopiuj”", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("tekst")));
    render(<PodgladPliku zrodlo={{ rodzaj: "plikiRozmow", kontekst: "f" }} sciezka="f" nazwa="a.txt" mime="text/plain" />);
    await zaznacz(0, 2);
    expect(await screen.findByRole("button", { name: "Kopiuj" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Dołącz do rozmowy" })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
