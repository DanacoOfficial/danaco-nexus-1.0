// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/commands.test.ts
// Responsibility:   Implements commands.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import { KATEGORIE, nazwyProgramow, POLECENIA, programPolecenia } from "../commands";

describe("wykaz 50 poleceń", () => {
  it("ma dokładnie 50 unikalnych poleceń", () => {
    expect(POLECENIA).toHaveLength(50);
    expect(new Set(POLECENIA.map((polecenie) => polecenie.polecenie)).size).toBe(50);
  });

  it("każde polecenie ma niepusty opis po polsku, przykład i znaną kategorię", () => {
    const kategorie = new Set(KATEGORIE.map((kategoria) => kategoria.id));
    for (const polecenie of POLECENIA) {
      expect(polecenie.opis.trim().length, polecenie.polecenie).toBeGreaterThan(10);
      expect(polecenie.opis.endsWith("."), polecenie.polecenie).toBe(true);
      expect(polecenie.przyklad.startsWith(programPolecenia(polecenie)) || polecenie.przyklad.includes(programPolecenia(polecenie)), polecenie.polecenie).toBe(true);
      expect(kategorie.has(polecenie.kategoria), polecenie.polecenie).toBe(true);
    }
  });

  it("opisy nie zawierają pauzy „—”, nazw silnika ani formy „sam”", () => {
    const wszystko = POLECENIA.map((polecenie) => `${polecenie.opis} ${polecenie.przyklad}`).join("\n");
    expect(wszystko).not.toContain("—");
    expect(wszystko).not.toMatch(/claude|anthropic|openai|gpt|gemini|sonnet|opus|haiku/i);
    expect(wszystko).not.toMatch(/(^|\s)sam(o|a|i|e|ych|ym)?(\s|$|,|\.)/i);
  });

  it("każda kategoria ma polecenia", () => {
    for (const kategoria of KATEGORIE) expect(POLECENIA.some((polecenie) => polecenie.kategoria === kategoria.id), kategoria.id).toBe(true);
  });

  it("pokrywa git, Pythona, Node.js i archiwa", () => {
    const nazwy = POLECENIA.map((polecenie) => polecenie.polecenie);
    for (const wymagane of ["pwd", "ls", "cd", "git status", "git commit", "python3", "node", "npm install", "tar", "grep"]) expect(nazwy).toContain(wymagane);
  });
});

describe("lista programów z serwera", () => {
  it("rozpoznaje tablicę nazw i obiekt z polem polecenia", () => {
    expect(nazwyProgramow(["ls", "git"])).toEqual(new Set(["ls", "git"]));
    expect(nazwyProgramow({ polecenia: [{ nazwa: "ls" }, "cat"] })).toEqual(new Set(["ls", "cat"]));
  });
  it("zwraca null dla nieznanego kształtu", () => {
    expect(nazwyProgramow(null)).toBeNull();
    expect(nazwyProgramow({})).toBeNull();
    expect(nazwyProgramow([])).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
