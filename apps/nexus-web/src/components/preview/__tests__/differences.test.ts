// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/differences.test.ts
// Responsibility:   Implements differences.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import { maZnacznikiKonfliktu, podzielNaWiersze, porownaj, scalZeZnacznikami, tekstRoznic } from "../differences";

function odtworz(stara: string, nowa: string) {
  const wiersze = porownaj(stara, nowa);
  return {
    stara: wiersze.filter((w) => w.rodzaj !== "dopisane").map((w) => w.tekst),
    nowa: wiersze.filter((w) => w.rodzaj !== "usuniete").map((w) => w.tekst),
  };
}

describe("porownaj", () => {
  it("identyczne teksty nie mają zmian", () => {
    expect(porownaj("a\nb\n", "a\nb\n").every((w) => w.rodzaj === "rowne")).toBe(true);
  });

  it("zmieniony wiersz to usunięty i dopisany z numeracją", () => {
    const w = porownaj("a\nb\nc", "a\nB\nc");
    expect(w.map((x) => [x.rodzaj, x.tekst, x.stary, x.nowy])).toEqual([
      ["rowne", "a", 1, 1],
      ["usuniete", "b", 2, undefined],
      ["dopisane", "B", undefined, 2],
      ["rowne", "c", 3, 3],
    ]);
  });

  it("wstawienie i usunięcie w środku", () => {
    const w = porownaj("1\n2\n3\n4\n5", "1\n3\n3a\n4\n5");
    expect(w.filter((x) => x.rodzaj === "usuniete").map((x) => x.tekst)).toEqual(["2"]);
    expect(w.filter((x) => x.rodzaj === "dopisane").map((x) => x.tekst)).toEqual(["3a"]);
  });

  it("ignoruje różnicę w zakończeniach wierszy CRLF", () => {
    expect(porownaj("a\r\nb\r\n", "a\nb\n").every((w) => w.rodzaj === "rowne")).toBe(true);
  });

  it("pusta strona: cała treść dopisana albo usunięta", () => {
    expect(porownaj("", "a\nb").map((w) => w.rodzaj)).toEqual(["dopisane", "dopisane"]);
    expect(porownaj("a\nb", "").map((w) => w.rodzaj)).toEqual(["usuniete", "usuniete"]);
  });

  it("właściwość: wynik odtwarza obie wersje (losowe dane)", () => {
    let ziarno = 7;
    const los = () => (ziarno = (ziarno * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let proba = 0; proba < 200; proba++) {
      const gen = () => Array.from({ length: Math.floor(los() * 30) }, () => String(Math.floor(los() * 6))).join("\n");
      const a = gen();
      const b = gen();
      const { stara, nowa } = odtworz(a, b);
      expect(stara).toEqual(podzielNaWiersze(a));
      expect(nowa).toEqual(podzielNaWiersze(b));
    }
  });

  it("duże, mocno różne pliki nie zawieszają porównania", () => {
    const a = Array.from({ length: 6000 }, (_, i) => `a${i}`).join("\n");
    const b = Array.from({ length: 6000 }, (_, i) => `b${i}`).join("\n");
    const { stara, nowa } = odtworz(a, b);
    expect(stara).toHaveLength(6000);
    expect(nowa).toHaveLength(6000);
  });
});

describe("scalZeZnacznikami i tekstRoznic", () => {
  it("obejmuje zmienione fragmenty znacznikami konfliktu", () => {
    const wynik = scalZeZnacznikami("a\nserwer\nc\n", "a\nmoja\nc\n");
    expect(wynik).toBe("a\n<<<<<<< Twoja wersja\nmoja\n=======\nserwer\n>>>>>>> Wersja na serwerze\nc\n");
    expect(maZnacznikiKonfliktu(wynik)).toBe(true);
    expect(maZnacznikiKonfliktu("a\nb")).toBe(false);
  });

  it("tekst różnic ma znaki +/- w formacie unified", () => {
    expect(tekstRoznic(porownaj("a\nb", "a\nc"))).toBe("  a\n- b\n+ c");
  });
});

describe("porownaj – bardzo duże różnice", () => {
  it("powyżej progu wierszy daje prosty widok: całość usunięta, całość dopisana", () => {
    const stara = Array.from({ length: 3000 }, (_, i) => `a${i}`).join("\n");
    const nowa = Array.from({ length: 3000 }, (_, i) => `b${i}`).join("\n");
    const wiersze = porownaj(stara, nowa);
    expect(wiersze.filter((w) => w.rodzaj === "usuniete")).toHaveLength(3000);
    expect(wiersze.filter((w) => w.rodzaj === "dopisane")).toHaveLength(3000);
    expect(wiersze.some((w) => w.rodzaj === "rowne")).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
