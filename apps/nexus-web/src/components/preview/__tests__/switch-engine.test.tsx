// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/switch-engine.test.tsx
// Responsibility:   Implements switch-engine.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EditorView } from "@codemirror/view";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EdytorPliku } from "../editor-file";
import { PodgladPliku } from "../preview-file";
import { odczytajSilnik } from "../engine-code";

vi.mock("../code-monaco", () => ({ default: ({ wartosc }: { wartosc: string }) => <div data-testid="monaco" data-silnik="monaco">{wartosc}</div> }));

const brakMedia = { matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} };
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => brakMedia);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const tresc = new TextEncoder().encode("linia").buffer as ArrayBuffer;

describe("przełącznik silnika w podglądzie i w edytorze", () => {
  it("podgląd: przełączenie na rozbudowany ładuje Monaco i zapamiętuje wybór po ponownym otwarciu", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("linia")));
    const zrodlo = { rodzaj: "plikiRozmow" as const, kontekst: "f1" };
    const { unmount } = render(<PodgladPliku zrodlo={zrodlo} sciezka="f1" nazwa="a.txt" mime="text/plain" />);
    await waitFor(() => expect(document.querySelector("[data-silnik=codemirror]")).not.toBeNull());
    fireEvent.click(screen.getByRole("combobox", { name: "Silnik edytora kodu" }));
    fireEvent.click(screen.getByRole("option", { name: "Rozbudowany" }));
    expect(await screen.findByTestId("monaco")).toBeTruthy();
    expect(localStorage.getItem("nexus-silnik-kodu")).toBe("monaco");
    unmount();
    render(<PodgladPliku zrodlo={zrodlo} sciezka="f1" nazwa="a.txt" mime="text/plain" />);
    expect(await screen.findByTestId("monaco")).toBeTruthy();
  });

  it("edytor: pasek narzędzi ma ten sam przełącznik i zapisuje ten sam klucz", async () => {
    render(
      <EdytorPliku
        zrodlo={{ rodzaj: "projektKodu", kontekst: "p" }}
        sciezka="a.txt"
        nazwa="a.txt"
        jezyk="tekst"
        rodzaj="tekst"
        dane={tresc}
        opcje={{ silnik: "codemirror", zawijanie: true }}
      />,
    );
    const lista = await screen.findByRole("combobox", { name: "Silnik edytora kodu" });
    expect(lista.textContent).toContain("Lekki");
    fireEvent.click(lista);
    fireEvent.click(screen.getByRole("option", { name: "Rozbudowany" }));
    expect(odczytajSilnik()).toBe("monaco");
  });

  it("przełączenie silnika w trakcie edycji zachowuje wpisany tekst i znacznik „zmieniony”", async () => {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("linia")));
    render(<PodgladPliku zrodlo={{ rodzaj: "projektKodu", kontekst: "p" }} sciezka="a.txt" nazwa="a.txt" mime="text/plain" />);
    fireEvent.click(await screen.findByRole("button", { name: "Edytuj" }));
    await waitFor(() => expect(document.querySelector(".cm-content[contenteditable=true]")).not.toBeNull());
    const widok = EditorView.findFromDOM(document.querySelector(".cm-editor") as HTMLElement)!;
    act(() => widok.dispatch({ changes: { from: 0, insert: "nowy " } }));
    expect((await screen.findByTestId("znacznik-zmian")).textContent).toBe("zmieniony");
    fireEvent.click(screen.getByRole("combobox", { name: "Silnik edytora kodu" }));
    fireEvent.click(screen.getByRole("option", { name: "Rozbudowany" }));
    expect((await screen.findByTestId("monaco")).textContent).toBe("nowy linia");
    expect(screen.getByTestId("znacznik-zmian")).toBeTruthy();
    expect(localStorage.getItem("nexus-silnik-kodu")).toBe("monaco");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
