// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/text-dark.test.tsx
// Responsibility:   Implements text-dark.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PodgladPliku } from "../preview-file";
import { PodgladTekstu } from "../preview-text";

// Monaco nie działa w jsdom; CodeMirror 6 jest uruchamiany naprawdę.
vi.mock("../code-monaco", () => ({ default: () => <div data-testid="monaco">treść</div> }));

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
  vi.unstubAllGlobals();
});

describe("podgląd TXT w motywie ciemnym", () => {
  it("pokazuje treść w lekkim edytorze także przy klasie dark na dokumencie", async () => {
    document.documentElement.classList.add("dark");
    render(<PodgladTekstu tekst={"pierwszy wiersz\ndrugi wiersz"} jezyk="tekst" nazwa="notatki.txt" opcje={{ silnik: "codemirror", zawijanie: true }} />);
    await waitFor(() => expect(document.querySelector(".cm-content")?.textContent).toContain("drugi wiersz"));
    expect(document.querySelector(".cm-editor")).not.toBeNull();
  });

  it("plik TXT z serwera trafia do widoku, a nie do pustej ramki", async () => {
    document.documentElement.classList.add("dark");
    vi.stubGlobal("matchMedia", () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Zażółć gęślą jaźń")));
    render(<PodgladPliku zrodlo={{ rodzaj: "plikiRozmow", kontekst: "f1" }} sciezka="f1" nazwa="notatki.txt" mime="text/plain" />);
    await waitFor(() => expect(document.querySelector(".cm-content")?.textContent).toContain("Zażółć gęślą jaźń"));
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("nieudane wczytanie edytora daje komunikat zamiast pustego obszaru", async () => {
    vi.resetModules();
    vi.doMock("../code-monaco", () => {
      throw new Error("Failed to fetch dynamically imported module");
    });
    const { WidokKodu } = await import("../view-code");
    const zapis = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<WidokKodu wartosc="x" jezyk="tekst" tylkoOdczyt zawijanie silnik="monaco" etykieta="a.txt" />);
    expect((await screen.findByRole("alert")).textContent).toContain("Nie udało się wczytać edytora");
    expect(screen.getByRole("button", { name: "Spróbuj ponownie" })).toBeTruthy();
    zapis.mockRestore();
    vi.doUnmock("../code-monaco");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
