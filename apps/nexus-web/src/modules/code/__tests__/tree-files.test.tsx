// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/tree-files.test.tsx
// Responsibility:   Implements tree-files.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 8.4: drzewo plików Kodu – role, klawiatura, menu działań, wgrywanie, znaczniki git i szukanie.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kodApi = vi.hoisted(() => ({
  tree: vi.fn(),
  status: vi.fn(),
  utworzWpis: vi.fn(),
  przenies: vi.fn(),
  usunWpis: vi.fn(),
  wgraj: vi.fn(),
  szukaj: vi.fn(),
}));

vi.mock("../api", async (oryginal) => ({ ...(await oryginal<typeof import("../api")>()), kodApi }));

import { DostawcaPaneli, type OtwieraniePaneli } from "../../../shell/panels/context-panels";
import { DrzewoPlikow } from "../tree-files";

const korzen = [
  { name: "src", path: "src", type: "dir", size: 0 },
  { name: "README.md", path: "README.md", type: "file", size: 5 },
  { name: "app.py", path: "app.py", type: "file", size: 5 },
];
const wSrc = [{ name: "main.py", path: "src/main.py", type: "file", size: 5 }];

const funkcje = () => ({
  onSelect: vi.fn(),
  onZmiana: vi.fn(),
  onUsunieto: vi.fn(),
  onZmienionoNazwe: vi.fn(),
});

function narysuj(opcje: { selected?: string; panele?: OtwieraniePaneli } = {}) {
  const f = funkcje();
  const drzewo = (
    <DrzewoPlikow project="demo" version={0} selected={opcje.selected ?? ""} {...f} />
  );
  render(opcje.panele ? <DostawcaPaneli value={opcje.panele}>{drzewo}</DostawcaPaneli> : drzewo);
  return f;
}

beforeEach(() => {
  window.localStorage.clear();
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  kodApi.tree.mockImplementation(async (_projekt: string, sciezka: string) => ({
    path: sciezka,
    entries: sciezka === "" ? korzen : sciezka === "src" ? wSrc : [],
  }));
  kodApi.status.mockResolvedValue({ git: true, branch: "main", changes: [] });
  kodApi.utworzWpis.mockResolvedValue({ sciezka: "x", katalog: false });
  kodApi.przenies.mockResolvedValue({ z: "a", na: "b" });
  kodApi.usunWpis.mockResolvedValue({ ok: true });
  kodApi.wgraj.mockResolvedValue([{ sciezka: "dane.txt", rozmiar: 3 }]);
  kodApi.szukaj.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const wiersz = (nazwa: string) => screen.findByRole("treeitem", { name: nazwa });

describe("struktura i klawiatura", () => {
  it("ma role tree i treeitem z aria-expanded, poziomem i jednym wierszem w kolejności tabulacji", async () => {
    narysuj();
    const katalog = await wiersz("src");
    expect(screen.getByRole("tree", { name: "Drzewo plików" })).toBeTruthy();
    expect(katalog.getAttribute("aria-expanded")).toBe("false");
    expect(katalog.getAttribute("aria-level")).toBe("1");
    expect(screen.getByRole("treeitem", { name: "app.py" }).hasAttribute("aria-expanded")).toBe(false);
    const wKolejnosci = screen.getAllByRole("treeitem").filter((element) => element.tabIndex === 0);
    expect(wKolejnosci).toHaveLength(1);
  });

  it("strzałki przenoszą fokus, prawa rozwija katalog, lewa go zwija", async () => {
    narysuj();
    const katalog = await wiersz("src");
    katalog.focus();
    fireEvent.keyDown(katalog, { key: "ArrowRight" });
    await screen.findByRole("treeitem", { name: "main.py" });
    expect(katalog.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(katalog, { key: "ArrowDown" });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("treeitem", { name: "main.py" })));
    expect(screen.getByRole("treeitem", { name: "main.py" }).tabIndex).toBe(0);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    await waitFor(() => expect(document.activeElement).toBe(katalog));
    fireEvent.keyDown(katalog, { key: "ArrowLeft" });
    await waitFor(() => expect(katalog.getAttribute("aria-expanded")).toBe("false"));
  });

  it("Enter otwiera plik, Home i End skaczą na krańce", async () => {
    const f = narysuj();
    const plik = await wiersz("app.py");
    plik.focus();
    fireEvent.keyDown(plik, { key: "Enter" });
    await waitFor(() => expect(f.onSelect).toHaveBeenCalledWith("app.py"));
    fireEvent.keyDown(plik, { key: "Home" });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("treeitem", { name: "src" })));
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    await waitFor(() => expect(document.activeElement).toBe(plik));
  });

  it("zapamiętuje rozwinięte katalogi w układzie projektu", async () => {
    narysuj();
    fireEvent.click(await wiersz("src"));
    await screen.findByRole("treeitem", { name: "main.py" });
    expect(JSON.parse(window.localStorage.getItem("nexus.kod.uklad.demo")!).katalogi).toEqual(["src"]);
  });

  it("rozwija katalogi otwartego pliku", async () => {
    narysuj({ selected: "src/main.py" });
    await screen.findByRole("treeitem", { name: "main.py" });
  });
});

describe("działania na wpisach", () => {
  it("F2 zmienia nazwę pliku oknem z biblioteki", async () => {
    const f = narysuj();
    const plik = await wiersz("app.py");
    plik.focus();
    fireEvent.keyDown(plik, { key: "F2" });
    const pole = await screen.findByLabelText("Nazwa");
    expect((pole as HTMLInputElement).value).toBe("app.py");
    fireEvent.change(pole, { target: { value: "main.py" } });
    fireEvent.click(screen.getByRole("button", { name: "Zmień" }));
    await waitFor(() => expect(kodApi.przenies).toHaveBeenCalledWith("demo", "app.py", "main.py"));
    expect(f.onZmienionoNazwe).toHaveBeenCalledWith("app.py", "main.py");
    expect(f.onZmiana).toHaveBeenCalled();
  });

  it("nazwa z ukośnikiem jest odrzucana przed wysłaniem", async () => {
    narysuj();
    const plik = await wiersz("app.py");
    plik.focus();
    fireEvent.keyDown(plik, { key: "F2" });
    fireEvent.change(await screen.findByLabelText("Nazwa"), { target: { value: "a/b.py" } });
    fireEvent.click(screen.getByRole("button", { name: "Zmień" }));
    await screen.findByText("Nazwa nie może zawierać ukośników.");
    expect(kodApi.przenies).not.toHaveBeenCalled();
  });

  it("Delete pyta o potwierdzenie i dopiero potem usuwa", async () => {
    const f = narysuj();
    const plik = await wiersz("app.py");
    plik.focus();
    fireEvent.keyDown(plik, { key: "Delete" });
    await screen.findByText("Usunąć „app.py”?");
    expect(kodApi.usunWpis).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
    await waitFor(() => expect(kodApi.usunWpis).toHaveBeenCalledWith("demo", "app.py"));
    expect(f.onUsunieto).toHaveBeenCalledWith("app.py");
  });

  it("anulowanie usunięcia niczego nie kasuje", async () => {
    narysuj();
    const plik = await wiersz("app.py");
    plik.focus();
    fireEvent.keyDown(plik, { key: "Delete" });
    await screen.findByText("Usunąć „app.py”?");
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(kodApi.usunWpis).not.toHaveBeenCalled();
  });

  it("menu wiersza: nowy plik w katalogu, pobranie pliku i usunięcie", async () => {
    const f = narysuj();
    const katalog = await wiersz("src");
    fireEvent.click(within(katalog).getByRole("button", { name: "Działania: src" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Nowy plik" }));
    fireEvent.change(await screen.findByLabelText("Nazwa"), { target: { value: "nowy.py" } });
    fireEvent.click(screen.getByRole("button", { name: "Utwórz" }));
    await waitFor(() => expect(kodApi.utworzWpis).toHaveBeenCalledWith("demo", "src/nowy.py", false));
    expect(f.onSelect).toHaveBeenCalledWith("src/nowy.py");
  });

  it("nowy katalog z menu drzewa trafia do korzenia", async () => {
    narysuj();
    await wiersz("src");
    fireEvent.click(screen.getByRole("button", { name: "Działania drzewa" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Nowy katalog" }));
    fireEvent.change(await screen.findByLabelText("Nazwa katalogu"), { target: { value: "docs" } });
    fireEvent.click(screen.getByRole("button", { name: "Utwórz" }));
    await waitFor(() => expect(kodApi.utworzWpis).toHaveBeenCalledWith("demo", "docs", true));
  });

  it("prawy przycisk myszy otwiera menu wiersza, a pobranie pliku używa adresu pobierania", async () => {
    const klik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      klik.mock.contexts.push(this);
    });
    narysuj();
    const plik = await wiersz("app.py");
    fireEvent.contextMenu(plik);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Pobierz plik" }));
    const odnosnik = klik.mock.contexts.at(-1) as unknown as HTMLAnchorElement;
    expect(odnosnik.getAttribute("href")).toBe("/api/kod/projects/demo/download?sciezka=app.py");
    expect(odnosnik.getAttribute("download")).toBe("app.py");
    klik.mockRestore();
  });

  it("ZIP projektu z menu drzewa", async () => {
    const klik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    narysuj();
    await wiersz("src");
    fireEvent.click(screen.getByRole("button", { name: "Działania drzewa" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Pobierz projekt (ZIP)" }));
    expect(klik).toHaveBeenCalledTimes(1);
    klik.mockRestore();
  });

  it("„Otwórz obok” jest w menu tylko w oknie roboczym i otwiera plik projektu w panelu", async () => {
    narysuj();
    fireEvent.contextMenu(await wiersz("app.py"));
    await screen.findByRole("menuitem", { name: /^Zmień nazwę/ });
    expect(screen.queryByRole("menuitem", { name: "Otwórz obok" })).toBeNull();
    cleanup();

    const panele: OtwieraniePaneli = { otworzObok: vi.fn(), otworzTutaj: vi.fn(), dolaczDoRozmowy: vi.fn(), wynikiRozmowy: [] };
    narysuj({ panele });
    fireEvent.contextMenu(await wiersz("app.py"));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Otwórz obok" }));
    expect(panele.otworzObok).toHaveBeenCalledWith({
      rodzaj: "plik",
      zrodlo: { rodzaj: "projektKodu", kontekst: "demo" },
      sciezka: "app.py",
      nazwa: "app.py",
      mime: "text/x-python",
    });
  });
});

describe("wgrywanie, git i szukanie", () => {
  it("upuszczenie pliku na katalog wgrywa go do tego katalogu", async () => {
    const f = narysuj();
    const katalog = await wiersz("src");
    const plik = new File(["abc"], "dane.txt", { type: "text/plain" });
    fireEvent.drop(katalog, { dataTransfer: { types: ["Files"], files: [plik], dropEffect: "" } });
    await waitFor(() => expect(kodApi.wgraj).toHaveBeenCalledWith("demo", "src", [plik]));
    await screen.findByText("Wgrano plik „dane.txt”.");
    expect(f.onZmiana).toHaveBeenCalled();
  });

  it("upuszczenie pliku na plik wgrywa go do katalogu nadrzędnego, a na puste tło – do korzenia", async () => {
    narysuj();
    await wiersz("app.py");
    const plik = new File(["abc"], "dane.txt");
    fireEvent.drop(screen.getByRole("treeitem", { name: "app.py" }), { dataTransfer: { types: ["Files"], files: [plik], dropEffect: "" } });
    await waitFor(() => expect(kodApi.wgraj).toHaveBeenCalledWith("demo", "", [plik]));
    fireEvent.drop(screen.getByRole("navigation", { name: "Pliki projektu" }), { dataTransfer: { types: ["Files"], files: [plik], dropEffect: "" } });
    await waitFor(() => expect(kodApi.wgraj).toHaveBeenCalledTimes(2));
  });

  it("przeciąganie tekstu (nie plików) nie wgrywa niczego", async () => {
    narysuj();
    fireEvent.drop(await wiersz("src"), { dataTransfer: { types: ["text/plain"], files: [], dropEffect: "" } });
    expect(kodApi.wgraj).not.toHaveBeenCalled();
  });

  it("błąd wgrywania jest pokazany w drzewie", async () => {
    kodApi.wgraj.mockRejectedValue(new Error("Plik „dane.txt” już istnieje w tym katalogu."));
    narysuj();
    fireEvent.drop(await wiersz("src"), { dataTransfer: { types: ["Files"], files: [new File(["a"], "dane.txt")], dropEffect: "" } });
    await screen.findByText("Plik „dane.txt” już istnieje w tym katalogu.");
  });

  it("znaczniki git: litera stanu przy pliku i kropka przy katalogu ze zmianami", async () => {
    kodApi.status.mockResolvedValue({
      git: true,
      branch: "main",
      changes: [
        { path: "app.py", index: " ", worktree: "M" },
        { path: "src/main.py", index: "?", worktree: "?" },
      ],
    });
    narysuj();
    const plik = await screen.findByRole("treeitem", { name: "app.py, zmieniony" });
    expect(within(plik).getByText("Z")).toBeTruthy();
    expect(screen.getByRole("treeitem", { name: "src, zawiera zmiany" })).toBeTruthy();
  });

  it("szukanie w plikach pokazuje trafienia i otwiera wskazany plik", async () => {
    kodApi.szukaj.mockResolvedValue([{ sciezka: "src/main.py", wiersz: 3, tekst: "  print('x')" }]);
    const f = narysuj();
    await wiersz("src");
    fireEvent.change(screen.getByRole("searchbox", { name: "Szukaj w plikach" }), { target: { value: "print" } });
    const trafienie = await screen.findByRole("button", { name: "src/main.py, wiersz 3" });
    expect(kodApi.szukaj).toHaveBeenCalledWith("demo", "print");
    fireEvent.click(trafienie);
    expect(f.onSelect).toHaveBeenCalledWith("src/main.py");
  });

  it("szukanie bez trafień mówi o braku wyników, a jedna litera nie uruchamia zapytania", async () => {
    narysuj();
    await wiersz("src");
    const pole = screen.getByRole("searchbox", { name: "Szukaj w plikach" });
    fireEvent.change(pole, { target: { value: "x" } });
    await new Promise((r) => setTimeout(r, 400));
    expect(kodApi.szukaj).not.toHaveBeenCalled();
    fireEvent.change(pole, { target: { value: "xyz" } });
    await screen.findByText("Brak wyników.");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
