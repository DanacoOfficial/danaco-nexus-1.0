// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/channel-on-live.ts
// Responsibility:   Implements channel-on-live.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Kanał podglądu przeglądarki agenta na żywo: jeden WebSocket do serwera (api/modules/browser_on_live.py).
//
// Kanał ma jedną kopertę: każda wiadomość z serwera to obiekt z polami `typ` i `seq` (numer nadaje
// wyłącznie serwer), każda wiadomość do serwera ma pole `typ`. Klient nie numeruje niczego.
//
// Przeciwciśnienie po stronie klienta: klatki rysujemy w kolejności, ale gdy poprzednia jeszcze się
// dekoduje, nowsza ją wypiera (rysujemy tylko najnowszą); konsola i sieć trafiają do ograniczonych
// buforów; komunikaty stanu i błędów nigdy nie giną.
//
// Klasa jest jednocześnie źródłem danych inspekcji (`ZrodloInspekcji` z ./typy): panel narzędzi
// (konsola, sieć, elementy) dostaje zdarzenia stąd, a nie z ramki `postMessage` jak w podglądzie
// stron własnych.

import type { WezelDom, WpisKonsoli, WpisSieci, ZdarzenieInspekcji, ZrodloInspekcji } from "./types";

export const SCIEZKA_KANALU = "/api/browser-on-live/ws";

/** Kody zamknięcia zgodne z serwerem (api/modules/browser_on_live.py). */
export const KOD = {
  BRAK_SESJI: 4401,
  OBCY_ORIGIN: 4403,
  BEZCZYNNOSC: 4408,
  ZAJETE: 4409,
  LIMIT: 4429,
} as const;

export type Polaczenie = "laczenie" | "polaczono" | "rozlaczono" | "zamkniete";
export type Sterowanie = "agent" | "uzytkownik";

/** Powód, dla którego kanał nie łączy się ponownie sam. */
export type PowodZamkniecia = "brak-sesji" | "obcy-origin" | "bezczynnosc" | "zajete" | "limit" | null;

export interface StanKanalu {
  polaczenie: Polaczenie;
  /** Czy przeglądarka konta jest uruchomiona (agent otworzył stronę albo użytkownik). */
  aktywna: boolean;
  sterowanie: Sterowanie;
  adres: string;
  tytul: string;
  wskazywanie: boolean;
  powodZamkniecia: PowodZamkniecia;
  /** Ostatni komunikat dla użytkownika (błąd serwera, powód zamknięcia). */
  komunikat: string;
  zgubioneKlatki: number;
  zgubioneWpisy: number;
}

export interface Klatka {
  /** Rozmiar strony w pikselach CSS (układ współrzędnych wejścia). */
  w: number;
  h: number;
  /** Znacznik czasu klatki (ms, zegar serwera) i chwila wysłania z serwera. */
  t: number;
  s: number;
  /** JPEG w base64. */
  dane: string;
}

export interface ObrysElementu {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WskazanyElement {
  wezel: WezelDom;
  obrys: ObrysElementu | null;
}

export interface WiadomoscSerwera {
  typ: string;
  seq?: number;
  [pole: string]: unknown;
}

/** Minimalny interfejs gniazda — pozwala podstawić atrapę w testach. */
export interface GniazdoSieciowe {
  readyState: number;
  onopen: ((zdarzenie: unknown) => void) | null;
  onmessage: ((zdarzenie: { data: unknown }) => void) | null;
  onclose: ((zdarzenie: { code: number }) => void) | null;
  onerror: ((zdarzenie: unknown) => void) | null;
  send(dane: string): void;
  close(kod?: number): void;
}

export interface OpcjeKanalu {
  adres?: string;
  fabryka?: (adres: string) => GniazdoSieciowe;
  zegar?: () => number;
  /** Opóźnienia kolejnych prób ponownego połączenia (ms). */
  opoznieniaPonowien?: number[];
  odstepPingu?: number;
}

const OPOZNIENIA_PONOWIEN = [500, 1000, 2000, 4000, 8000];
const LIMIT_BUFORA = 500;
const MAKS_PONOWIEN_ZAJETE = 5;

/** Adres WebSocketu tej samej witryny (ws:// przy http://, wss:// przy https://). */
export function adresKanalu(lokalizacja: Pick<Location, "protocol" | "host"> = window.location): string {
  return `${lokalizacja.protocol === "https:" ? "wss:" : "ws:"}//${lokalizacja.host}${SCIEZKA_KANALU}`;
}

/** Współrzędne wskaźnika na stronie: układ canvasu (rozmiar na ekranie) → piksele CSS strony. */
export function mapujWspolrzedne(
  wskaznik: { clientX: number; clientY: number },
  prostokat: { left: number; top: number; width: number; height: number },
  stronaW: number,
  stronaH: number,
): { x: number; y: number } | null {
  if (prostokat.width <= 0 || prostokat.height <= 0 || stronaW <= 0 || stronaH <= 0) return null;
  const x = ((wskaznik.clientX - prostokat.left) / prostokat.width) * stronaW;
  const y = ((wskaznik.clientY - prostokat.top) / prostokat.height) * stronaH;
  return { x: Math.min(Math.max(x, 0), stronaW), y: Math.min(Math.max(y, 0), stronaH) };
}

/** Mediana i 95. percentyl z okna ostatnich pomiarów. */
export class PomiarOpoznien {
  private probki: number[] = [];
  constructor(private readonly okno = 300) {}

  dodaj(ms: number): void {
    if (!Number.isFinite(ms)) return;
    this.probki.push(Math.max(0, ms));
    if (this.probki.length > this.okno) this.probki.shift();
  }

  get liczba(): number {
    return this.probki.length;
  }

  percentyl(p: number): number | null {
    if (!this.probki.length) return null;
    const posortowane = [...this.probki].sort((a, b) => a - b);
    const indeks = Math.min(posortowane.length - 1, Math.max(0, Math.ceil((p / 100) * posortowane.length) - 1));
    return posortowane[indeks];
  }

  get mediana(): number | null {
    return this.percentyl(50);
  }

  get p95(): number | null {
    return this.percentyl(95);
  }

  get ostatni(): number | null {
    return this.probki.length ? this.probki[this.probki.length - 1] : null;
  }
}

const STAN_POCZATKOWY: StanKanalu = {
  polaczenie: "laczenie",
  aktywna: false,
  sterowanie: "agent",
  adres: "",
  tytul: "",
  wskazywanie: false,
  powodZamkniecia: null,
  komunikat: "",
  zgubioneKlatki: 0,
  zgubioneWpisy: 0,
};

const KOMUNIKATY_ZAMKNIECIA: Record<Exclude<PowodZamkniecia, null>, string> = {
  "brak-sesji": "Sesja wygasła – zaloguj się ponownie.",
  "obcy-origin": "Połączenie odrzucone: nieznane pochodzenie strony.",
  bezczynnosc: "Podgląd zamknięty po 10 minutach bezczynności.",
  zajete: "Podgląd przeglądarki jest już otwarty w innym oknie tego konta.",
  limit: "Połączenie zamknięte: zbyt wiele zdarzeń na sekundę.",
};

export class KanalNaZywo implements ZrodloInspekcji {
  private gniazdo: GniazdoSieciowe | null = null;
  private stan: StanKanalu = { ...STAN_POCZATKOWY };
  private sluchaczeStanu = new Set<(stan: StanKanalu) => void>();
  private sluchaczeKlatek = new Set<(klatka: Klatka) => void>();
  private sluchaczeInspekcji = new Set<(zdarzenie: ZdarzenieInspekcji) => void>();
  private sluchaczeWskazania = new Set<(wskazano: WskazanyElement) => void>();
  private sluchaczeNajazdu = new Set<(obrys: ObrysElementu | null) => void>();
  private oczekujace = new Map<number, (odpowiedz: WiadomoscSerwera) => void>();
  private bufor: ZdarzenieInspekcji[] = [];
  private numerZadania = 0;
  private proby = 0;
  private licznikZajete = 0;
  private zegarPonowienia: ReturnType<typeof setTimeout> | null = null;
  private zegarPingu: ReturnType<typeof setInterval> | null = null;
  private zamierzoneRozlaczenie = false;
  private przesuniecieZegara = 0;
  private ostatniaKlatka: Klatka | null = null;
  readonly opoznienia = new PomiarOpoznien();
  /** Czas obiegu ping–pong (ms); wraz z przesunięciem zegara pozwala liczyć opóźnienie klatek. */
  rtt: number | null = null;
  private readonly adres: string;
  private readonly fabryka: (adres: string) => GniazdoSieciowe;
  private readonly zegar: () => number;
  private readonly opoznieniaPonowien: number[];
  private readonly odstepPingu: number;

  constructor(opcje: OpcjeKanalu = {}) {
    this.adres = opcje.adres ?? adresKanalu();
    this.fabryka = opcje.fabryka ?? ((adres) => new WebSocket(adres) as unknown as GniazdoSieciowe);
    this.zegar = opcje.zegar ?? (() => Date.now());
    this.opoznieniaPonowien = opcje.opoznieniaPonowien ?? OPOZNIENIA_PONOWIEN;
    this.odstepPingu = opcje.odstepPingu ?? 5000;
  }

  // ---- stan i subskrypcje -----------------------------------------------------------------

  pobierzStan(): StanKanalu {
    return this.stan;
  }

  naStan(sluchacz: (stan: StanKanalu) => void): () => void {
    this.sluchaczeStanu.add(sluchacz);
    return () => this.sluchaczeStanu.delete(sluchacz);
  }

  naKlatke(sluchacz: (klatka: Klatka) => void): () => void {
    this.sluchaczeKlatek.add(sluchacz);
    if (this.ostatniaKlatka) sluchacz(this.ostatniaKlatka);
    return () => this.sluchaczeKlatek.delete(sluchacz);
  }

  naWskazanie(sluchacz: (wskazano: WskazanyElement) => void): () => void {
    this.sluchaczeWskazania.add(sluchacz);
    return () => this.sluchaczeWskazania.delete(sluchacz);
  }

  /** Obrys elementu pod wskaźnikiem w trybie wskazywania (`null` — brak elementu albo koniec trybu). */
  naNajazd(sluchacz: (obrys: ObrysElementu | null) => void): () => void {
    this.sluchaczeNajazdu.add(sluchacz);
    return () => this.sluchaczeNajazdu.delete(sluchacz);
  }

  private ustaw(zmiany: Partial<StanKanalu>): void {
    this.stan = { ...this.stan, ...zmiany };
    for (const sluchacz of this.sluchaczeStanu) sluchacz(this.stan);
  }

  // ---- połączenie -------------------------------------------------------------------------

  polacz(): void {
    this.zamierzoneRozlaczenie = false;
    if (this.gniazdo) return;
    if (this.zegarPonowienia) clearTimeout(this.zegarPonowienia);
    this.zegarPonowienia = null;
    this.ustaw({ polaczenie: "laczenie", komunikat: "" });
    const gniazdo = this.fabryka(this.adres);
    this.gniazdo = gniazdo;
    gniazdo.onopen = () => {
      this.proby = 0;
      this.ustaw({ polaczenie: "polaczono" });
      this.ping();
      if (this.zegarPingu) clearInterval(this.zegarPingu);
      this.zegarPingu = setInterval(() => this.ping(), this.odstepPingu);
    };
    gniazdo.onmessage = (zdarzenie) => this.przetworz(zdarzenie.data);
    gniazdo.onerror = () => undefined;
    gniazdo.onclose = (zdarzenie) => this.poZamknieciu(gniazdo, zdarzenie.code);
  }

  rozlacz(): void {
    this.zamierzoneRozlaczenie = true;
    if (this.zegarPonowienia) clearTimeout(this.zegarPonowienia);
    this.zegarPonowienia = null;
    this.zatrzymajPing();
    const gniazdo = this.gniazdo;
    this.gniazdo = null;
    gniazdo?.close(1000);
    this.ustaw({ polaczenie: "zamkniete" });
  }

  private zatrzymajPing(): void {
    if (this.zegarPingu) clearInterval(this.zegarPingu);
    this.zegarPingu = null;
  }

  private poZamknieciu(gniazdo: GniazdoSieciowe, kod: number): void {
    if (this.gniazdo !== gniazdo) return;
    this.gniazdo = null;
    this.zatrzymajPing();
    for (const odpowiedz of this.oczekujace.values()) odpowiedz({ typ: "blad", kod: "rozlaczono" });
    this.oczekujace.clear();
    if (this.zamierzoneRozlaczenie) return;
    const powod = powodZKodu(kod);
    if (powod === "zajete") {
      // Poprzednie połączenie tego konta mogło się jeszcze nie domknąć po stronie serwera.
      this.licznikZajete += 1;
      if (this.licznikZajete <= MAKS_PONOWIEN_ZAJETE) {
        this.ustaw({ polaczenie: "rozlaczono", komunikat: KOMUNIKATY_ZAMKNIECIA.zajete });
        this.zaplanujPonowienie(2000);
        return;
      }
    }
    if (powod) {
      this.ustaw({ polaczenie: "zamkniete", powodZamkniecia: powod, komunikat: KOMUNIKATY_ZAMKNIECIA[powod] });
      return;
    }
    this.ustaw({ polaczenie: "rozlaczono", komunikat: "Połączenie przerwane – łączenie ponowne…" });
    const opoznienie = this.opoznieniaPonowien[Math.min(this.proby, this.opoznieniaPonowien.length - 1)];
    this.proby += 1;
    this.zaplanujPonowienie(opoznienie);
  }

  private zaplanujPonowienie(opoznienie: number): void {
    if (this.zegarPonowienia) clearTimeout(this.zegarPonowienia);
    this.zegarPonowienia = setTimeout(() => {
      this.zegarPonowienia = null;
      this.polacz();
    }, opoznienie);
  }

  /** Ręczne ponowne połączenie po zamknięciu (na przykład po bezczynności). */
  polaczPonownie(): void {
    this.licznikZajete = 0;
    this.proby = 0;
    this.ustaw({ powodZamkniecia: null });
    this.polacz();
  }

  // ---- wysyłanie --------------------------------------------------------------------------

  wyslij(wiadomosc: Record<string, unknown>): boolean {
    if (!this.gniazdo || this.gniazdo.readyState !== 1) return false;
    this.gniazdo.send(JSON.stringify(wiadomosc));
    return true;
  }

  private ping(): void {
    this.wyslij({ typ: "ping", t: this.zegar() });
  }

  przejmij(): void {
    this.wyslij({ typ: "przejmij" });
  }

  oddaj(): void {
    this.wyslij({ typ: "oddaj" });
  }

  nawiguj(adres: string): void {
    this.wyslij({ typ: "nawiguj", adres });
  }

  historia(akcja: "wstecz" | "dalej" | "odswiez"): void {
    this.wyslij({ typ: "historia", akcja });
  }

  rozmiar(szerokosc: number, wysokosc: number, jakosc?: number): void {
    this.wyslij({ typ: "rozmiar", szerokosc, wysokosc, ...(jakosc ? { jakosc } : {}) });
  }

  zamknijSesje(): void {
    this.wyslij({ typ: "zamknij" });
  }

  mysz(
    zdarzenie: "ruch" | "wcisnieto" | "puszczono" | "kolo",
    x: number,
    y: number,
    reszta: { przycisk?: "lewy" | "srodkowy" | "prawy"; dx?: number; dy?: number; modyfikatory?: number; liczbaKlikniec?: number } = {},
  ): void {
    this.wyslij({ typ: "mysz", zdarzenie, x, y, ...reszta });
  }

  klawisz(zdarzenie: "wcisnieto" | "puszczono", klawisz: string, kod: string, modyfikatory: number): void {
    this.wyslij({ typ: "klawisz", zdarzenie, klawisz, kod, modyfikatory });
  }

  private zadanie(wiadomosc: Record<string, unknown>): Promise<WiadomoscSerwera> {
    const id = ++this.numerZadania;
    return new Promise((rozwiaz) => {
      const limit = setTimeout(() => {
        this.oczekujace.delete(id);
        rozwiaz({ typ: "blad", kod: "limit-czasu" });
      }, 20000);
      this.oczekujace.set(id, (odpowiedz) => {
        clearTimeout(limit);
        rozwiaz(odpowiedz);
      });
      if (!this.wyslij({ ...wiadomosc, id })) {
        clearTimeout(limit);
        this.oczekujace.delete(id);
        rozwiaz({ typ: "blad", kod: "rozlaczono" });
      }
    });
  }

  // ---- odbieranie -------------------------------------------------------------------------

  private przetworz(dane: unknown): void {
    let wiadomosc: WiadomoscSerwera;
    try {
      wiadomosc = JSON.parse(String(dane)) as WiadomoscSerwera;
    } catch {
      return;
    }
    if (!wiadomosc || typeof wiadomosc.typ !== "string") return;
    switch (wiadomosc.typ) {
      case "klatka":
        this.naKlatkeSerwera(wiadomosc);
        break;
      case "stan":
        this.ustaw({
          aktywna: Boolean(wiadomosc.aktywna),
          sterowanie: wiadomosc.sterowanie === "uzytkownik" ? "uzytkownik" : "agent",
          adres: String(wiadomosc.adres ?? ""),
          tytul: String(wiadomosc.tytul ?? ""),
          wskazywanie: Boolean(wiadomosc.wskazywanie),
          zgubioneKlatki: Number(wiadomosc.zgubioneKlatki ?? 0),
          zgubioneWpisy: Number(wiadomosc.zgubioneWpisy ?? 0),
        });
        break;
      case "nawigacja":
        this.ustaw({ adres: String(wiadomosc.adres ?? "") });
        this.emituj({ rodzaj: "nawigacja", adres: String(wiadomosc.adres ?? "") });
        break;
      case "konsola":
        this.emituj({ rodzaj: "konsola", wpis: wpisKonsoli(wiadomosc) });
        break;
      case "siec":
        this.emituj({ rodzaj: "siec", wpis: wpisSieci(wiadomosc) });
        break;
      case "wskazano": {
        const wezel = wiadomosc.wezel as WezelDom;
        const obrys = (wiadomosc.obrys as ObrysElementu | undefined) ?? null;
        this.ustaw({ wskazywanie: false });
        for (const sluchacz of this.sluchaczeWskazania) sluchacz({ wezel, obrys });
        this.emituj({ rodzaj: "wskazano", wezel });
        break;
      }
      case "najazd":
        for (const sluchacz of this.sluchaczeNajazdu) sluchacz((wiadomosc.obrys as ObrysElementu | null) ?? null);
        break;
      case "pong":
        this.poPongu(wiadomosc);
        break;
      case "wezel":
      case "zrzut":
        this.rozwiaz(wiadomosc);
        break;
      case "zamkniete":
        this.ustaw({ aktywna: false, sterowanie: "agent", wskazywanie: false });
        break;
      case "blad":
        this.rozwiaz(wiadomosc);
        this.ustaw({ komunikat: String(wiadomosc.komunikat ?? "") });
        break;
      default:
        break;
    }
  }

  private rozwiaz(wiadomosc: WiadomoscSerwera): void {
    const id = typeof wiadomosc.id === "number" ? wiadomosc.id : null;
    if (id === null) return;
    const odpowiedz = this.oczekujace.get(id);
    if (!odpowiedz) return;
    this.oczekujace.delete(id);
    odpowiedz(wiadomosc);
  }

  private poPongu(wiadomosc: WiadomoscSerwera): void {
    const t = Number(wiadomosc.t);
    const s = Number(wiadomosc.s);
    if (!Number.isFinite(t) || !Number.isFinite(s)) return;
    const teraz = this.zegar();
    this.rtt = Math.max(0, teraz - t);
    // Zegar serwera względem klienta: chwila odpowiedzi serwera to mniej więcej środek obiegu.
    this.przesuniecieZegara = s - (t + this.rtt / 2);
  }

  private naKlatkeSerwera(wiadomosc: WiadomoscSerwera): void {
    const klatka: Klatka = {
      w: Number(wiadomosc.w) || 0,
      h: Number(wiadomosc.h) || 0,
      t: Number(wiadomosc.t) || 0,
      s: Number(wiadomosc.s) || 0,
      dane: String(wiadomosc.dane ?? ""),
    };
    this.ostatniaKlatka = klatka;
    for (const sluchacz of this.sluchaczeKlatek) sluchacz(klatka);
  }

  /** Po narysowaniu klatki: opóźnienie od znacznika czasu klatki CDP do wyświetlenia (ms). */
  zapiszWyswietlenie(klatka: Klatka): number {
    const opoznienie = this.zegar() + this.przesuniecieZegara - klatka.t;
    this.opoznienia.dodaj(opoznienie);
    return opoznienie;
  }

  private emituj(zdarzenie: ZdarzenieInspekcji): void {
    if (zdarzenie.rodzaj === "konsola" || zdarzenie.rodzaj === "siec") {
      this.bufor.push(zdarzenie);
      if (this.bufor.length > LIMIT_BUFORA) this.bufor.shift();
    }
    for (const sluchacz of this.sluchaczeInspekcji) sluchacz(zdarzenie);
  }

  // ---- ZrodloInspekcji --------------------------------------------------------------------

  subskrybuj(cb: (zdarzenie: ZdarzenieInspekcji) => void): () => void {
    this.sluchaczeInspekcji.add(cb);
    // Nowy odbiorca (panel otwarty po fakcie) dostaje wpisy zebrane w buforze.
    for (const zdarzenie of this.bufor) cb(zdarzenie);
    cb({ rodzaj: "gotowe" });
    return () => this.sluchaczeInspekcji.delete(cb);
  }

  wlaczWskazywanie(): void {
    this.wyslij({ typ: "wskazywanie", wlacz: true });
  }

  wylaczWskazywanie(): void {
    this.wyslij({ typ: "wskazywanie", wlacz: false });
  }

  async pobierzWezel(selektor: string): Promise<WezelDom | null> {
    const odpowiedz = await this.zadanie({ typ: "wezel", selektor });
    return odpowiedz.typ === "wezel" ? ((odpowiedz.wezel as WezelDom | null) ?? null) : null;
  }

  async zrzut(): Promise<Blob> {
    const odpowiedz = await this.zadanie({ typ: "zrzut" });
    const dane = odpowiedz.typ === "zrzut" ? String(odpowiedz.dane ?? "") : "";
    if (!dane) throw new Error("Nie udało się wykonać zrzutu strony.");
    const bajty = Uint8Array.from(atob(dane), (znak) => znak.charCodeAt(0));
    return new Blob([bajty], { type: "image/png" });
  }
}

function powodZKodu(kod: number): PowodZamkniecia {
  switch (kod) {
    case KOD.BRAK_SESJI:
      return "brak-sesji";
    case KOD.OBCY_ORIGIN:
      return "obcy-origin";
    case KOD.BEZCZYNNOSC:
      return "bezczynnosc";
    case KOD.ZAJETE:
      return "zajete";
    case KOD.LIMIT:
      return "limit";
    default:
      return null;
  }
}

function wpisKonsoli(w: WiadomoscSerwera): WpisKonsoli {
  return {
    poziom: (["log", "info", "warn", "error", "debug"].includes(String(w.poziom)) ? w.poziom : "log") as WpisKonsoli["poziom"],
    tekst: String(w.tekst ?? ""),
    zrodlo: typeof w.zrodlo === "string" ? w.zrodlo : undefined,
    wiersz: typeof w.wiersz === "number" ? w.wiersz : undefined,
    kolumna: typeof w.kolumna === "number" ? w.kolumna : undefined,
    czas: Number(w.czas) || Date.now(),
  };
}

function wpisSieci(w: WiadomoscSerwera): WpisSieci {
  return {
    metoda: String(w.metoda ?? "GET"),
    adres: String(w.adres ?? ""),
    status: Number(w.status) || 0,
    czasMs: Number(w.czasMs) || 0,
    rodzaj: (["fetch", "xhr", "zasob", "dokument"].includes(String(w.rodzaj)) ? w.rodzaj : "zasob") as WpisSieci["rodzaj"],
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
