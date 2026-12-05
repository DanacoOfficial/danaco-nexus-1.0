// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/__tests__/image-operations.test.ts
// Responsibility:   Implements image-operations.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import {
  BEZ_KOREKTY,
  MAKS_PIKSELI,
  MIN_KADR,
  dopasujKadrDoProporcji,
  filtrCss,
  formatZapisu,
  jakoscJpeg,
  kadrPoczatkowy,
  macierzTransformacji,
  przeksztalcPunkt,
  przesunKadr,
  stosunekProporcji,
  wymiaryDozwolone,
  wymiaryPoObrocie,
  wymiaryPoZmianieRozmiaru,
  zastosujKorekte,
  zmienKadr,
} from "../image-operations";

const obraz = { szerokosc: 400, wysokosc: 300 };

describe("kadrowanie z proporcjami", () => {
  it("kadr 1:1 to największy wyśrodkowany kwadrat", () => {
    expect(kadrPoczatkowy(obraz, stosunekProporcji("1:1"))).toEqual({ x: 50, y: 0, szerokosc: 300, wysokosc: 300 });
  });
  it("kadr 16:9 wypełnia szerokość", () => {
    const kadr = kadrPoczatkowy(obraz, stosunekProporcji("16:9"));
    expect(kadr.szerokosc).toBe(400);
    expect(kadr.wysokosc).toBe(225);
    expect(kadr.y).toBe(38);
  });
  it("kadr 4:3 na obrazie 4:3 to cały obraz, a dowolny – też", () => {
    expect(kadrPoczatkowy(obraz, stosunekProporcji("4:3"))).toEqual({ x: 0, y: 0, szerokosc: 400, wysokosc: 300 });
    expect(kadrPoczatkowy(obraz, stosunekProporcji("dowolne"))).toEqual({ x: 0, y: 0, szerokosc: 400, wysokosc: 300 });
  });
  it("na obrazie pionowym 1:1 ogranicza wysokość szerokością", () => {
    expect(kadrPoczatkowy({ szerokosc: 200, wysokosc: 500 }, 1)).toEqual({ x: 0, y: 150, szerokosc: 200, wysokosc: 200 });
  });
  it("przesunięcie nie wychodzi poza obraz", () => {
    const kadr = { x: 10, y: 10, szerokosc: 100, wysokosc: 100 };
    expect(przesunKadr(kadr, -50, -50, obraz)).toMatchObject({ x: 0, y: 0 });
    expect(przesunKadr(kadr, 999, 999, obraz)).toMatchObject({ x: 300, y: 200 });
  });
  it("uchwyt narożny przy proporcji 1:1 daje kwadrat i mieści się w obrazie", () => {
    const kadr = { x: 100, y: 100, szerokosc: 100, wysokosc: 100 };
    const wynik = zmienKadr(kadr, "se", 50, 10, obraz, 1);
    expect(wynik.szerokosc).toBe(wynik.wysokosc);
    expect(wynik).toMatchObject({ x: 100, y: 100 });
    const duzy = zmienKadr(kadr, "se", 900, 900, obraz, 1);
    expect(duzy.x + duzy.szerokosc).toBeLessThanOrEqual(400);
    expect(duzy.y + duzy.wysokosc).toBeLessThanOrEqual(300);
    expect(duzy.szerokosc).toBe(duzy.wysokosc);
  });
  it("uchwyt boczny przy 16:9 zachowuje proporcję", () => {
    const kadr = { x: 0, y: 0, szerokosc: 160, wysokosc: 90 };
    const wynik = zmienKadr(kadr, "s", 0, 30, obraz, 16 / 9);
    expect(Math.abs(wynik.szerokosc / wynik.wysokosc - 16 / 9)).toBeLessThan(0.02);
  });
  it("kadr dowolny nie schodzi poniżej minimum", () => {
    const kadr = { x: 10, y: 10, szerokosc: 100, wysokosc: 100 };
    const wynik = zmienKadr(kadr, "se", -500, -500, obraz, null);
    expect(wynik.szerokosc).toBe(MIN_KADR);
    expect(wynik.wysokosc).toBe(MIN_KADR);
  });
  it("zmiana proporcji zachowuje środek kadru", () => {
    const wynik = dopasujKadrDoProporcji({ x: 50, y: 50, szerokosc: 200, wysokosc: 100 }, obraz, 1);
    expect(wynik).toEqual({ x: 100, y: 50, szerokosc: 100, wysokosc: 100 });
  });
});

describe("obrót i odbicie", () => {
  it("obrót o 90° zamienia wymiary, o 180° – nie", () => {
    expect(wymiaryPoObrocie(obraz, 1)).toEqual({ szerokosc: 300, wysokosc: 400 });
    expect(wymiaryPoObrocie(obraz, 2)).toEqual(obraz);
    expect(wymiaryPoObrocie(obraz, -1)).toEqual({ szerokosc: 300, wysokosc: 400 });
  });
  it("obrót w prawo przenosi lewy górny róg w prawy górny", () => {
    const m = macierzTransformacji(obraz, 1);
    expect(przeksztalcPunkt(m, 0, 0)).toEqual({ x: 300, y: 0 });
    expect(przeksztalcPunkt(m, 400, 300)).toEqual({ x: 0, y: 400 });
  });
  it("obrót w lewo (−1) to trzy obroty w prawo", () => {
    expect(macierzTransformacji(obraz, -1)).toEqual(macierzTransformacji(obraz, 3));
    expect(przeksztalcPunkt(macierzTransformacji(obraz, 3), 0, 0)).toEqual({ x: 0, y: 400 });
  });
  it("odbicie poziome i pionowe", () => {
    expect(przeksztalcPunkt(macierzTransformacji(obraz, 0, { poziomo: true, pionowo: false }), 0, 0)).toEqual({ x: 400, y: 0 });
    expect(przeksztalcPunkt(macierzTransformacji(obraz, 0, { poziomo: false, pionowo: true }), 0, 0)).toEqual({ x: 0, y: 300 });
  });
  it("odbicie z obrotem: wszystkie rogi zostają w nowym płótnie", () => {
    const m = macierzTransformacji(obraz, 1, { poziomo: true, pionowo: false });
    const { szerokosc, wysokosc } = wymiaryPoObrocie(obraz, 1);
    for (const [x, y] of [[0, 0], [400, 0], [0, 300], [400, 300]]) {
      const p = przeksztalcPunkt(m, x, y);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(szerokosc);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(wysokosc);
    }
    expect(przeksztalcPunkt(m, 0, 0)).toEqual({ x: 300, y: 400 });
  });
  it("cztery obroty dają tożsamość", () => {
    expect(macierzTransformacji(obraz, 4)).toEqual([1, 0, 0, 1, 0, 0]);
  });
});

describe("zmiana rozmiaru", () => {
  it("z zachowaniem proporcji drugi bok wynika z pierwszego", () => {
    expect(wymiaryPoZmianieRozmiaru(obraz, { szerokosc: 200 }, true)).toEqual({ szerokosc: 200, wysokosc: 150 });
    expect(wymiaryPoZmianieRozmiaru(obraz, { wysokosc: 60 }, true)).toEqual({ szerokosc: 80, wysokosc: 60 });
  });
  it("bez blokady proporcji zmienia tylko podany bok", () => {
    expect(wymiaryPoZmianieRozmiaru(obraz, { szerokosc: 123 }, false)).toEqual({ szerokosc: 123, wysokosc: 300 });
  });
  it("zaokrągla i nie schodzi poniżej 1 px", () => {
    expect(wymiaryPoZmianieRozmiaru(obraz, { szerokosc: 0 }, true)).toEqual({ szerokosc: 1, wysokosc: 1 });
    expect(wymiaryPoZmianieRozmiaru({ szerokosc: 3, wysokosc: 2 }, { szerokosc: 7 }, true)).toEqual({ szerokosc: 7, wysokosc: 5 });
  });
  it("odrzuca wymiary ponad limit pikseli", () => {
    expect(wymiaryDozwolone({ szerokosc: 4000, wysokosc: 4000 })).toBe(true);
    expect(wymiaryDozwolone({ szerokosc: 10000, wysokosc: MAKS_PIKSELI / 10000 + 1 })).toBe(false);
    expect(wymiaryDozwolone({ szerokosc: 0, wysokosc: 10 })).toBe(false);
  });
});

describe("jasność i kontrast", () => {
  it("bez zmian nie tworzy filtra i nie zmienia pikseli", () => {
    expect(filtrCss(BEZ_KOREKTY)).toBe("none");
    const dane = new Uint8ClampedArray([10, 128, 250, 255]);
    zastosujKorekte(dane, BEZ_KOREKTY);
    expect(Array.from(dane)).toEqual([10, 128, 250, 255]);
  });
  it("jasność +50 mnoży kanały przez 1,5 z obcięciem i zachowuje alfę", () => {
    const dane = new Uint8ClampedArray([100, 200, 0, 77]);
    zastosujKorekte(dane, { jasnosc: 50, kontrast: 0 });
    expect(Array.from(dane)).toEqual([150, 255, 0, 77]);
  });
  it("kontrast −100 spłaszcza obraz do szarości", () => {
    const dane = new Uint8ClampedArray([0, 255, 40, 255]);
    zastosujKorekte(dane, { jasnosc: 0, kontrast: -100 });
    expect(Array.from(dane.slice(0, 3))).toEqual([128, 128, 128]);
  });
  it("filtr CSS ma te same współczynniki", () => {
    expect(filtrCss({ jasnosc: 20, kontrast: -10 })).toBe("brightness(1.2) contrast(0.9)");
  });
});

describe("format zapisu", () => {
  it("JPEG zostaje JPEG-iem, reszta to PNG", () => {
    expect(formatZapisu("image/jpeg")).toBe("image/jpeg");
    expect(formatZapisu("image/jpeg; charset=x")).toBe("image/jpeg");
    expect(formatZapisu("image/png")).toBe("image/png");
    expect(formatZapisu("image/webp")).toBe("image/png");
  });
  it("jakość JPEG mieści się w 0,5–1", () => {
    expect(jakoscJpeg(85)).toBe(0.85);
    expect(jakoscJpeg(10)).toBe(0.5);
    expect(jakoscJpeg(500)).toBe(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
