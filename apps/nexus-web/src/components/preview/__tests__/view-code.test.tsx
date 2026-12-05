// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/view-code.test.tsx
// Responsibility:   Implements view-code.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorView } from "@codemirror/view";
import { domyslnySilnik, odczytajSilnik, zapamietajSilnik } from "../engine-code";

// Monaco nie działa w jsdom – atrapa modułu; CodeMirror 6 jest uruchamiany naprawdę.
vi.mock("../code-monaco", () => ({ default: () => <div data-testid="monaco" /> }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});
beforeEach(() => localStorage.clear());

describe("wybór silnika", () => {
  it("komputer dostaje Monaco, telefon CodeMirror", () => {
    vi.stubGlobal("matchMedia", (zapytanie: string) => ({ matches: zapytanie.includes("pointer: fine") }));
    expect(domyslnySilnik()).toBe("monaco");
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(domyslnySilnik()).toBe("codemirror");
  });

  it("wybór zapamiętuje się w localStorage", () => {
    zapamietajSilnik("codemirror");
    expect(localStorage.getItem("nexus-silnik-kodu")).toBe("codemirror");
    expect(odczytajSilnik()).toBe("codemirror");
    zapamietajSilnik("monaco");
    expect(odczytajSilnik()).toBe("monaco");
  });

  it("niedostępna pamięć przeglądarki nie psuje wyboru", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("zablokowana");
      },
      setItem: () => {
        throw new Error("zablokowana");
      },
    });
    expect(() => zapamietajSilnik("monaco")).not.toThrow();
    expect(["monaco", "codemirror"]).toContain(odczytajSilnik());
  });
});

describe("WidokKodu", () => {
  it("CodeMirror: pokazuje treść, numerację wierszy i tylko odczyt", async () => {
    const { WidokKodu } = await import("../view-code");
    const naZmiane = vi.fn();
    render(
      <WidokKodu wartosc={"print(1)\nprint(2)"} jezyk="python" tylkoOdczyt zawijanie={false} etykieta="a.py" silnik="codemirror" naZmiane={naZmiane} />,
    );
    await waitFor(() => expect(document.querySelector(".cm-content")).not.toBeNull());
    expect(document.querySelector(".cm-content")?.textContent).toContain("print(2)");
    expect(document.querySelector(".cm-lineNumbers")).not.toBeNull();
    expect(screen.getByLabelText("a.py")).toBeTruthy();
    expect(document.querySelector("[data-silnik=codemirror]")).not.toBeNull();
  });

  it("CodeMirror: w odczycie treść podąża za wartością", async () => {
    const { WidokKodu } = await import("../view-code");
    const { rerender } = render(<WidokKodu wartosc="jeden" jezyk="tekst" tylkoOdczyt zawijanie silnik="codemirror" etykieta="a.txt" />);
    await waitFor(() => expect(document.querySelector(".cm-content")?.textContent).toBe("jeden"));
    rerender(<WidokKodu wartosc="dwa" jezyk="tekst" tylkoOdczyt zawijanie silnik="codemirror" etykieta="a.txt" />);
    await waitFor(() => expect(document.querySelector(".cm-content")?.textContent).toBe("dwa"));
  });

  it("CodeMirror: w edycji opóźniony render nie cofa wpisanego tekstu, a nowa rewizja podmienia treść", async () => {
    const { WidokKodu } = await import("../view-code");
    const naZmiane = vi.fn();
    const wlasc = { jezyk: "tekst" as const, tylkoOdczyt: false, zawijanie: true, silnik: "codemirror" as const, etykieta: "a.txt", naZmiane };
    const { rerender } = render(<WidokKodu {...wlasc} wartosc="jeden" rewizja={0} />);
    await waitFor(() => expect(document.querySelector(".cm-content")).not.toBeNull());
    const widok = EditorView.findFromDOM(document.querySelector(".cm-editor") as HTMLElement)!;
    widok.dispatch({ changes: { from: 3, insert: " i pół" } });
    expect(naZmiane).toHaveBeenLastCalledWith("jed i półen");
    // rodzic renderuje jeszcze z poprzednią wartością (opóźnienie stanu Reacta)
    rerender(<WidokKodu {...wlasc} wartosc="jeden" rewizja={0} />);
    expect(widok.state.doc.toString()).toBe("jed i półen");
    rerender(<WidokKodu {...wlasc} wartosc="z serwera" rewizja={1} />);
    await waitFor(() => expect(widok.state.doc.toString()).toBe("z serwera"));
  });

  it("wybiera Monaco na żądanie", async () => {
    const { WidokKodu } = await import("../view-code");
    render(<WidokKodu wartosc="x" jezyk="tekst" tylkoOdczyt zawijanie silnik="monaco" etykieta="a.txt" />);
    expect(await screen.findByTestId("monaco")).toBeTruthy();
  });

  it("przełącznik silnika zgłasza wybór", async () => {
    const { PrzelacznikSilnika } = await import("../view-code");
    const zmien = vi.fn();
    render(<PrzelacznikSilnika silnik="monaco" naZmiane={zmien} />);
    fireEvent.click(screen.getByRole("combobox", { name: "Silnik edytora kodu" }));
    fireEvent.click(screen.getByRole("option", { name: /^Lekki/ }));
    expect(zmien).toHaveBeenCalledWith("codemirror");
    expect(document.querySelector("select")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
