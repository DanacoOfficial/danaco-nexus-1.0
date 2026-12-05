// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/palette.test.tsx
// Responsibility:   Implements palette.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Paleta poleceń (Ctrl K): pole „Szukaj albo wpisz polecenie” pokazywało zawsze pełną listę,
// bez względu na to, co wpisano — zawężanie nie było nigdzie podpięte.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConversationSummary } from "../api";
import type { NavEntry } from "../shell/module-nav";
import { Paleta } from "../shell/palette";
import { ChatIcon } from "../shell/icons";

const zawartosc = vi.fn();
const katalogi = vi.fn();
const utworzKatalog = vi.fn();
const projektyKodu = vi.fn();
const utworzStrone = vi.fn();

vi.mock("../modules/files/api", () => ({
  plikiApi: {
    zawartosc: (...argumenty: unknown[]) => zawartosc(...argumenty),
    katalogi: () => katalogi(),
    utworzKatalog: (...argumenty: unknown[]) => utworzKatalog(...argumenty),
  },
}));
vi.mock("../modules/code/api", () => ({ kodApi: { projects: () => projektyKodu() } }));
vi.mock("../modules/pages/api", () => ({ sitesApi: { create: (...argumenty: unknown[]) => utworzStrone(...argumenty) } }));

beforeEach(() => {
  zawartosc.mockResolvedValue({ pliki: [], przestrzen: {} });
  katalogi.mockResolvedValue([]);
  utworzKatalog.mockResolvedValue({});
  projektyKodu.mockResolvedValue([]);
  utworzStrone.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// jsdom nie ma `HTMLDialogElement.close()`, a paleta zamyka się nim po uruchomieniu pozycji.
const bezZamkniecia = typeof HTMLDialogElement.prototype.close !== "function";
beforeAll(() => {
  if (bezZamkniecia) {
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
});
afterAll(() => {
  if (bezZamkniecia) Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

const WPISY: NavEntry[] = [
  { id: "poczta", label: "Poczta", description: "Skrzynki, wiadomości i odpowiedzi", icon: ChatIcon },
  { id: "glos", label: "Głos", description: "Rozmowa głosowa z asystentem", icon: ChatIcon },
  { id: "kalendarz", label: "Kalendarz", description: "Spotkania i terminy", icon: ChatIcon },
  { id: "pliki", label: "Pliki", description: "Dokumenty, zdjęcia i katalogi", icon: ChatIcon },
];
const ROZMOWY: ConversationSummary[] = [
  { id: "r1", title: "Umowa najmu lokalu", updated_at: "2026-09-20T10:00:00+02:00", active: false },
];

function otworz(
  onSelectEntry: (id: string) => void = () => undefined,
  dodatkowe: Partial<Parameters<typeof Paleta>[0]> = {},
): HTMLInputElement {
  render(
    <Paleta
      entries={WPISY}
      conversations={ROZMOWY}
      onSelectEntry={onSelectEntry}
      onOpenConversation={() => undefined}
      onNewConversation={() => undefined}
      onToggleTheme={() => undefined}
      onLogout={() => undefined}
      onAsk={() => undefined}
      {...dodatkowe}
    />,
  );
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  return screen.getByRole("combobox", { name: /Szukaj/ }) as HTMLInputElement;
}

const etykiety = () => screen.queryAllByRole("option").map((opcja) => opcja.textContent ?? "");

describe("paleta poleceń", () => {
  it("bez zapytania pokazuje wszystko, po wpisaniu — tylko pasujące pozycje", () => {
    const pole = otworz();
    // Pięć poleceń powłoki, cztery moduły i jedna rozmowa.
    expect(etykiety()).toHaveLength(10);
    fireEvent.change(pole, { target: { value: "kalend" } });
    expect(etykiety()).toEqual([expect.stringContaining("Kalendarz")]);
    fireEvent.change(pole, { target: { value: "" } });
    expect(etykiety()).toHaveLength(10);
  });

  it("nie rozróżnia wielkości liter ani polskich znaków", () => {
    const pole = otworz();
    fireEvent.change(pole, { target: { value: "GLOS" } });
    expect(etykiety()).toEqual([expect.stringContaining("Głos")]);
    fireEvent.change(pole, { target: { value: "zmien" } });
    expect(etykiety()).toEqual([expect.stringContaining("Zmień motyw")]);
    // Szuka też w opisie i w tytułach rozmów.
    fireEvent.change(pole, { target: { value: "wiadomości" } });
    expect(etykiety()).toEqual([expect.stringContaining("Poczta")]);
    fireEvent.change(pole, { target: { value: "najmu" } });
    expect(etykiety()).toEqual([expect.stringContaining("Umowa najmu lokalu")]);
  });

  it("po zawężeniu zaznacza pierwszą pozycję, a strzałki i Enter działają na zawężonej liście", () => {
    const wybrany = vi.fn();
    const pole = otworz(wybrany);
    fireEvent.keyDown(pole, { key: "ArrowDown" });
    fireEvent.keyDown(pole, { key: "ArrowDown" });
    // „rozmow” pasuje do „Nowa rozmowa” i do opisu modułu Głos.
    fireEvent.change(pole, { target: { value: "rozmów" } });
    const opcje = screen.getAllByRole("option");
    expect(opcje.map((opcja) => opcja.textContent)).toEqual([
      expect.stringContaining("Nowa rozmowa"),
      expect.stringContaining("Głos"),
    ]);
    expect(pole.getAttribute("aria-activedescendant")).toBe(opcje[0]!.id);
    expect(opcje[0]!.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(pole, { key: "ArrowDown" });
    expect(pole.getAttribute("aria-activedescendant")).toBe(opcje[1]!.id);
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(wybrany).toHaveBeenCalledWith("glos");
  });

  it("bez dopasowań mówi, że nic nie pasuje, i opisuje to, co robi „Zapytaj asystenta”", () => {
    const pole = otworz();
    fireEvent.change(pole, { target: { value: "xyz-nie-ma" } });
    expect(etykiety()).toHaveLength(0);
    expect(screen.getByText(/Nic nie pasuje do/)).toBeTruthy();
    expect(screen.getByText(/trafi do pola wiadomości/)).toBeTruthy();
    expect(screen.queryByText(/przeszuka też treść dokumentów/)).toBeNull();
  });
});

describe("paleta poleceń – ranga i polecenia", () => {
  it("„pliki” + Enter otwiera moduł Pliki (zgodność etykiety przed zgodnością opisu)", () => {
    const wybrany = vi.fn();
    const pole = otworz(wybrany);
    fireEvent.change(pole, { target: { value: "pliki" } });
    // Poczta ma „pliki” tylko w opisie, Pliki – w etykiecie.
    expect(etykiety()[0]).toContain("Pliki");
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(wybrany).toHaveBeenCalledWith("pliki");
  });

  it("nie pokazuje skrótu bez obsługi (Ctrl N)", () => {
    otworz();
    expect(document.body.textContent).not.toMatch(/Ctrl\s*N/);
  });

  it("„Wyloguj” wylogowuje", () => {
    const wyloguj = vi.fn();
    const pole = otworz(undefined, { onLogout: wyloguj });
    fireEvent.change(pole, { target: { value: "wyloguj" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(wyloguj).toHaveBeenCalledOnce();
  });

  it("„Nowy katalog” podpowiada wpis, a po wpisaniu nazwy tworzy katalog i otwiera Pliki", async () => {
    const wybrany = vi.fn();
    const pole = otworz(wybrany);
    fireEvent.change(pole, { target: { value: "nowy kat" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    // Paleta zostaje otwarta z gotowym początkiem polecenia.
    expect(pole.value).toBe("Nowy katalog ");
    fireEvent.change(pole, { target: { value: "Nowy katalog Faktury" } });
    expect(etykiety()[0]).toBe("Utwórz katalog „Faktury”");
    fireEvent.keyDown(pole, { key: "Enter" });
    await waitFor(() => expect(utworzKatalog).toHaveBeenCalledWith({ nazwa: "Faktury" }));
    await waitFor(() => expect(wybrany).toHaveBeenCalledWith("pliki"));
  });

  it("„Nowa strona” tworzy stronę i otwiera moduł Strony", async () => {
    const wybrany = vi.fn();
    const pole = otworz(wybrany);
    fireEvent.change(pole, { target: { value: "Nowa strona Kancelaria" } });
    expect(etykiety()[0]).toBe("Utwórz stronę „Kancelaria”");
    fireEvent.keyDown(pole, { key: "Enter" });
    await waitFor(() => expect(utworzStrone).toHaveBeenCalledWith("Kancelaria", "Strona: Kancelaria."));
    await waitFor(() => expect(wybrany).toHaveBeenCalledWith("strony"));
  });

  it("niepowodzenie tworzenia katalogu daje komunikat, a nie ciszę", async () => {
    utworzKatalog.mockRejectedValue(new Error("nie"));
    const komunikat = vi.fn();
    const pole = otworz(undefined, { onKomunikat: komunikat });
    fireEvent.change(pole, { target: { value: "Nowy katalog Faktury" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    await waitFor(() => expect(komunikat).toHaveBeenCalledWith(expect.stringContaining("Nie udało się utworzyć katalogu")));
  });
});

describe("paleta poleceń – tryby", () => {
  it("tryb „Polecenia” nie zawiera rozmów, tryb „Wszystko” tak", () => {
    const pole = otworz();
    expect(etykiety().some((e) => e.includes("Umowa najmu lokalu"))).toBe(true);
    fireEvent.keyDown(pole, { key: "Tab" });
    expect(etykiety().some((e) => e.includes("Umowa najmu lokalu"))).toBe(false);
    expect(etykiety().some((e) => e.includes("Zmień motyw"))).toBe(true);
  });

  it("tryb „Pliki” przeszukuje pliki z API i pokazuje tylko je", async () => {
    zawartosc.mockResolvedValue({
      pliki: [{ id: "f1", name: "umowa-najmu.pdf", tytul: "Umowa najmu", mime: "application/pdf", size: 10, created_at: "", katalog_id: null }],
      przestrzen: {},
    });
    const wybrany = vi.fn();
    const pole = otworz(wybrany);
    fireEvent.change(pole, { target: { value: "@umowa" } });
    await waitFor(() => expect(zawartosc).toHaveBeenCalledWith({ q: "umowa" }));
    await waitFor(() => expect(etykiety()).toEqual([expect.stringContaining("Umowa najmu")]));
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(wybrany).toHaveBeenCalledWith("pliki");
  });

  it("tryb „Projekty” pokazuje projekty z modułu Kod i katalogi-projekty", async () => {
    projektyKodu.mockResolvedValue([{ name: "sklep", git: true, branch: "main", modified: "" }]);
    katalogi.mockResolvedValue([
      { id: "k1", nazwa: "Remont", rodzaj: "projekt" },
      { id: "k2", nazwa: "Faktury", rodzaj: "katalog" },
    ]);
    const pole = otworz();
    fireEvent.change(pole, { target: { value: "#" } });
    await waitFor(() => expect(etykiety()).toHaveLength(2));
    expect(etykiety().join("|")).toContain("sklep");
    expect(etykiety().join("|")).toContain("Remont");
    expect(etykiety().join("|")).not.toContain("Faktury");
  });

  it("tryb „Pomoc” opisuje tryby i pozwala do nich przejść bez zamykania palety", () => {
    const pole = otworz();
    fireEvent.change(pole, { target: { value: "?" } });
    expect(etykiety().join("|")).toContain("Pliki");
    fireEvent.keyDown(pole, { key: "Enter" });
    // Pierwsza pozycja to „Polecenia”: paleta zostaje otwarta w tym trybie.
    expect(screen.getByRole("combobox", { name: /Szukaj/ })).toBeTruthy();
    expect(screen.getByRole("dialog", { hidden: true }).hasAttribute("open")).toBe(true);
  });
});

describe("paleta poleceń – ponowne otwarcie", () => {
  it("zaczyna od pustego pola i trybu „Wszystko”", () => {
    const pole = otworz();
    fireEvent.keyDown(pole, { key: "Tab" });
    fireEvent.change(pole, { target: { value: "motyw" } });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const ponownie = screen.getByRole("combobox", { name: /Szukaj/ }) as HTMLInputElement;
    expect(ponownie.value).toBe("");
    expect(etykiety().some((e) => e.includes("Umowa najmu lokalu"))).toBe(true);
  });
});

describe("paleta poleceń – fokus", () => {
  it("po zamknięciu oddaje fokus elementowi, z którego ją otwarto", () => {
    render(<button type="button">Wyzwalacz</button>);
    const wyzwalacz = screen.getByRole("button", { name: "Wyzwalacz" });
    wyzwalacz.focus();
    render(
      <Paleta
        entries={WPISY}
        conversations={[]}
        onSelectEntry={() => undefined}
        onOpenConversation={() => undefined}
        onNewConversation={() => undefined}
        onToggleTheme={() => undefined}
        onLogout={() => undefined}
        onAsk={() => undefined}
      />,
    );
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const pole = screen.getByRole("combobox", { name: /Szukaj/ });
    pole.focus();
    fireEvent.change(pole, { target: { value: "nowa rozmowa" } });
    fireEvent.keyDown(pole, { key: "Enter" });
    expect(document.activeElement).toBe(wyzwalacz);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
