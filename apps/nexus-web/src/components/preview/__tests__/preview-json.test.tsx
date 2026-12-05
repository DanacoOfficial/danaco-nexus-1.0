// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/preview-json.test.tsx
// Responsibility:   Implements preview-json.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analizujJson } from "../json";
import { PodgladJson } from "../preview-json";

vi.mock("../view-code", async () => (await import("./mocks")).atrapaWidokuKodu());
afterEach(cleanup);

const opcje = { silnik: "codemirror" as const, zawijanie: true };

describe("analizujJson", () => {
  it("poprawny dokument", () => {
    expect(analizujJson('{"a":[1,2,{"b":null}]}')).toEqual({ ok: true, wartosc: { a: [1, 2, { b: null }] } });
  });

  it("podaje wiersz i kolumnę błędu w wielu wierszach", () => {
    const wynik = analizujJson('{\n  "a": 1,\n  "b": ,\n  "c": 3\n}');
    expect(wynik).toMatchObject({ ok: false, wiersz: 3, kolumna: 8 });
  });

  it("brak zamknięcia to koniec danych w ostatnim wierszu", () => {
    const wynik = analizujJson('{"a": 1');
    expect(wynik).toMatchObject({ ok: false, wiersz: 1, kolumna: 8 });
    expect(wynik.ok === false && wynik.komunikat).toMatch(/koniec danych/);
  });

  it("pojedyncze cudzysłowy i końcowy przecinek to błąd", () => {
    expect(analizujJson("{'a': 1}")).toMatchObject({ ok: false, wiersz: 1, kolumna: 2 });
    expect(analizujJson('[1,2,]')).toMatchObject({ ok: false, wiersz: 1, kolumna: 6 });
  });

  it("dane po końcu dokumentu i znak BOM", () => {
    expect(analizujJson('{} x')).toMatchObject({ ok: false, wiersz: 1, kolumna: 4 });
    expect(analizujJson('﻿{"a":1}').ok).toBe(true);
  });

  it("zgadza się z JSON.parse w sprawie poprawności", () => {
    for (const tekst of ["", " ", "01", "1.", '"a\nb"', '{"a" 1}', "nul", "[", "]", '"\\x"', "-", "1e", "true", '"ok"', "  [ ]  "]) {
      let zgodne = true;
      try {
        JSON.parse(tekst);
      } catch {
        zgodne = false;
      }
      expect(analizujJson(tekst).ok, JSON.stringify(tekst)).toBe(zgodne);
    }
  });
});

describe("PodgladJson", () => {
  it("pokazuje błąd z numerem wiersza i kolumny oraz samo źródło", () => {
    render(<PodgladJson tekst={'{\n "a": 1,\n "b": ,\n}'} nazwa="dane.json" opcje={opcje} />);
    expect(screen.getByRole("alert").textContent).toMatch(/w wierszu 3, kolumnie 7/);
    expect(screen.queryByRole("tab", { name: "Drzewo" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Źródło" }).getAttribute("aria-selected")).toBe("true");
  });

  it("rysuje drzewo i pozwala zwijać gałęzie", () => {
    render(<PodgladJson tekst={'{"klient":{"imie":"Ola","wiek":30},"tagi":["a","b"]}'} nazwa="dane.json" opcje={opcje} />);
    const gałąź = screen.getByRole("button", { name: /„klient”/ });
    expect(gałąź.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/„Ola”/)).toBeTruthy();
    fireEvent.click(gałąź);
    expect(gałąź.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(/„Ola”/)).toBeNull();
  });

  it("karta Sformatowany pokazuje wcięty zapis", () => {
    render(<PodgladJson tekst={'{"a":1}'} nazwa="dane.json" opcje={opcje} />);
    fireEvent.click(screen.getByRole("tab", { name: "Sformatowany" }));
    expect((screen.getByTestId("kod") as HTMLTextAreaElement).value).toBe('{\n  "a": 1\n}');
  });

  it("karty obsługują strzałki", () => {
    render(<PodgladJson tekst="[1]" nazwa="a.json" opcje={opcje} />);
    const drzewo = screen.getByRole("tab", { name: "Drzewo" });
    fireEvent.keyDown(drzewo, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Sformatowany" }).getAttribute("aria-selected")).toBe("true");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
