// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/code/__tests__/tree.test.ts
// Responsibility:   Implements tree.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// 8.4: czyste funkcje drzewa plików Kodu.

import { describe, expect, it } from "vitest";
import type { TreeEntry } from "../api";
import { bladNazwyWpisu, polaczSciezke, przodkowie, rodzicSciezki, wierszeDrzewa, znacznikiGit } from "../tree";

const plik = (sciezka: string): TreeEntry => ({ name: sciezka.split("/").pop()!, path: sciezka, type: "file", size: 1 });
const katalog = (sciezka: string): TreeEntry => ({ name: sciezka.split("/").pop()!, path: sciezka, type: "dir", size: 0 });

describe("wierszeDrzewa", () => {
  const wpisy = {
    "": [katalog("src"), katalog("pusty"), plik("README.md")],
    src: [plik("src/app.py"), plik("src/util.py")],
  };

  it("pokazuje zawartość tylko rozwiniętych katalogów, z poziomem i pozycją", () => {
    const zwiniete = wierszeDrzewa(wpisy, new Set([""]));
    expect(zwiniete.map((w) => w.wpis.path)).toEqual(["src", "pusty", "README.md"]);
    const rozwiniete = wierszeDrzewa(wpisy, new Set(["", "src"]));
    expect(rozwiniete.map((w) => [w.wpis.path, w.poziom])).toEqual([
      ["src", 0],
      ["src/app.py", 1],
      ["src/util.py", 1],
      ["pusty", 0],
      ["README.md", 0],
    ]);
    expect(rozwiniete[1]).toMatchObject({ rozmiar: 2, pozycja: 1 });
    expect(rozwiniete[4]).toMatchObject({ rozmiar: 3, pozycja: 3 });
  });

  it("katalog jeszcze niewczytany nie wnosi wierszy", () => {
    expect(wierszeDrzewa({ "": [katalog("src")] }, new Set(["", "src"]))).toHaveLength(1);
  });
});

describe("ścieżki", () => {
  it("rodzic, łączenie i przodkowie", () => {
    expect(rodzicSciezki("a/b/c.py")).toBe("a/b");
    expect(rodzicSciezki("c.py")).toBe("");
    expect(polaczSciezke("", "c.py")).toBe("c.py");
    expect(polaczSciezke("a/b", "c.py")).toBe("a/b/c.py");
    expect(przodkowie("a/b/c.py")).toEqual(["a", "a/b"]);
    expect(przodkowie("c.py")).toEqual([]);
  });
});

describe("bladNazwyWpisu", () => {
  it("odrzuca puste nazwy, ukośniki, kropki i katalog git", () => {
    expect(bladNazwyWpisu("  ")).toMatch(/Podaj/);
    expect(bladNazwyWpisu("a/b")).toMatch(/ukośnik/);
    expect(bladNazwyWpisu("a\\b")).toMatch(/ukośnik/);
    expect(bladNazwyWpisu("..")).toMatch(/niedozwolona/);
    expect(bladNazwyWpisu(".GIT")).toMatch(/zastrzeżona/);
    expect(bladNazwyWpisu("a".repeat(256))).toMatch(/255/);
    expect(bladNazwyWpisu("notatki.txt")).toBe("");
    expect(bladNazwyWpisu(".gitignore")).toBe("");
  });
});

describe("znacznikiGit", () => {
  const znaczniki = znacznikiGit([
    { path: "src/app.py", index: " ", worktree: "M" },
    { path: "nowy.txt", index: "?", worktree: "?" },
    { path: "katalog-nowy/", index: "?", worktree: "?" },
  ]);

  it("oznacza pliki zmienione i nowe oraz katalogi ze zmianami", () => {
    expect(znaczniki.plik("src/app.py")).toMatchObject({ litera: "Z", opis: "zmieniony", ton: "mod" });
    expect(znaczniki.plik("nowy.txt")).toMatchObject({ litera: "N", opis: "nowy", ton: "add" });
    expect(znaczniki.plik("src/inny.py")).toBeNull();
    expect(znaczniki.katalog("src")).toBe(true);
    expect(znaczniki.katalog("pusty")).toBe(false);
  });

  it("nowy katalog oznacza jego pliki", () => {
    expect(znaczniki.plik("katalog-nowy/a.txt")?.opis).toBe("nowy");
    expect(znaczniki.katalog("katalog-nowy")).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
