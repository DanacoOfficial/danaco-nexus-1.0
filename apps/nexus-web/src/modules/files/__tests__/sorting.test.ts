// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/__tests__/sorting.test.ts
// Responsibility:   Implements sorting.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import type { PlikPrzestrzeni } from "../api";
import { nazwaPliku, rodzajPliku, sortuj, zakres } from "../sorting";

const plik = (id: string, nazwa: string, rozmiar: number, dzien: number, mime = "text/plain", tytul = ""): PlikPrzestrzeni => ({
  id,
  name: nazwa,
  tytul,
  mime,
  size: rozmiar,
  created_at: `2026-09-${String(dzien).padStart(2, "0")}T10:00:00Z`,
  katalog_id: null,
});

const PLIKI = [
  plik("a", "b.txt", 300, 2),
  plik("b", "ą.txt", 100, 3, "image/png"),
  plik("c", "a10.txt", 200, 1, "application/pdf"),
  plik("d", "a2.txt", 200, 4, "application/pdf", "Zeta"),
];

describe("sortowanie plików", () => {
  it("po nazwie używa własnego tytułu i polskiego porządku z liczbami", () => {
    expect(sortuj(PLIKI, { klucz: "nazwa", malejaco: false }).map((p) => p.id)).toEqual(["c", "b", "a", "d"]);
  });

  it("po dacie, rozmiarze i rodzaju", () => {
    expect(sortuj(PLIKI, { klucz: "data", malejaco: true }).map((p) => p.id)).toEqual(["d", "b", "a", "c"]);
    expect(sortuj(PLIKI, { klucz: "rozmiar", malejaco: false }).map((p) => p.id)).toEqual(["b", "c", "d", "a"]);
    expect(sortuj(PLIKI, { klucz: "rodzaj", malejaco: false }).map((p) => p.id)).toEqual(["c", "d", "b", "a"]);
  });

  it("nie zmienia wejściowej tablicy", () => {
    const kopia = [...PLIKI];
    sortuj(PLIKI, { klucz: "rozmiar", malejaco: true });
    expect(PLIKI).toEqual(kopia);
  });

  it("opisuje rodzaj po polsku i wybiera nazwę do pokazania", () => {
    expect(rodzajPliku("image/png")).toBe("Obraz");
    expect(rodzajPliku("application/pdf")).toBe("Dokument PDF");
    expect(rodzajPliku("application/octet-stream")).toBe("Plik");
    expect(nazwaPliku(PLIKI[3])).toBe("Zeta");
    expect(nazwaPliku(PLIKI[0])).toBe("b.txt");
  });

  it("zakres działa w obie strony", () => {
    expect(zakres([1, 2, 3, 4, 5], 1, 3)).toEqual([2, 3, 4]);
    expect(zakres([1, 2, 3, 4, 5], 3, 1)).toEqual([2, 3, 4]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
