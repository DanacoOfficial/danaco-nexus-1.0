import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { REGULAMIN } from "../tresc-prawna";
import { Regulamin } from "./Regulamin";

const WERSJA_12 = {
  dokument: "regulamin",
  tytul: "Regulamin",
  wersja: "1.2",
  od: "28 września 2026",
  do: "28 września 2026",
  zrodlo: { plik: "frontend/src/portal/tresc-prawna.ts", commit: "e9ceffe", data: "2026-09-28" },
  sekcje: [{ id: "postanowienia", tytul: "1. Postanowienia ogólne", tresc: "Treść wersji 1.2." }],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("strona dokumentu — wersje archiwalne", () => {
  it("pokazuje obowiązującą wersję i wykaz wcześniejszych", () => {
    window.history.replaceState(null, "", "/portal/regulamin");
    render(<Regulamin />);
    expect(screen.getByText(`Wersja ${REGULAMIN.wersja} · obowiązuje od ${REGULAMIN.obowiazujeOd}`)).toBeTruthy();
    const wykaz = screen.getByRole("navigation", { name: "Wcześniejsze wersje" });
    expect(within(wykaz).getAllByRole("link").map((odsylacz) => odsylacz.getAttribute("href"))).toEqual([
      "/portal/regulamin?wersja=1.2",
      "/portal/regulamin?wersja=1.1",
      "/portal/regulamin?wersja=1.0",
    ]);
    expect(wykaz.textContent).toContain("obowiązywała od 20 września 2026 do 28 września 2026");
  });

  it("z ?wersja= wczytuje ostatnie brzmienie tej wersji i odsyła do obowiązującej", async () => {
    window.history.replaceState(null, "", "/portal/regulamin?wersja=1.2");
    const pobierz = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: true, json: async () => WERSJA_12 } as unknown as Response);
    render(<Regulamin />);
    expect(pobierz).toHaveBeenCalledWith("/prawne/regulamin-1.2.json");
    expect(screen.getByText("Wersja 1.2 · obowiązywała od 28 września 2026 do 28 września 2026")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("heading", { name: "1. Postanowienia ogólne" })).toBeTruthy());
    expect(screen.getByText("Treść wersji 1.2.")).toBeTruthy();
    const nota = screen.getByRole("note");
    expect(nota.textContent).toContain("ostatnie brzmienie wersji 1.2");
    expect(within(nota).getByRole("link").getAttribute("href")).toBe("/portal/regulamin");
    // W wykazie oglądana wersja jest zaznaczona, a obowiązująca ma odsyłacz.
    const wykaz = screen.getByRole("navigation", { name: "Wcześniejsze wersje" });
    expect(within(wykaz).getByText("Wersja 1.2").getAttribute("aria-current")).toBe("page");
    expect(within(wykaz).getByRole("link", { name: `Wersja ${REGULAMIN.wersja}` }).getAttribute("href")).toBe(
      "/portal/regulamin",
    );
  });

  it("błąd wczytania archiwum mówi o nim wprost", async () => {
    window.history.replaceState(null, "", "/portal/regulamin?wersja=1.1");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false } as unknown as Response);
    render(<Regulamin />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Nie udało się wczytać wersji 1.1"));
  });

  it("nieznana wersja w adresie zostawia obowiązującą", () => {
    window.history.replaceState(null, "", "/portal/regulamin?wersja=9.9");
    const pobierz = vi.spyOn(globalThis, "fetch");
    render(<Regulamin />);
    expect(pobierz).not.toHaveBeenCalled();
    expect(screen.getByText(`Wersja ${REGULAMIN.wersja} · obowiązuje od ${REGULAMIN.obowiazujeOd}`)).toBeTruthy();
  });
});
