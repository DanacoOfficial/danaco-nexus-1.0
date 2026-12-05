// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/terminal-shell.test.tsx
// Responsibility:   Implements terminal-shell.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Klient terminala z zamockowanymi: xterm.js (dynamiczne importy), WebSocket i ResizeObserver.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import axe from "axe-core";
import { TerminalPowloki } from "../terminal-shell";
import { KOMUNIKATY_KODOW } from "../protocol";
import { dialogWJsdom } from "./dialog-jsdom";
import { FalszywyWebSocket, GOTOWE } from "./falszywy-web-socket";

dialogWJsdom();

const xterm = vi.hoisted(() => {
  class Terminal {
    static instancje: Terminal[] = [];
    static docelowe = { cols: 80, rows: 24 };
    cols = 80;
    rows = 24;
    options: Record<string, unknown>;
    textarea = document.createElement("textarea");
    zapisane: Array<string | Uint8Array> = [];
    wklejone: string[] = [];
    zaznaczenie = "";
    fokusy = 0;
    resety = 0;
    zwolniony = false;
    dane: ((tekst: string) => void) | null = null;
    binarne: ((tekst: string) => void) | null = null;
    rozmiar: ((r: { cols: number; rows: number }) => void) | null = null;
    klawisz: ((zdarzenie: KeyboardEvent) => boolean) | null = null;
    dodatki: unknown[] = [];
    constructor(opcje: Record<string, unknown>) {
      this.options = opcje;
      Terminal.instancje.push(this);
    }
    loadAddon(dodatek: { activate?: (t: Terminal) => void }) {
      this.dodatki.push(dodatek);
      dodatek.activate?.(this);
    }
    open() {}
    write(dane: string | Uint8Array) {
      this.zapisane.push(dane);
    }
    onData(cb: (tekst: string) => void) {
      this.dane = cb;
      return { dispose() {} };
    }
    onBinary(cb: (tekst: string) => void) {
      this.binarne = cb;
      return { dispose() {} };
    }
    onResize(cb: (r: { cols: number; rows: number }) => void) {
      this.rozmiar = cb;
      return { dispose() {} };
    }
    attachCustomKeyEventHandler(cb: (zdarzenie: KeyboardEvent) => boolean) {
      this.klawisz = cb;
    }
    hasSelection() {
      return this.zaznaczenie !== "";
    }
    getSelection() {
      return this.zaznaczenie;
    }
    paste(tekst: string) {
      this.wklejone.push(tekst);
    }
    focus() {
      this.fokusy += 1;
    }
    reset() {
      this.resety += 1;
    }
    dispose() {
      this.zwolniony = true;
    }
  }
  class FitAddon {
    term: Terminal | null = null;
    activate(t: Terminal) {
      this.term = t;
    }
    fit() {
      const t = this.term!;
      if (t.cols !== Terminal.docelowe.cols || t.rows !== Terminal.docelowe.rows) {
        t.cols = Terminal.docelowe.cols;
        t.rows = Terminal.docelowe.rows;
        t.rozmiar?.({ cols: t.cols, rows: t.rows });
      }
    }
  }
  class SearchAddon {
    szukane: string[] = [];
    findNext(fraza: string) {
      this.szukane.push(`dalej:${fraza}`);
      return true;
    }
    findPrevious(fraza: string) {
      this.szukane.push(`wstecz:${fraza}`);
      return true;
    }
    clearDecorations() {}
  }
  class WebLinksAddon {}
  return { Terminal, FitAddon, SearchAddon, WebLinksAddon };
});

vi.mock("@xterm/xterm", () => ({ Terminal: xterm.Terminal }));
vi.mock("@xterm/addon-fit", () => ({ FitAddon: xterm.FitAddon }));
vi.mock("@xterm/addon-search", () => ({ SearchAddon: xterm.SearchAddon }));
vi.mock("@xterm/addon-web-links", () => ({ WebLinksAddon: xterm.WebLinksAddon }));
vi.mock("@xterm/xterm/css/xterm.css", () => ({}));

let obserwatory: Array<() => void> = [];
class FalszywyResizeObserver {
  constructor(zwrotka: () => void) {
    obserwatory.push(zwrotka);
  }
  observe() {}
  disconnect() {}
  unobserve() {}
}

const gniazdo = (numer = 0) => FalszywyWebSocket.instancje[numer]!;
const terminal = (numer = 0) => xterm.Terminal.instancje[numer]!;
const dekoduj = (bajty: Uint8Array) => new TextDecoder().decode(bajty);

async function otworzTerminal(opcje: { limit?: number; polecenia?: unknown } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: opcje.polecenia !== undefined, json: async () => opcje.polecenia })),
  );
  const wynik = render(<TerminalPowloki projekt="demo" />);
  await waitFor(() => expect(FalszywyWebSocket.instancje.length).toBe(1));
  act(() => {
    gniazdo().otworz();
    gniazdo().ramka({ ...GOTOWE, limity: { terminale: opcje.limit ?? 2, bezczynnosc_s: 900 } });
  });
  return wynik;
}

beforeEach(() => {
  FalszywyWebSocket.wyczysc();
  xterm.Terminal.instancje = [];
  xterm.Terminal.docelowe = { cols: 80, rows: 24 };
  obserwatory = [];
  vi.stubGlobal("WebSocket", FalszywyWebSocket);
  vi.stubGlobal("ResizeObserver", FalszywyResizeObserver);
  vi.stubGlobal("requestAnimationFrame", (zwrotka: FrameRequestCallback) => {
    zwrotka(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 800 });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 400 });
  try {
    localStorage.setItem("nexus-terminal-samouczek", "1");
  } catch {
    /* brak pamięci */
  }
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete (HTMLElement.prototype as { offsetWidth?: number }).offsetWidth;
  delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
  try {
    localStorage.clear();
  } catch {
    /* brak pamięci */
  }
});

describe("terminal: połączenie", () => {
  it("łączy się z adresem projektu i pokazuje stan „Połączono”", async () => {
    await otworzTerminal();
    expect(gniazdo().url).toBe("ws://localhost:3000/api/terminal/projekty/demo");
    expect(screen.getByRole("status").textContent).toContain("Połączono");
  });

  it("wejście z klawiatury idzie jako ramka binarna, także znaki spoza ASCII", async () => {
    await otworzTerminal();
    act(() => terminal().dane!("ls żółć\r"));
    expect(dekoduj(gniazdo().binarne[0]!)).toBe("ls żółć\r");
  });

  it("wyjście powłoki trafia do terminala jako bajty", async () => {
    await otworzTerminal();
    act(() => gniazdo().bajty([104, 105]));
    expect(Array.from(terminal().zapisane[0] as Uint8Array)).toEqual([104, 105]);
  });

  it("po zmianie rozmiaru wysyła ramkę rozmiar", async () => {
    await otworzTerminal();
    expect(gniazdo().tekstowe).toContainEqual({ typ: "rozmiar", kolumny: 80, wiersze: 24 });
    xterm.Terminal.docelowe = { cols: 132, rows: 40 };
    act(() => obserwatory.forEach((zwrotka) => zwrotka()));
    expect(gniazdo().tekstowe).toContainEqual({ typ: "rozmiar", kolumny: 132, wiersze: 40 });
  });

  for (const kod of [4401, 4403, 4404, 4408, 4429]) {
    it(`kod zamknięcia ${kod} pokazuje w panelu polski komunikat`, async () => {
      await otworzTerminal();
      act(() => gniazdo().zerwij(kod));
      expect(within(screen.getByRole("alert")).getByText(KOMUNIKATY_KODOW[kod]!)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Uruchom ponownie" })).toBeTruthy();
    });
  }

  it("po zerwaniu łączy ponownie z ?sesja= i czyści ekran przed odtworzeniem wyjścia", async () => {
    await otworzTerminal();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    act(() => gniazdo().zerwij(1006));
    expect(screen.getByRole("status").textContent).toContain("Ponowna próba 1 za 1 s");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(FalszywyWebSocket.instancje).toHaveLength(2);
    expect(gniazdo(1).url).toContain(`?sesja=${GOTOWE.sesja}`);
    act(() => {
      gniazdo(1).otworz();
      gniazdo(1).ramka(GOTOWE);
    });
    expect(terminal().resety).toBe(1);
    expect(screen.getByRole("status").textContent).toContain("Połączono");
  });

  it("uruchomienie ponowne po zakończeniu sesji otwiera nowe połączenie w tej samej karcie", async () => {
    await otworzTerminal();
    act(() => gniazdo().zerwij(4408));
    fireEvent.click(screen.getByRole("button", { name: "Uruchom ponownie" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(2));
    expect(gniazdo(1).url).not.toContain("sesja=");
    expect(screen.getAllByRole("tab")).toHaveLength(1);
  });
});

describe("terminal: karty", () => {
  it("lista kart zawiera wyłącznie zakładki (axe: aria-required-children i aria-required-parent)", async () => {
    await otworzTerminal();
    fireEvent.click(screen.getByRole("button", { name: "Nowa karta" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(2));
    const lista = screen.getByRole("tablist");
    expect(Array.from(lista.children).every((dziecko) => dziecko.getAttribute("role") === "tab")).toBe(true);
    const wynik = await axe.run(lista, { runOnly: { type: "rule", values: ["aria-required-children", "aria-required-parent"] } });
    expect(wynik.violations).toEqual([]);
  });

  it("klawisz Delete na zakładce zamyka kartę kodem 1000 i przenosi fokus na sąsiednią", async () => {
    await otworzTerminal();
    fireEvent.click(screen.getByRole("button", { name: "Nowa karta" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(2));
    const zakladka = screen.getAllByRole("tab")[1]!;
    expect(zakladka.getAttribute("aria-keyshortcuts")).toBe("Delete");
    fireEvent.keyDown(zakladka, { key: "Delete" });
    expect(gniazdo(1).zamkniecie).toEqual({ kod: 1000 });
    expect(terminal(1).zwolniony).toBe(true);
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole("tab")[0]));
  });

  it("dodaje kartę z nowym połączeniem i przełącza się na nią", async () => {
    await otworzTerminal();
    fireEvent.click(screen.getByRole("button", { name: "Nowa karta" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(2));
    const karty = screen.getAllByRole("tab");
    expect(karty).toHaveLength(2);
    expect(karty[1]!.getAttribute("aria-selected")).toBe("true");
    expect(karty[1]!.textContent).toContain("Terminal 2");
  });

  it("zamknięcie karty wysyła zamknięcie 1000 i usuwa kartę", async () => {
    await otworzTerminal();
    fireEvent.click(screen.getByRole("button", { name: "Nowa karta" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(2));
    act(() => gniazdo(1).otworz());
    fireEvent.click(screen.getByRole("button", { name: "Zamknij kartę Terminal 2" }));
    expect(gniazdo(1).zamkniecie).toEqual({ kod: 1000 });
    expect(terminal(1).zwolniony).toBe(true);
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    expect(screen.getAllByRole("tab")[0]!.getAttribute("aria-selected")).toBe("true");
  });

  it("licznik pokazuje użycie limitu z ramki gotowe, a przy limicie nie da się dodać karty", async () => {
    await otworzTerminal({ limit: 2 });
    expect(screen.getByText("1 z 2 terminali")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nowa karta" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(2));
    expect(screen.getByText("2 z 2 terminali")).toBeTruthy();
    const dodaj = screen.getByRole("button", { name: "Nowa karta" });
    expect(dodaj.hasAttribute("disabled") || dodaj.getAttribute("aria-disabled") === "true").toBe(true);
    fireEvent.click(dodaj);
    expect(FalszywyWebSocket.instancje).toHaveLength(2);
  });

  it("strzałki przełączają karty, zamknięcie wszystkich pokazuje stan pusty z przyciskiem otwarcia", async () => {
    await otworzTerminal();
    fireEvent.click(screen.getByRole("button", { name: "Nowa karta" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(2));
    fireEvent.keyDown(screen.getAllByRole("tab")[1]!, { key: "ArrowLeft" });
    expect(screen.getAllByRole("tab")[0]!.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: "Zamknij kartę Terminal 1" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zamknij kartę Terminal 1" }));
    expect(screen.getByRole("button", { name: "Zamknij kartę Terminal 2" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zamknij kartę Terminal 2" }));
    expect(screen.queryByRole("button", { name: /Zamknij kartę/ })).toBeNull();
    expect(screen.getByText("Nie ma otwartych kart terminala.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Otwórz terminal" }));
    await waitFor(() => expect(FalszywyWebSocket.instancje).toHaveLength(3));
  });

  it("zamknięcie całego terminala kończy wszystkie połączenia kodem 1000", async () => {
    const { unmount } = await otworzTerminal();
    unmount();
    expect(gniazdo().zamkniecie).toEqual({ kod: 1000 });
    expect(terminal().zwolniony).toBe(true);
  });
});

describe("terminal: wykaz poleceń i skróty", () => {
  it("wybór polecenia wstawia tekst bez Enter i przenosi fokus do terminala", async () => {
    await otworzTerminal();
    const przed = terminal().fokusy;
    fireEvent.click(screen.getByRole("button", { name: /Polecenia/ }));
    fireEvent.click(screen.getByRole("option", { name: /^git status/ }));
    const wyslane = gniazdo().binarne.map(dekoduj).join("");
    expect(wyslane).toBe("git status");
    expect(wyslane).not.toMatch(/[\r\n]/);
    expect(terminal().fokusy).toBeGreaterThan(przed);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("bez połączenia wybór nic nie wysyła i pokazuje komunikat", async () => {
    await otworzTerminal();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    act(() => gniazdo().zerwij(1006));
    fireEvent.click(screen.getByRole("button", { name: /Polecenia/ }));
    fireEvent.click(screen.getByRole("option", { name: /^pwd/ }));
    expect(gniazdo().binarne).toHaveLength(0);
    expect(screen.getByRole("status").textContent).toContain("Terminal nie jest połączony");
  });

  it("polecenia spoza listy programów z serwera są nieaktywne", async () => {
    await otworzTerminal({ polecenia: ["ls", "pwd"] });
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/terminal/polecenia", expect.anything()));
    fireEvent.click(screen.getByRole("button", { name: /Polecenia/ }));
    await waitFor(() => expect(screen.getByRole("option", { name: /^top/ }).getAttribute("aria-disabled")).toBe("true"));
    expect(screen.getByRole("option", { name: /^ls/ }).getAttribute("aria-disabled")).toBeNull();
  });

  it("przycisk Przerwij wysyła Ctrl+C jako bajt 0x03", async () => {
    await otworzTerminal();
    fireEvent.click(screen.getByRole("button", { name: "Przerwij" }));
    expect(Array.from(gniazdo().binarne[0]!)).toEqual([3]);
  });

  it("Ctrl+C z klawiatury zostaje przerwaniem, a Ctrl+Shift+C kopiuje zaznaczenie", async () => {
    await otworzTerminal();
    const zapis = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: zapis, readText: vi.fn(async () => "wklejony") } });
    terminal().zaznaczenie = "zaznaczony tekst";
    const klawisz = (init: KeyboardEventInit) => terminal().klawisz!(new KeyboardEvent("keydown", { cancelable: true, ...init }));
    expect(klawisz({ key: "c", ctrlKey: true })).toBe(true);
    expect(klawisz({ key: "C", ctrlKey: true, shiftKey: true })).toBe(false);
    expect(zapis).toHaveBeenCalledWith("zaznaczony tekst");
    expect(klawisz({ key: "V", ctrlKey: true, shiftKey: true })).toBe(false);
    await waitFor(() => expect(terminal().wklejone).toEqual(["wklejony"]));
  });

  it("Shift+Tab oddaje fokus przeglądarce, a sam Tab zostaje w powłoce (uzupełnianie)", async () => {
    await otworzTerminal();
    const klawisz = (init: KeyboardEventInit) => terminal().klawisz!(new KeyboardEvent("keydown", { cancelable: true, ...init }));
    expect(klawisz({ key: "Tab", shiftKey: true })).toBe(false);
    expect(klawisz({ key: "Tab" })).toBe(true);
  });

  it("Ctrl+F otwiera wyszukiwanie w terminalu, a Enter szuka dalej", async () => {
    await otworzTerminal();
    const wynik = terminal().klawisz!(new KeyboardEvent("keydown", { key: "f", ctrlKey: true, cancelable: true }));
    expect(wynik).toBe(false);
    const pole = await screen.findByRole("textbox", { name: "Szukaj w terminalu" });
    fireEvent.change(pole, { target: { value: "błąd" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    const szukanie = terminal().dodatki.find((d) => d instanceof xterm.SearchAddon) as InstanceType<typeof xterm.SearchAddon>;
    expect(szukanie.szukane).toEqual(["dalej:błąd"]);
    fireEvent.keyDown(pole, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Szukaj w terminalu" })).toBeNull();
  });

  it("przycisk Wklej bez zgody na schowek pokazuje komunikat", async () => {
    await otworzTerminal();
    vi.stubGlobal("navigator", { ...navigator, clipboard: { readText: vi.fn(async () => Promise.reject(new Error("odmowa"))) } });
    fireEvent.click(screen.getByRole("button", { name: "Wklej" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("nie zezwala na odczyt schowka"));
  });
});

describe("terminal: motyw i ładowanie", () => {
  it("motyw pochodzi z żetonów i odświeża się po zmianie motywu aplikacji", async () => {
    await otworzTerminal();
    const przed = terminal().options.theme as Record<string, string>;
    expect(przed.background).toBeTruthy();
    expect(terminal().options.fontFamily).toContain("Cascadia Code");
    document.documentElement.style.setProperty("--code", "#123456");
    document.documentElement.classList.toggle("dark");
    await waitFor(() => expect((terminal().options.theme as Record<string, string>).background).toBe("#123456"));
    document.documentElement.style.removeProperty("--code");
    document.documentElement.classList.remove("dark");
  });

  it("xterm jest ładowany dynamicznie: żaden plik klienta nie importuje go statycznie", () => {
    const zrodla = import.meta.glob("../*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    for (const [plik, tresc] of Object.entries(zrodla)) {
      const statyczne = tresc.split("\n").filter((wiersz) => /^import\s+(?!type\b)[^"']*from\s+["']@xterm\//.test(wiersz) || /^import\s+["']@xterm\//.test(wiersz));
      expect(statyczne, plik).toEqual([]);
    }
  });
});

describe("terminal: samouczek przy pierwszym otwarciu", () => {
  it("pokazuje się raz, po zamknięciu nie wraca, a przycisk otwiera go ponownie", async () => {
    localStorage.removeItem("nexus-terminal-samouczek");
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => null })));
    const pierwszy = render(<TerminalPowloki projekt="demo" />);
    expect(screen.getByRole("dialog", { name: "Samouczek terminala" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pomiń" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem("nexus-terminal-samouczek")).toBe("1");
    pierwszy.unmount();

    render(<TerminalPowloki projekt="demo" />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Samouczek" }));
    expect(screen.getByRole("dialog", { name: "Samouczek terminala" })).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
