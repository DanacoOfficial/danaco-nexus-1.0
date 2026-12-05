// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/channel-frames.ts
// Responsibility:   Implements channel-frames.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Kanał postMessage między aplikacją a ramką podglądu (protokół w public/preview/tools.js, wersja 1).
// Ramka ma pochodzenie „null” (sandbox bez allow-same-origin), więc jedyną kontrolą nadawcy jest
// event.source === ramka.contentWindow – pochodzenia porównywać się nie da.

import type {
  NaruszenieDostepnosci,
  WezelDom,
  WpisKonsoli,
  WpisSieci,
  ZdarzenieInspekcji,
  ZrodloInspekcji,
} from "./types";

export const PRZESTRZEN = "nexus-inspekcja";
export const WERSJA_PROTOKOLU = 1;
const CZAS_ODPOWIEDZI_MS = 15000;
const LIMIT_BUFORA = 500;

// Treść wiadomości pisze kod podglądanej strony, więc kształt węzła sprawdzamy przed użyciem.
function poprawnyWezel(wartosc: unknown): wartosc is WezelDom {
  if (!wartosc || typeof wartosc !== "object") return false;
  const w = wartosc as Partial<WezelDom>;
  return (
    typeof w.selektor === "string" &&
    typeof w.znacznik === "string" &&
    !!w.atrybuty &&
    typeof w.atrybuty === "object" &&
    Object.values(w.atrybuty).every((v) => typeof v === "string")
  );
}

export interface ZrodloRamki extends ZrodloInspekcji {
  dostepnosc(): Promise<NaruszenieDostepnosci[]>;
  /** Odłącza nasłuch okna. */
  zamknij(): void;
}

interface Oczekujace {
  ok: (dane: any) => void;
  blad: (e: Error) => void;
  zegar: ReturnType<typeof setTimeout>;
}

function naBlob(dataUrl: string): Blob {
  const [naglowek, dane] = dataUrl.split(",");
  const mime = /data:([^;]+)/.exec(naglowek ?? "")?.[1] ?? "image/png";
  const bajty = atob(dane ?? "");
  const tablica = new Uint8Array(bajty.length);
  for (let i = 0; i < bajty.length; i++) tablica[i] = bajty.charCodeAt(i);
  return new Blob([tablica], { type: mime });
}

export function utworzKanalRamki(pobierzRamke: () => HTMLIFrameElement | null): ZrodloRamki {
  const sluchacze = new Set<(z: ZdarzenieInspekcji) => void>();
  const oczekujace = new Map<number, Oczekujace>();
  let licznik = 0;

  // Bufor bieżącego dokumentu: ramka zaczyna nadawać, zanim panel narzędzi zdąży się podpiąć,
  // więc nowy subskrybent dostaje najpierw zapis wpisów od początku ładowania strony.
  let bufor: ZdarzenieInspekcji[] = [];
  const rozglos = (z: ZdarzenieInspekcji) => {
    if (z.rodzaj === "nawigacja") bufor = [z];
    else if (z.rodzaj === "konsola" || z.rodzaj === "siec") bufor = [...bufor, z].slice(-2 * LIMIT_BUFORA);
    sluchacze.forEach((cb) => cb(z));
  };

  const naKomunikat = (zdarzenie: MessageEvent) => {
    const ramka = pobierzRamke();
    if (!ramka || !ramka.contentWindow || zdarzenie.source !== ramka.contentWindow) return;
    const d = zdarzenie.data;
    if (!d || typeof d !== "object" || d.ns !== PRZESTRZEN || d.v !== WERSJA_PROTOKOLU) return;
    switch (d.typ) {
      case "gotowe":
        if (typeof d.adres === "string") rozglos({ rodzaj: "nawigacja", adres: d.adres });
        rozglos({ rodzaj: "gotowe" });
        break;
      case "konsola":
        rozglos({ rodzaj: "konsola", wpis: d.wpis as WpisKonsoli });
        break;
      case "siec":
        rozglos({ rodzaj: "siec", wpis: d.wpis as WpisSieci });
        break;
      case "wskazano":
        if (poprawnyWezel(d.wezel)) rozglos({ rodzaj: "wskazano", wezel: d.wezel });
        break;
      case "wezel":
      case "dostepnosc":
      case "zrzut": {
        const czeka = oczekujace.get(d.id);
        if (!czeka) break;
        oczekujace.delete(d.id);
        clearTimeout(czeka.zegar);
        if (d.blad) czeka.blad(new Error(String(d.blad)));
        else czeka.ok(d);
        break;
      }
    }
  };
  window.addEventListener("message", naKomunikat);

  const polecenie = (typ: string, reszta: Record<string, unknown> = {}) => {
    pobierzRamke()?.contentWindow?.postMessage({ ns: PRZESTRZEN, v: WERSJA_PROTOKOLU, typ, ...reszta }, "*");
  };

  const zapytanie = <T>(typ: string, reszta: Record<string, unknown> = {}): Promise<T> =>
    new Promise<T>((ok, blad) => {
      const ramka = pobierzRamke()?.contentWindow;
      if (!ramka) return blad(new Error("Podgląd nie jest otwarty"));
      const id = ++licznik;
      const zegar = setTimeout(() => {
        oczekujace.delete(id);
        blad(new Error("Strona nie odpowiada"));
      }, CZAS_ODPOWIEDZI_MS);
      oczekujace.set(id, { ok: ok as (d: any) => void, blad, zegar });
      polecenie(typ, { id, ...reszta });
    });

  return {
    subskrybuj(cb) {
      bufor.forEach((z) => cb(z));
      sluchacze.add(cb);
      return () => sluchacze.delete(cb);
    },
    wlaczWskazywanie: () => polecenie("wlacz-wskazywanie"),
    wylaczWskazywanie: () => polecenie("wylacz-wskazywanie"),
    async pobierzWezel(selektor) {
      const odp = await zapytanie<{ wezel: WezelDom | null }>("pobierz-wezel", { selektor });
      return odp.wezel;
    },
    async zrzut(selektor) {
      const odp = await zapytanie<{ dane: string }>("zrzut", selektor ? { selektor } : {});
      return naBlob(odp.dane);
    },
    async dostepnosc() {
      const odp = await zapytanie<{ naruszenia: NaruszenieDostepnosci[] }>("dostepnosc");
      return odp.naruszenia;
    },
    zamknij() {
      window.removeEventListener("message", naKomunikat);
      oczekujace.forEach((c) => clearTimeout(c.zegar));
      oczekujace.clear();
      sluchacze.clear();
      bufor = [];
    },
  };
}

const CSP_SRCDOC =
  "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' __ORIGIN__ https://unpkg.com https://cdn.jsdelivr.net " +
  "https://cdnjs.cloudflare.com https://esm.sh https://cdn.tailwindcss.com; " +
  "style-src 'unsafe-inline' https:; img-src https: data: blob:; font-src https: data:; " +
  "media-src https: data: blob:; connect-src https:; frame-src https:; object-src 'none'; base-uri 'none'; form-action https:";

/** Dokument z wyniku rozmowy: polityka treści w znaczniku meta i skrypt narzędzi (ramka bez własnego serwera). */
export function dokumentZNarzedziami(html: string, origin: string): string {
  const wstawka =
    `<meta http-equiv="Content-Security-Policy" content="${CSP_SRCDOC.replace("__ORIGIN__", origin)}">` +
    `<script src="${origin}/preview/tools.js"></script>`;
  const glowa = /<head(?:\s[^>]*)?>/i.exec(html) ?? /<html(?:\s[^>]*)?>/i.exec(html);
  if (glowa) return html.slice(0, glowa.index + glowa[0].length) + wstawka + html.slice(glowa.index + glowa[0].length);
  return wstawka + html;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
