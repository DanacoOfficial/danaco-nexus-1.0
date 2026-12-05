// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/image-operations.ts
// Responsibility:   Implements image-operations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Czyste obliczenia edytora obrazu: wymiary, kadr, transformacje i korekta kolorów.
// Bez canvasu i DOM – dzięki temu testują się w jsdom; płótno tylko je wykonuje.

export interface Prostokat {
  x: number;
  y: number;
  szerokosc: number;
  wysokosc: number;
}

export interface Wymiary {
  szerokosc: number;
  wysokosc: number;
}

export type ProporcjaKadru = "dowolne" | "1:1" | "4:3" | "16:9";
export type Uchwyt = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/** Największa liczba pikseli obrazu, którą edytor przyjmuje (ochrona pamięci przeglądarki). */
export const MAKS_PIKSELI = 40_000_000;
export const MIN_BOK = 1;
/** Najmniejszy bok kadru w pikselach obrazu. */
export const MIN_KADR = 8;

export const PROPORCJE: { wartosc: ProporcjaKadru; etykieta: string }[] = [
  { wartosc: "dowolne", etykieta: "Dowolne" },
  { wartosc: "1:1", etykieta: "1:1" },
  { wartosc: "4:3", etykieta: "4:3" },
  { wartosc: "16:9", etykieta: "16:9" },
];

/** Stosunek szerokości do wysokości; ``null`` dla kadru dowolnego. */
export function stosunekProporcji(proporcja: ProporcjaKadru): number | null {
  switch (proporcja) {
    case "1:1":
      return 1;
    case "4:3":
      return 4 / 3;
    case "16:9":
      return 16 / 9;
    default:
      return null;
  }
}

export const ogranicz = (wartosc: number, min: number, max: number): number => Math.min(Math.max(wartosc, min), max);

/** Wymiary po obrocie o ``cwierc`` ćwiartek (90° zgodnie z ruchem wskazówek zegara). */
export function wymiaryPoObrocie({ szerokosc, wysokosc }: Wymiary, cwierc: number): Wymiary {
  return Math.abs(cwierc) % 2 === 1 ? { szerokosc: wysokosc, wysokosc: szerokosc } : { szerokosc, wysokosc };
}

/**
 * Macierz płótna 2D (a, b, c, d, e, f) dla obrotu i odbić obrazu o wymiarach źródła
 * ``zrodlo``. Najpierw odbicie w układzie źródła, potem obrót o ``cwierc`` ćwiartek.
 * Wynikowe płótno ma wymiary ``wymiaryPoObrocie(zrodlo, cwierc)``.
 */
export function macierzTransformacji(
  zrodlo: Wymiary,
  cwierc: number,
  odbicieOdRazu: { poziomo: boolean; pionowo: boolean } = { poziomo: false, pionowo: false },
): [number, number, number, number, number, number] {
  const { szerokosc: w, wysokosc: h } = zrodlo;
  // Odbicie: x' = sx*x + tx, y' = sy*y + ty.
  const sx = odbicieOdRazu.poziomo ? -1 : 1;
  const sy = odbicieOdRazu.pionowo ? -1 : 1;
  let m: [number, number, number, number, number, number] = [sx, 0, 0, sy, odbicieOdRazu.poziomo ? w : 0, odbicieOdRazu.pionowo ? h : 0];
  let aktualne = { szerokosc: w, wysokosc: h };
  const obrotow = ((cwierc % 4) + 4) % 4;
  for (let i = 0; i < obrotow; i += 1) {
    // Obrót o 90° w prawo: (x, y) -> (H - y, x), gdzie H to wysokość przed obrotem.
    const H = aktualne.wysokosc;
    const [a, b, c, d, e, f] = m;
    m = [-b, a, -d, c, H - f, e];
    aktualne = { szerokosc: aktualne.wysokosc, wysokosc: aktualne.szerokosc };
  }
  // Bez „−0”: równość i zapisy macierzy zostają czytelne.
  return m.map((v) => (v === 0 ? 0 : v)) as typeof m;
}

/** Obraz po transformacji punktu macierzą (do testów i kadru). */
export function przeksztalcPunkt(m: readonly number[], x: number, y: number): { x: number; y: number } {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

export interface ZmianaRozmiaru {
  szerokosc?: number;
  wysokosc?: number;
}

/** Nowe wymiary przy zmianie jednego boku; z ``zachowajProporcje`` drugi bok wynika z proporcji. */
export function wymiaryPoZmianieRozmiaru(
  biezace: Wymiary,
  zmiana: ZmianaRozmiaru,
  zachowajProporcje: boolean,
): Wymiary {
  const okragl = (n: number) => Math.max(MIN_BOK, Math.round(n));
  let szerokosc = zmiana.szerokosc !== undefined ? okragl(zmiana.szerokosc) : biezace.szerokosc;
  let wysokosc = zmiana.wysokosc !== undefined ? okragl(zmiana.wysokosc) : biezace.wysokosc;
  if (zachowajProporcje) {
    if (zmiana.szerokosc !== undefined) wysokosc = okragl((szerokosc * biezace.wysokosc) / biezace.szerokosc);
    else if (zmiana.wysokosc !== undefined) szerokosc = okragl((wysokosc * biezace.szerokosc) / biezace.wysokosc);
  }
  return { szerokosc, wysokosc };
}

/** Czy wymiary mieszczą się w limicie pikseli. */
export function wymiaryDozwolone({ szerokosc, wysokosc }: Wymiary): boolean {
  return szerokosc >= MIN_BOK && wysokosc >= MIN_BOK && szerokosc * wysokosc <= MAKS_PIKSELI;
}

/** Największy wyśrodkowany kadr o danej proporcji (dla ``null`` – cały obraz). */
export function kadrPoczatkowy(obraz: Wymiary, stosunek: number | null): Prostokat {
  if (stosunek === null) return { x: 0, y: 0, szerokosc: obraz.szerokosc, wysokosc: obraz.wysokosc };
  let szerokosc = obraz.szerokosc;
  let wysokosc = Math.round(szerokosc / stosunek);
  if (wysokosc > obraz.wysokosc) {
    wysokosc = obraz.wysokosc;
    szerokosc = Math.round(wysokosc * stosunek);
  }
  return {
    x: Math.round((obraz.szerokosc - szerokosc) / 2),
    y: Math.round((obraz.wysokosc - wysokosc) / 2),
    szerokosc,
    wysokosc,
  };
}

/** Kadr przesunięty o (dx, dy), zawsze w granicach obrazu. */
export function przesunKadr(kadr: Prostokat, dx: number, dy: number, obraz: Wymiary): Prostokat {
  return {
    ...kadr,
    x: Math.round(ogranicz(kadr.x + dx, 0, obraz.szerokosc - kadr.szerokosc)),
    y: Math.round(ogranicz(kadr.y + dy, 0, obraz.wysokosc - kadr.wysokosc)),
  };
}

/**
 * Kadr po przeciągnięciu uchwytu o (dx, dy). Przy ustalonej proporcji bok
 * prowadzący (w rogu – szerokość) wyznacza drugi; wynik zawsze mieści się w obrazie
 * i nie jest mniejszy niż ``MIN_KADR``.
 */
export function zmienKadr(
  kadr: Prostokat,
  uchwyt: Uchwyt,
  dx: number,
  dy: number,
  obraz: Wymiary,
  stosunek: number | null,
): Prostokat {
  let lewo = kadr.x;
  let gora = kadr.y;
  let prawo = kadr.x + kadr.szerokosc;
  let dol = kadr.y + kadr.wysokosc;
  if (uchwyt.includes("w")) lewo += dx;
  if (uchwyt.includes("e")) prawo += dx;
  if (uchwyt.includes("n")) gora += dy;
  if (uchwyt.includes("s")) dol += dy;
  lewo = ogranicz(lewo, 0, prawo - MIN_KADR);
  prawo = ogranicz(prawo, lewo + MIN_KADR, obraz.szerokosc);
  gora = ogranicz(gora, 0, dol - MIN_KADR);
  dol = ogranicz(dol, gora + MIN_KADR, obraz.wysokosc);
  let szerokosc = prawo - lewo;
  let wysokosc = dol - gora;
  if (stosunek !== null) {
    const boczny = uchwyt === "n" || uchwyt === "s";
    // Kotwica: przeciwległy narożnik (albo środek boku, którego uchwyt się nie rusza).
    if (boczny) szerokosc = wysokosc * stosunek;
    else wysokosc = szerokosc / stosunek;
    const kotwicaX = uchwyt.includes("w") ? kadr.x + kadr.szerokosc : uchwyt.includes("e") ? kadr.x : kadr.x + kadr.szerokosc / 2;
    const kotwicaY = uchwyt.includes("n") ? kadr.y + kadr.wysokosc : uchwyt.includes("s") ? kadr.y : kadr.y + kadr.wysokosc / 2;
    // Największy kadr o tej proporcji, który mieści się między kotwicą a granicą obrazu.
    const dostepnaSzer = uchwyt.includes("w") ? kotwicaX : uchwyt.includes("e") ? obraz.szerokosc - kotwicaX : 2 * Math.min(kotwicaX, obraz.szerokosc - kotwicaX);
    const dostepnaWys = uchwyt.includes("n") ? kotwicaY : uchwyt.includes("s") ? obraz.wysokosc - kotwicaY : 2 * Math.min(kotwicaY, obraz.wysokosc - kotwicaY);
    const maksSzer = Math.min(dostepnaSzer, dostepnaWys * stosunek);
    szerokosc = ogranicz(szerokosc, MIN_KADR, Math.max(MIN_KADR, maksSzer));
    wysokosc = szerokosc / stosunek;
    lewo = uchwyt.includes("w") ? kotwicaX - szerokosc : uchwyt.includes("e") ? kotwicaX : kotwicaX - szerokosc / 2;
    gora = uchwyt.includes("n") ? kotwicaY - wysokosc : uchwyt.includes("s") ? kotwicaY : kotwicaY - wysokosc / 2;
  }
  return {
    x: Math.round(lewo),
    y: Math.round(gora),
    szerokosc: Math.round(szerokosc),
    wysokosc: Math.round(wysokosc),
  };
}

/** Kadr dopasowany do nowej proporcji: największy o tym stosunku mieszczący się w bieżącym, wyśrodkowany. */
export function dopasujKadrDoProporcji(kadr: Prostokat, obraz: Wymiary, stosunek: number | null): Prostokat {
  if (stosunek === null) return kadr;
  let szerokosc = kadr.szerokosc;
  let wysokosc = Math.round(szerokosc / stosunek);
  if (wysokosc > kadr.wysokosc) {
    wysokosc = kadr.wysokosc;
    szerokosc = Math.round(wysokosc * stosunek);
  }
  return przesunKadr(
    {
      x: kadr.x + Math.round((kadr.szerokosc - szerokosc) / 2),
      y: kadr.y + Math.round((kadr.wysokosc - wysokosc) / 2),
      szerokosc,
      wysokosc,
    },
    0,
    0,
    obraz,
  );
}

// --- korekta kolorów --------------------------------------------------------------------

export interface Korekta {
  /** -100…100; 0 – bez zmian. */
  jasnosc: number;
  /** -100…100; 0 – bez zmian. */
  kontrast: number;
}

export const BEZ_KOREKTY: Korekta = { jasnosc: 0, kontrast: 0 };

export const czyKorekta = (korekta: Korekta): boolean => korekta.jasnosc !== 0 || korekta.kontrast !== 0;

/** Wartość dla ``filter`` CSS – podgląd na żywo; te same współczynniki, co ``zastosujKorekte``. */
export function filtrCss(korekta: Korekta): string {
  if (!czyKorekta(korekta)) return "none";
  return `brightness(${wspolczynnik(korekta.jasnosc)}) contrast(${wspolczynnik(korekta.kontrast)})`;
}

const wspolczynnik = (suwak: number): number => Math.round((1 + ogranicz(suwak, -100, 100) / 100) * 1000) / 1000;

/**
 * Korekta jasności i kontrastu w miejscu na danych RGBA (jak CSS ``brightness`` potem
 * ``contrast``): v·j, potem (v − 127,5)·k + 127,5. Kanał alfa bez zmian.
 */
export function zastosujKorekte(dane: Uint8ClampedArray, korekta: Korekta): void {
  const j = wspolczynnik(korekta.jasnosc);
  const k = wspolczynnik(korekta.kontrast);
  for (let i = 0; i < dane.length; i += 4) {
    for (let kanal = 0; kanal < 3; kanal += 1) {
      dane[i + kanal] = (dane[i + kanal] * j - 127.5) * k + 127.5;
    }
  }
}

// --- zapis ------------------------------------------------------------------------------

export type FormatZapisu = "image/png" | "image/jpeg";

/** Format zapisu zgodny z typem pliku: JPEG zostaje JPEG-iem, wszystko inne to PNG. */
export function formatZapisu(mime: string): FormatZapisu {
  const typ = mime.split(";", 1)[0].trim().toLowerCase();
  return typ === "image/jpeg" || typ === "image/jpg" ? "image/jpeg" : "image/png";
}

/** Jakość JPEG dla ``toBlob`` (0–1) z wartości suwaka 50–100. */
export const jakoscJpeg = (procent: number): number => ogranicz(procent, 50, 100) / 100;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
