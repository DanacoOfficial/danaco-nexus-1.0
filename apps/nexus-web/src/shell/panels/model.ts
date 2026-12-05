// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/model.ts
// Responsibility:   Implements model.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Model układu paneli okna roboczego: typy zawartości, stan układu i czysty reduktor.
//
// Okno ma jeden albo dwa panele. Każdy panel ma własną zawartość (rozmowa, moduł, plik,
// terminal, podgląd strony), a układ – proporcja szerokości i panel aktywny – przetrwa
// przeładowanie (useUkladPaneli). Reduktor nie zna DOM ani pamięci przeglądarki, więc
// testuje się go bez renderowania.

/** Skąd pochodzi plik pokazywany w panelu (kontrakt wspólny z podglądem plików). */
export type RodzajZrodla = "plikiRozmow" | "chmura" | "projektKodu" | "szkicStrony";

/** `kontekst`: id pliku | ścieżka chmury | nazwa projektu | id strony. */
export interface ZrodloPliku {
  rodzaj: RodzajZrodla;
  kontekst: string;
}

export type ZawartoscPanelu =
  | { rodzaj: "rozmowa"; id: string | null; tryb?: "chat" | "code"; projekt?: string }
  | { rodzaj: "modul"; modul: string }
  | { rodzaj: "plik"; zrodlo: ZrodloPliku; sciezka: string; nazwa: string; mime: string; przypiety?: boolean }
  | { rodzaj: "terminal"; projekt?: string }
  | { rodzaj: "preview-www"; adres: string }
  | { rodzaj: "podglad-studia" };

export type RodzajZawartosci = ZawartoscPanelu["rodzaj"];

export type IndeksPanelu = 0 | 1;

/** Jeden albo dwa panele, od lewego do prawego. */
export type ListaPaneli = [ZawartoscPanelu] | [ZawartoscPanelu, ZawartoscPanelu];

export interface UkladPaneli {
  panele: ListaPaneli;
  /** Udział lewego panelu w szerokości okna paneli, 0..1. Przy jednym panelu bez znaczenia. */
  proporcja: number;
  aktywny: IndeksPanelu;
}

/** Absolutne granice proporcji; ciaśniejsze wynikają z minimalnej szerokości panelu. */
export const PROPORCJA_MIN = 0.1;
export const PROPORCJA_MAX = 0.9;
export const PROPORCJA_DOMYSLNA = 0.5;

/** Najmniejsza szerokość panelu w pikselach zależnie od szerokości okna; null – karty. */
export function minSzerokoscPanelu(szerokoscOkna: number): number | null {
  if (szerokoscOkna >= 1280) return 400;
  if (szerokoscOkna >= 1024) return 360;
  return null;
}

/**
 * Granice proporcji lewego panelu dla szerokości kontenera i najmniejszej szerokości panelu.
 * Gdy oba minima się nie mieszczą, zostaje sama połowa.
 */
export function granicaProporcji(
  szerokoscKontenera: number,
  minPanel: number | null,
): { min: number; max: number } {
  if (!minPanel || szerokoscKontenera <= 0) return { min: PROPORCJA_MIN, max: PROPORCJA_MAX };
  const ulamek = minPanel / szerokoscKontenera;
  if (ulamek >= 0.5) return { min: 0.5, max: 0.5 };
  return { min: Math.max(PROPORCJA_MIN, ulamek), max: Math.min(PROPORCJA_MAX, 1 - ulamek) };
}

export type AkcjaUkladu =
  | { typ: "otworz-obok"; zawartosc: ZawartoscPanelu }
  | { typ: "zamknij"; indeks: IndeksPanelu }
  | { typ: "zamien" }
  | { typ: "ustaw-proporcje"; wartosc: number; min?: number; max?: number }
  | { typ: "przenies-fokus"; cel: IndeksPanelu | "lewo" | "prawo" }
  | { typ: "podmien-zawartosc"; indeks: IndeksPanelu; zawartosc: ZawartoscPanelu; wymus?: boolean }
  | { typ: "przypnij"; indeks: IndeksPanelu; przypiety?: boolean }
  | { typ: "zastap"; uklad: UkladPaneli };

export function ukladDomyslny(zawartosc: ZawartoscPanelu): UkladPaneli {
  return { panele: [zawartosc], proporcja: PROPORCJA_DOMYSLNA, aktywny: 0 };
}

export function ograniczProporcje(wartosc: number, min = PROPORCJA_MIN, max = PROPORCJA_MAX): number {
  if (!Number.isFinite(wartosc)) return PROPORCJA_DOMYSLNA;
  const dolna = Math.max(PROPORCJA_MIN, Math.min(min, max));
  const gorna = Math.min(PROPORCJA_MAX, Math.max(min, max));
  return Math.min(gorna, Math.max(dolna, wartosc));
}

function przypietyPlik(z: ZawartoscPanelu | undefined): boolean {
  return z?.rodzaj === "plik" && z.przypiety === true;
}

/** Czy zawartość jest ta sama (do rozpoznania „już otwarte”). */
export function tazSamaZawartosc(a: ZawartoscPanelu, b: ZawartoscPanelu): boolean {
  if (a.rodzaj !== b.rodzaj) return false;
  switch (a.rodzaj) {
    case "rozmowa":
      return a.id === (b as typeof a).id && (a.projekt ?? "") === ((b as typeof a).projekt ?? "");
    case "modul":
      return a.modul === (b as typeof a).modul;
    case "plik": {
      const drugi = b as typeof a;
      return a.zrodlo.rodzaj === drugi.zrodlo.rodzaj && a.zrodlo.kontekst === drugi.zrodlo.kontekst && a.sciezka === drugi.sciezka;
    }
    case "terminal":
      return (a.projekt ?? "") === ((b as typeof a).projekt ?? "");
    case "preview-www":
      return a.adres === (b as typeof a).adres;
    case "podglad-studia":
      return true;
  }
}

/** Nazwa zawartości na kartach i w menu panelu. */
export function nazwaZawartosci(z: ZawartoscPanelu): string {
  switch (z.rodzaj) {
    case "rozmowa":
      return z.tryb === "code" && z.projekt ? `Sesja: ${z.projekt}` : "Rozmowa";
    case "modul":
      return z.modul;
    case "plik":
      return z.nazwa;
    case "terminal":
      return z.projekt ? `Terminal: ${z.projekt}` : "Terminal";
    case "preview-www":
      return "Podgląd strony";
    case "podglad-studia":
      return "Studio";
  }
}

export function reduktorUkladu(stan: UkladPaneli, akcja: AkcjaUkladu): UkladPaneli {
  switch (akcja.typ) {
    case "otworz-obok": {
      if (stan.panele.length === 1) {
        return { ...stan, panele: [stan.panele[0], akcja.zawartosc], aktywny: 1 };
      }
      // Dwa panele: nowa zawartość trafia do panelu, który nie jest aktywny (obok bieżącej pracy).
      const cel: IndeksPanelu = stan.aktywny === 0 ? 1 : 0;
      if (przypietyPlik(stan.panele[cel])) return stan;
      const panele: ListaPaneli = cel === 0 ? [akcja.zawartosc, stan.panele[1]] : [stan.panele[0], akcja.zawartosc];
      return { ...stan, panele, aktywny: cel };
    }
    case "zamknij": {
      if (stan.panele.length === 1) return stan;
      const zostaje = stan.panele[akcja.indeks === 0 ? 1 : 0];
      return { panele: [zostaje], proporcja: PROPORCJA_DOMYSLNA, aktywny: 0 };
    }
    case "zamien": {
      if (stan.panele.length === 1) return stan;
      return {
        panele: [stan.panele[1], stan.panele[0]],
        proporcja: ograniczProporcje(1 - stan.proporcja),
        aktywny: stan.aktywny === 0 ? 1 : 0,
      };
    }
    case "ustaw-proporcje": {
      if (stan.panele.length === 1) return stan;
      const proporcja = ograniczProporcje(akcja.wartosc, akcja.min, akcja.max);
      return proporcja === stan.proporcja ? stan : { ...stan, proporcja };
    }
    case "przenies-fokus": {
      if (stan.panele.length === 1) return stan;
      const cel: IndeksPanelu = akcja.cel === "lewo" ? 0 : akcja.cel === "prawo" ? 1 : akcja.cel;
      return cel === stan.aktywny ? stan : { ...stan, aktywny: cel };
    }
    case "podmien-zawartosc": {
      const biezaca = stan.panele[akcja.indeks];
      if (!biezaca) return stan;
      if (przypietyPlik(biezaca) && !akcja.wymus) return stan;
      const panele = stan.panele.map((z, i) => (i === akcja.indeks ? akcja.zawartosc : z)) as ListaPaneli;
      return { ...stan, panele };
    }
    case "przypnij": {
      const biezaca = stan.panele[akcja.indeks];
      if (!biezaca || biezaca.rodzaj !== "plik") return stan;
      const przypiety = akcja.przypiety ?? !biezaca.przypiety;
      if (przypiety === (biezaca.przypiety === true)) return stan;
      const panele = stan.panele.map((z, i) => (i === akcja.indeks ? { ...biezaca, przypiety } : z)) as ListaPaneli;
      return { ...stan, panele };
    }
    case "zastap":
      return akcja.uklad;
  }
}

// --- Walidacja zapisanego układu (dane z localStorage są niezaufane) ---

const RODZAJE_ZRODLA: readonly RodzajZrodla[] = ["plikiRozmow", "chmura", "projektKodu", "szkicStrony"];

const jestObiektem = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const opcjonalnyTekst = (v: unknown) => v === undefined || typeof v === "string";

export function walidujZawartosc(v: unknown): ZawartoscPanelu | null {
  if (!jestObiektem(v)) return null;
  switch (v.rodzaj) {
    case "rozmowa": {
      if (!(v.id === null || typeof v.id === "string")) return null;
      if (!(v.tryb === undefined || v.tryb === "chat" || v.tryb === "code")) return null;
      if (!opcjonalnyTekst(v.projekt)) return null;
      const wynik: ZawartoscPanelu = { rodzaj: "rozmowa", id: v.id };
      if (v.tryb) wynik.tryb = v.tryb;
      if (typeof v.projekt === "string") wynik.projekt = v.projekt;
      return wynik;
    }
    case "modul":
      return typeof v.modul === "string" && v.modul ? { rodzaj: "modul", modul: v.modul } : null;
    case "plik": {
      const z = v.zrodlo;
      if (!jestObiektem(z) || !RODZAJE_ZRODLA.includes(z.rodzaj as RodzajZrodla) || typeof z.kontekst !== "string") return null;
      if (typeof v.sciezka !== "string" || typeof v.nazwa !== "string" || typeof v.mime !== "string") return null;
      if (!(v.przypiety === undefined || typeof v.przypiety === "boolean")) return null;
      const wynik: ZawartoscPanelu = {
        rodzaj: "plik",
        zrodlo: { rodzaj: z.rodzaj as RodzajZrodla, kontekst: z.kontekst },
        sciezka: v.sciezka,
        nazwa: v.nazwa,
        mime: v.mime,
      };
      if (v.przypiety) wynik.przypiety = true;
      return wynik;
    }
    case "terminal":
      if (!opcjonalnyTekst(v.projekt)) return null;
      return typeof v.projekt === "string" ? { rodzaj: "terminal", projekt: v.projekt } : { rodzaj: "terminal" };
    case "preview-www":
      return typeof v.adres === "string" ? { rodzaj: "preview-www", adres: v.adres } : null;
    case "podglad-studia":
      return { rodzaj: "podglad-studia" };
    default:
      return null;
  }
}

/** Układ z nieznanego JSON-a albo null, gdy kształt się nie zgadza. */
export function walidujUklad(v: unknown): UkladPaneli | null {
  if (!jestObiektem(v) || !Array.isArray(v.panele)) return null;
  if (v.panele.length < 1 || v.panele.length > 2) return null;
  const zawartosci = v.panele.map(walidujZawartosc);
  if (zawartosci.some((z) => z === null)) return null;
  if (typeof v.proporcja !== "number" || !Number.isFinite(v.proporcja)) return null;
  if (v.aktywny !== 0 && v.aktywny !== 1) return null;
  if (v.aktywny >= zawartosci.length) return null;
  return {
    panele: zawartosci as ListaPaneli,
    proporcja: ograniczProporcje(v.proporcja),
    aktywny: v.aktywny,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
