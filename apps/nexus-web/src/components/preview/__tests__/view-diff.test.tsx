// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/view-diff.test.tsx
// Responsibility:   Implements view-diff.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WidokRoznic } from "../view-diff";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const zrodlo = { rodzaj: "projektKodu" as const, kontekst: "sklep" };
const serwer = "a\nstary wiersz\nc";
const moja = "a\nnowy wiersz\nc\nd";

function wiersz(tekst: string) {
  return screen.getByText(tekst).closest("tr") as HTMLElement;
}

describe("WidokRoznic", () => {
  it("oznacza usunięte znakiem − i dopisane znakiem +, nie tylko kolorem", () => {
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera={serwer} wersjaMoja={moja} zrodlo={zrodlo} />);
    const usuniety = wiersz("stary wiersz");
    const dopisany = wiersz("nowy wiersz");
    expect(usuniety.dataset.rodzaj).toBe("usuniete");
    expect(usuniety.textContent).toContain("−");
    expect(usuniety.className).toContain("roznice-wiersz-usuniete");
    expect(dopisany.dataset.rodzaj).toBe("dopisane");
    expect(dopisany.textContent).toContain("+");
    expect(dopisany.className).toContain("roznice-wiersz-dopisane");
    // odczyt dla czytników ekranu
    expect(within(usuniety).getByText("usunięty")).toBeTruthy();
    expect(within(dopisany).getByText("dopisany")).toBeTruthy();
  });

  it("legenda podaje liczby usuniętych i dopisanych wierszy", () => {
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera={serwer} wersjaMoja={moja} zrodlo={zrodlo} />);
    const legenda = screen.getByRole("list", { name: "Legenda" });
    expect(legenda.textContent).toContain("Wersja na serwerze – usunięte wiersze: 1");
    expect(legenda.textContent).toContain("Twoja wersja – dopisane wiersze: 2");
  });

  it("zaznaczone wiersze trafiają do rozmowy jako fragment różnic", () => {
    const naDolacz = vi.fn();
    render(<WidokRoznic sciezka="src/a.txt" wersjaSerwera={serwer} wersjaMoja={moja} zrodlo={zrodlo} naDolaczDoRozmowy={naDolacz} />);
    const dolacz = screen.getByRole("button", { name: "Dołącz do rozmowy" }) as HTMLButtonElement;
    expect(dolacz.disabled).toBe(true);
    fireEvent.click(within(wiersz("stary wiersz")).getByRole("checkbox"));
    fireEvent.click(within(wiersz("nowy wiersz")).getByRole("checkbox"));
    expect(dolacz.disabled).toBe(false);
    fireEvent.click(dolacz);
    expect(naDolacz).toHaveBeenCalledTimes(1);
    const [tekst, z] = naDolacz.mock.calls[0];
    expect(z).toEqual(zrodlo);
    expect(tekst).toContain("src/a.txt");
    expect(tekst).toContain("- stary wiersz");
    expect(tekst).toContain("+ nowy wiersz");
    expect(tekst).not.toContain("+ d");
  });

  it("zaznaczenie tekstu myszą zaznacza obejmowane wiersze", () => {
    const naDolacz = vi.fn();
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera={serwer} wersjaMoja={moja} zrodlo={zrodlo} naDolaczDoRozmowy={naDolacz} />);
    const komorka = wiersz("nowy wiersz").querySelector("[data-tresc]")!;
    const zakres = document.createRange();
    zakres.selectNodeContents(komorka);
    const zaznaczenie = window.getSelection()!;
    zaznaczenie.removeAllRanges();
    zaznaczenie.addRange(zakres);
    fireEvent.mouseUp(komorka);
    fireEvent.click(screen.getByRole("button", { name: "Dołącz do rozmowy" }));
    expect(naDolacz.mock.calls[0][0]).toContain("+ nowy wiersz");
    expect(naDolacz.mock.calls[0][0]).not.toContain("- stary wiersz");
  });

  it("kopiuje zaznaczone wiersze do schowka", async () => {
    const zapisz = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText: zapisz } });
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera={serwer} wersjaMoja={moja} zrodlo={zrodlo} />);
    fireEvent.click(within(wiersz("stary wiersz")).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Kopiuj zaznaczone" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledWith("- stary wiersz"));
    expect(await screen.findByText(/Skopiowano/)).toBeTruthy();
  });

  it("bez zaznaczenia kopiuje wszystkie zmiany", async () => {
    const zapisz = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText: zapisz } });
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera={serwer} wersjaMoja={moja} zrodlo={zrodlo} />);
    fireEvent.click(screen.getByRole("button", { name: "Kopiuj różnice" }));
    await waitFor(() => expect(zapisz).toHaveBeenCalledWith("- stary wiersz\n+ nowy wiersz\n+ d"));
  });

  it("wybór rozstrzygnięcia konfliktu wywołuje właściwe wywołania zwrotne", () => {
    const wywolania = { moja: vi.fn(), serwer: vi.fn(), scal: vi.fn(), wroc: vi.fn() };
    render(
      <WidokRoznic
        sciezka="a.txt"
        wersjaSerwera={serwer}
        wersjaMoja={moja}
        naZachowajMoja={wywolania.moja}
        naWezSerwerowa={wywolania.serwer}
        naScal={wywolania.scal}
        naWroc={wywolania.wroc}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Zachowaj moją wersję" }));
    fireEvent.click(screen.getByRole("button", { name: "Weź wersję z serwera" }));
    fireEvent.click(screen.getByRole("button", { name: "Scal ręcznie" }));
    fireEvent.click(screen.getByRole("button", { name: "Wróć do edycji" }));
    for (const w of Object.values(wywolania)) expect(w).toHaveBeenCalledTimes(1);
  });

  it("identyczne wersje: komunikat zamiast tabeli", () => {
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera="x" wersjaMoja="x" />);
    expect(screen.getByText("Obie wersje mają identyczną treść.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("zwija długie odcinki bez zmian i pozwala je rozwinąć", () => {
    const dlugi = Array.from({ length: 30 }, (_, i) => `wiersz ${i}`);
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera={dlugi.join("\n")} wersjaMoja={[...dlugi.slice(0, 15), "ZMIANA", ...dlugi.slice(16)].join("\n")} />);
    expect(screen.queryByText("wiersz 3")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /Pokaż niezmienione wiersze \(\d+\)/ })[0]);
    expect(screen.getByText("wiersz 3")).toBeTruthy();
  });

  it("wyświetla komunikat i wyłącza wybór podczas zapisu", () => {
    render(<WidokRoznic sciezka="a.txt" wersjaSerwera={serwer} wersjaMoja={moja} naZachowajMoja={() => {}} zapisywanie komunikat="Plik zmieniono." />);
    expect(screen.getByRole("alert").textContent).toBe("Plik zmieniono.");
    expect((screen.getByRole("button", { name: "Zachowaj moją wersję" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
