// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/address-preview.test.ts
// Responsibility:   Implements address-preview.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import { rozbierzAdresPodgladu, tekstDolaczenia } from "./address-preview";

const ORIGIN = "https://nexus.test";

describe("rozbierzAdresPodgladu", () => {
  it("adres szkicu strony", () => {
    expect(rozbierzAdresPodgladu("/api/strony/pracownia/podglad/tok/cennik/index.html?a=1", ORIGIN)).toEqual({
      rodzaj: "podpisany",
      korzen: "/api/strony/pracownia/podglad/tok/",
      sciezka: "cennik/index.html?a=1",
      urzadzenie: "komputer",
    });
  });

  it("adres podpisany projektu Kodu, także z pełnym źródłem i parametrem narzędzi", () => {
    expect(rozbierzAdresPodgladu(`${ORIGIN}/api/kod/podglad/12.u.sig/sklep/?narzedzia=1`, ORIGIN)).toEqual({
      rodzaj: "podpisany",
      korzen: "/api/kod/podglad/12.u.sig/sklep/",
      sciezka: "",
      urzadzenie: "komputer",
    });
  });

  it("adres z sesją aplikacji wymaga adresu z podpisem", () => {
    expect(rozbierzAdresPodgladu("/api/kod/projekty/sklep/podglad/index.html", ORIGIN)).toEqual({
      rodzaj: "projektKodu",
      projekt: "sklep",
      sciezka: "index.html",
      urzadzenie: "komputer",
    });
  });

  it("szerokość urządzenia z parametru nie trafia do ścieżki strony", () => {
    expect(rozbierzAdresPodgladu("/api/strony/x/podglad/tok/a.html?q=1&urzadzenie=telefon", ORIGIN)).toMatchObject({
      sciezka: "a.html?q=1",
      urzadzenie: "telefon",
    });
    expect(rozbierzAdresPodgladu("/api/strony/x/podglad/tok/?urzadzenie=inne", ORIGIN)).toMatchObject({ sciezka: "", urzadzenie: "komputer" });
  });

  it("odrzuca obce adresy", () => {
    expect(rozbierzAdresPodgladu("https://example.com/", ORIGIN)).toBeNull();
    expect(rozbierzAdresPodgladu("/api/files/1", ORIGIN)).toBeNull();
    expect(rozbierzAdresPodgladu("", ORIGIN)).toBeNull();
  });
});

describe("tekstDolaczenia", () => {
  it("składa opis, selektor i fragment HTML", () => {
    expect(tekstDolaczenia({ opis: "Popraw ten element", selektor: "main > h1", html: "<h1>Tytuł</h1>" })).toBe(
      "Popraw ten element\nSelektor: `main > h1`\n```html\n<h1>Tytuł</h1>\n```",
    );
  });

  it("obcina długi fragment", () => {
    const tekst = tekstDolaczenia({ opis: "Popraw ten element", html: "x".repeat(5000) });
    expect(tekst.length).toBeLessThan(2100);
    expect(tekst).toContain("…");
  });

  it("sam opis, gdy nie ma elementu", () => {
    expect(tekstDolaczenia({ opis: "Zrzut ekranu podglądu" })).toBe("Zrzut ekranu podglądu");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
