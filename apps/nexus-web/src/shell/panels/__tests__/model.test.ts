// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/__tests__/model.test.ts
// Responsibility:   Implements model.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Reduktor układu paneli, walidacja zapisu i odporność na zablokowane dane witryny.

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  granicaProporcji,
  minSzerokoscPanelu,
  nazwaZawartosci,
  reduktorUkladu,
  tazSamaZawartosc,
  ukladDomyslny,
  walidujUklad,
  type UkladPaneli,
  type ZawartoscPanelu,
} from "../model";
import { KLUCZ_UKLADU_PANELI, odczytajUklad, useUkladPaneli } from "../use-layout-panels";

const ROZMOWA: ZawartoscPanelu = { rodzaj: "rozmowa", id: "a" };
const MODUL: ZawartoscPanelu = { rodzaj: "modul", modul: "kod" };
const PLIK: ZawartoscPanelu = {
  rodzaj: "plik",
  zrodlo: { rodzaj: "plikiRozmow", kontekst: "f1" },
  sciezka: "oferta.md",
  nazwa: "oferta.md",
  mime: "text/markdown",
};
const DWA: UkladPaneli = { panele: [ROZMOWA, MODUL], proporcja: 0.6, aktywny: 0 };

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("reduktorUkladu", () => {
  it("otwiera drugi panel i przenosi do niego fokus", () => {
    const s = reduktorUkladu(ukladDomyslny(ROZMOWA), { typ: "otworz-obok", zawartosc: MODUL });
    expect(s.panele).toEqual([ROZMOWA, MODUL]);
    expect(s.aktywny).toBe(1);
  });

  it("przy dwóch panelach otwiera obok w panelu nieaktywnym", () => {
    const s = reduktorUkladu(DWA, { typ: "otworz-obok", zawartosc: PLIK });
    expect(s.panele).toEqual([ROZMOWA, PLIK]);
    expect(s.aktywny).toBe(1);
    const t = reduktorUkladu({ ...DWA, aktywny: 1 }, { typ: "otworz-obok", zawartosc: PLIK });
    expect(t.panele).toEqual([PLIK, MODUL]);
    expect(t.aktywny).toBe(0);
  });

  it("nie nadpisuje przypiętego pliku przy otwieraniu obok", () => {
    const uklad: UkladPaneli = { panele: [ROZMOWA, { ...PLIK, przypiety: true }], proporcja: 0.5, aktywny: 0 };
    expect(reduktorUkladu(uklad, { typ: "otworz-obok", zawartosc: MODUL })).toBe(uklad);
  });

  it("zamyka panel i zostawia drugi jako jedyny, aktywny, z proporcją domyślną", () => {
    const s = reduktorUkladu({ ...DWA, aktywny: 1 }, { typ: "zamknij", indeks: 0 });
    expect(s).toEqual({ panele: [MODUL], proporcja: 0.5, aktywny: 0 });
    expect(reduktorUkladu(DWA, { typ: "zamknij", indeks: 1 }).panele).toEqual([ROZMOWA]);
  });

  it("nie zamyka jedynego panelu", () => {
    const jeden = ukladDomyslny(ROZMOWA);
    expect(reduktorUkladu(jeden, { typ: "zamknij", indeks: 0 })).toBe(jeden);
  });

  it("zamienia panele razem z proporcją i fokusem", () => {
    const s = reduktorUkladu({ ...DWA, proporcja: 0.7 }, { typ: "zamien" });
    expect(s.panele).toEqual([MODUL, ROZMOWA]);
    expect(s.proporcja).toBeCloseTo(0.3);
    expect(s.aktywny).toBe(1);
  });

  it("zamiana przy jednym panelu nic nie zmienia", () => {
    const jeden = ukladDomyslny(ROZMOWA);
    expect(reduktorUkladu(jeden, { typ: "zamien" })).toBe(jeden);
  });

  it("ustawia proporcję w granicach bezwzględnych i wynikających z minimalnej szerokości", () => {
    expect(reduktorUkladu(DWA, { typ: "ustaw-proporcje", wartosc: 0.7 }).proporcja).toBe(0.7);
    expect(reduktorUkladu(DWA, { typ: "ustaw-proporcje", wartosc: 0.99 }).proporcja).toBe(0.9);
    expect(reduktorUkladu(DWA, { typ: "ustaw-proporcje", wartosc: 0 }).proporcja).toBe(0.1);
    expect(reduktorUkladu(DWA, { typ: "ustaw-proporcje", wartosc: 0.1, min: 0.3, max: 0.7 }).proporcja).toBe(0.3);
    expect(reduktorUkladu(DWA, { typ: "ustaw-proporcje", wartosc: Number.NaN }).proporcja).toBe(0.5);
  });

  it("proporcja przy jednym panelu jest ignorowana", () => {
    const jeden = ukladDomyslny(ROZMOWA);
    expect(reduktorUkladu(jeden, { typ: "ustaw-proporcje", wartosc: 0.8 })).toBe(jeden);
  });

  it("przenosi fokus po indeksie i kierunku", () => {
    expect(reduktorUkladu(DWA, { typ: "przenies-fokus", cel: "prawo" }).aktywny).toBe(1);
    expect(reduktorUkladu({ ...DWA, aktywny: 1 }, { typ: "przenies-fokus", cel: "lewo" }).aktywny).toBe(0);
    expect(reduktorUkladu(DWA, { typ: "przenies-fokus", cel: 1 }).aktywny).toBe(1);
    expect(reduktorUkladu(DWA, { typ: "przenies-fokus", cel: "lewo" })).toBe(DWA);
    const jeden = ukladDomyslny(ROZMOWA);
    expect(reduktorUkladu(jeden, { typ: "przenies-fokus", cel: "prawo" })).toBe(jeden);
  });

  it("podmienia zawartość wskazanego panelu bez zmiany fokusu", () => {
    const s = reduktorUkladu(DWA, { typ: "podmien-zawartosc", indeks: 1, zawartosc: PLIK });
    expect(s.panele).toEqual([ROZMOWA, PLIK]);
    expect(s.aktywny).toBe(0);
    expect(reduktorUkladu(ukladDomyslny(ROZMOWA), { typ: "podmien-zawartosc", indeks: 1, zawartosc: PLIK }).panele).toHaveLength(1);
  });

  it("przypięty plik nie ustępuje kolejnym wynikom, chyba że wymuszono", () => {
    const przypiety: UkladPaneli = { ...DWA, panele: [ROZMOWA, { ...PLIK, przypiety: true }] };
    const inny: ZawartoscPanelu = { ...PLIK, sciezka: "b.md", nazwa: "b.md" };
    expect(reduktorUkladu(przypiety, { typ: "podmien-zawartosc", indeks: 1, zawartosc: inny })).toBe(przypiety);
    expect(reduktorUkladu(przypiety, { typ: "podmien-zawartosc", indeks: 1, zawartosc: inny, wymus: true }).panele[1]).toEqual(inny);
  });

  it("przypina i odpina tylko pliki", () => {
    const s = reduktorUkladu({ ...DWA, panele: [ROZMOWA, PLIK] }, { typ: "przypnij", indeks: 1 });
    expect(s.panele[1]).toMatchObject({ przypiety: true });
    expect(reduktorUkladu(s, { typ: "przypnij", indeks: 1 }).panele[1]).toMatchObject({ przypiety: false });
    expect(reduktorUkladu(DWA, { typ: "przypnij", indeks: 0 })).toBe(DWA);
    expect(reduktorUkladu(s, { typ: "przypnij", indeks: 1, przypiety: true })).toBe(s);
  });
});

describe("granice układu", () => {
  it("minimalna szerokość panelu wynika z punktów łamania", () => {
    expect(minSzerokoscPanelu(1440)).toBe(400);
    expect(minSzerokoscPanelu(1280)).toBe(400);
    expect(minSzerokoscPanelu(1279)).toBe(360);
    expect(minSzerokoscPanelu(1024)).toBe(360);
    expect(minSzerokoscPanelu(1023)).toBeNull();
  });

  it("granice proporcji z minimalnej szerokości", () => {
    const g = granicaProporcji(1000, 400);
    expect(g.min).toBeCloseTo(0.4);
    expect(g.max).toBeCloseTo(0.6);
    expect(granicaProporcji(700, 400)).toEqual({ min: 0.5, max: 0.5 });
    expect(granicaProporcji(2000, 400).min).toBeCloseTo(0.2);
    expect(granicaProporcji(1000, null)).toEqual({ min: 0.1, max: 0.9 });
  });

  it("nazwy zawartości", () => {
    expect(nazwaZawartosci(PLIK)).toBe("oferta.md");
    expect(nazwaZawartosci({ rodzaj: "rozmowa", id: "x", tryb: "code", projekt: "sklep" })).toBe("Sesja: sklep");
    expect(nazwaZawartosci({ rodzaj: "terminal" })).toBe("Terminal");
    expect(nazwaZawartosci({ rodzaj: "podglad-studia" })).toBe("Studio");
  });
});

describe("panel Studio", () => {
  it("jest jeden: kolejne otwarcie obok nie dubluje rozpoznania „już otwarte”", () => {
    const studio: ZawartoscPanelu = { rodzaj: "podglad-studia" };
    expect(tazSamaZawartosc(studio, { rodzaj: "podglad-studia" })).toBe(true);
    expect(tazSamaZawartosc(studio, MODUL)).toBe(false);
  });

  it("przetrwa zapis i odczyt układu", () => {
    const uklad: UkladPaneli = { panele: [ROZMOWA, { rodzaj: "podglad-studia" }], proporcja: 0.5, aktywny: 1 };
    expect(walidujUklad(JSON.parse(JSON.stringify(uklad)))).toEqual(uklad);
  });
});

describe("walidujUklad", () => {
  it("przyjmuje poprawny układ i przycina proporcję", () => {
    expect(walidujUklad({ ...DWA, proporcja: 5 })?.proporcja).toBe(0.9);
    expect(walidujUklad(JSON.parse(JSON.stringify(DWA)))).toEqual(DWA);
  });

  it.each([
    ["nie obiekt", "x"],
    ["brak paneli", { proporcja: 0.5, aktywny: 0 }],
    ["trzy panele", { panele: [ROZMOWA, MODUL, PLIK], proporcja: 0.5, aktywny: 0 }],
    ["pusta lista", { panele: [], proporcja: 0.5, aktywny: 0 }],
    ["nieznany rodzaj", { panele: [{ rodzaj: "x" }], proporcja: 0.5, aktywny: 0 }],
    ["aktywny poza zakresem", { panele: [ROZMOWA], proporcja: 0.5, aktywny: 1 }],
    ["proporcja nie liczba", { panele: [ROZMOWA], proporcja: "0.5", aktywny: 0 }],
    ["plik bez źródła", { panele: [{ rodzaj: "plik", sciezka: "a", nazwa: "a", mime: "x" }], proporcja: 0.5, aktywny: 0 }],
    ["moduł bez nazwy", { panele: [{ rodzaj: "modul" }], proporcja: 0.5, aktywny: 0 }],
  ])("odrzuca: %s", (_nazwa, wartosc) => {
    expect(walidujUklad(wartosc)).toBeNull();
  });
});

describe("useUkladPaneli", () => {
  it("zapisuje układ i odtwarza go po ponownym zamontowaniu", () => {
    const pierwszy = renderHook(() => useUkladPaneli(ROZMOWA));
    act(() => pierwszy.result.current.otworzObok(MODUL));
    act(() => pierwszy.result.current.ustawProporcje(0.7));
    pierwszy.unmount();
    const drugi = renderHook(() => useUkladPaneli(ROZMOWA));
    expect(drugi.result.current.uklad).toEqual({ panele: [ROZMOWA, MODUL], proporcja: 0.7, aktywny: 1 });
  });

  it("układ początkowy (adres) ma pierwszeństwo przed zapisem", () => {
    window.localStorage.setItem(KLUCZ_UKLADU_PANELI, JSON.stringify(DWA));
    const { result } = renderHook(() => useUkladPaneli(ROZMOWA, ukladDomyslny(MODUL)));
    expect(result.current.uklad.panele).toEqual([MODUL]);
  });

  it("uszkodzony zapis daje układ domyślny", () => {
    window.localStorage.setItem(KLUCZ_UKLADU_PANELI, "{nie json");
    expect(odczytajUklad()).toBeNull();
    const { result } = renderHook(() => useUkladPaneli(ROZMOWA));
    expect(result.current.uklad).toEqual(ukladDomyslny(ROZMOWA));
  });

  it("zablokowany localStorage nie rzuca wyjątku, a układ działa", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("zablokowane", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("zablokowane", "SecurityError");
    });
    const { result } = renderHook(() => useUkladPaneli(ROZMOWA));
    expect(result.current.uklad).toEqual(ukladDomyslny(ROZMOWA));
    act(() => result.current.otworzObok(MODUL));
    expect(result.current.uklad.panele).toHaveLength(2);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
