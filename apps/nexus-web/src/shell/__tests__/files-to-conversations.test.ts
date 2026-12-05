// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/__tests__/files-to-conversations.test.ts
// Responsibility:   Implements files-to-conversations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Kontrakt przekazania plików z modułu Pliki do rozmowy: zdarzenie okna i dane przeciągania.

import { describe, expect, it } from "vitest";
import { zPrzeciagania, zZdarzenia } from "../files-to-conversations";

function dane(wpisy: Record<string, string>): DataTransfer {
  return { getData: (typ: string) => wpisy[typ] ?? "", types: Object.keys(wpisy) } as unknown as DataTransfer;
}

describe("plikiDoRozmowy", () => {
  it("zdarzenie: pliki z nazwą i typem, rozmiar nieznany", () => {
    const z = new CustomEvent("nexus:pliki-do-rozmowy", { detail: { pliki: [{ id: "a", nazwa: "a.txt", mime: "text/plain" }] } });
    expect(zZdarzenia(z)).toEqual([{ id: "a", name: "a.txt", mime: "text/plain", size: 0 }]);
  });

  it("zdarzenie bez listy albo z niepełnymi wpisami daje null", () => {
    expect(zZdarzenia(new CustomEvent("x", { detail: {} }))).toBeNull();
    expect(zZdarzenia(new CustomEvent("x", { detail: { pliki: [{ id: "", nazwa: "a", mime: "" }] } }))).toBeNull();
  });

  it("przeciąganie: całe zaznaczenie z nazwami z text/plain", () => {
    const wynik = zPrzeciagania(
      dane({
        "application/x-nexus-plik": JSON.stringify({ id: "b", nazwa: "b.pdf", mime: "application/pdf", ids: ["a", "b"] }),
        "text/plain": "a.txt, b.pdf",
      }),
    );
    expect(wynik?.map((p) => [p.id, p.name, p.mime])).toEqual([
      ["a", "a.txt", "application/octet-stream"],
      ["b", "b.pdf", "application/pdf"],
    ]);
  });

  it("przeciąganie zwykłych plików z dysku nie jest plikiem z Plików", () => {
    expect(zPrzeciagania(dane({ Files: "" }))).toBeNull();
    expect(zPrzeciagania(dane({ "application/x-nexus-plik": "nie-json" }))).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
