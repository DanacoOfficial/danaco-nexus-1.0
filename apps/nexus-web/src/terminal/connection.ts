// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/connection.ts
// Responsibility:   Implements connection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Połączenie z terminalem: WebSocket, ramki, pulsowanie i ponowne łączenie po zerwaniu.
//
// Klasa nie zna xterm.js ani Reacta – dostaje wywołania zwrotne, dzięki czemu cały
// protokół sprawdza się na fałszywym WebSocket.

import {
  adresTerminala,
  KODY_OSTATECZNE,
  KODY_Z_KOMUNIKATEM_SERWERA,
  KOMUNIKAT_SESJA_WYGASLA,
  KOMUNIKATY_KODOW,
  KOMUNIKATY_KONCA,
  odczytajRamke,
  type LimityTerminala,
  type RamkaKoniec,
} from "./protocol";

export type StanPolaczenia = "laczenie" | "polaczono" | "ponawianie" | "zakonczono";

export interface ZdarzeniaPolaczenia {
  /** Bajty wyjścia powłoki. */
  naDane(bajty: Uint8Array): void;
  naStan(stan: StanPolaczenia, szczegoly?: { proba?: number; za_ms?: number }): void;
  /** Ramka `gotowe`; `ponownie` – dołączono do żyjącej sesji (serwer odtwarza ostatnie wyjście). */
  naGotowe(sesja: string, limity: LimityTerminala, ponownie: boolean): void;
  /** Sesja zakończona na dobre: komunikat po polsku dla panelu. */
  naKoniec(komunikat: string, kod: number): void;
}

export interface OpcjePolaczenia {
  projekt: string;
  /** Wstawka do testów; domyślnie natywny WebSocket. */
  fabryka?: (adres: string) => WebSocket;
  lokalizacja?: Pick<Location, "protocol" | "host">;
}

export const INTERWAL_PING_MS = 25_000;
export const START_PONOWIEN_MS = 1_000;
export const MAKS_PONOWIEN_MS = 60_000;
/** Po tylu nieudanych próbach (ok. dwóch minut) serwer i tak zdążył zabić powłokę. */
export const MAKS_PROB = 8;
/** Brak jakiejkolwiek ramki (także `pong`) tak długo oznacza martwe połączenie. */
export const LIMIT_CISZY_MS = 70_000;
/** Własny kod zamknięcia: klient uznał połączenie za martwe (nie kończy sesji na serwerze). */
export const KOD_MARTWE_POLACZENIE = 4000;

const OTWARTE = 1;

export function opoznieniePonowienia(proba: number): number {
  return Math.min(START_PONOWIEN_MS * 2 ** Math.max(0, proba - 1), MAKS_PONOWIEN_MS);
}

export class PolaczenieTerminala {
  private gniazdo: WebSocket | null = null;
  private sesja: string | undefined;
  private proba = 0;
  private zamkniete = false;
  private koniecOtrzymany: RamkaKoniec | null = null;
  private ostatniBlad = "";
  private rozmiar: { kolumny: number; wiersze: number } | null = null;
  private zegarPing: ReturnType<typeof setInterval> | null = null;
  private zegarPonowienia: ReturnType<typeof setTimeout> | null = null;
  private ostatniaRamka = 0;
  private dolaczam = false;
  private limity: LimityTerminala | null = null;
  private readonly kodowanie = new TextEncoder();

  constructor(
    private readonly opcje: OpcjePolaczenia,
    private readonly zdarzenia: ZdarzeniaPolaczenia,
  ) {}

  get idSesji(): string | undefined {
    return this.sesja;
  }

  get limityTerminali(): LimityTerminala | null {
    return this.limity;
  }

  start(): void {
    this.zamkniete = false;
    this.proba = 0;
    this.otworz();
  }

  /** Wysyła wejście (klawiatura, wklejanie) jako ramkę binarną UTF-8. */
  wyslij(tekst: string): void {
    this.wyslijBajty(this.kodowanie.encode(tekst));
  }

  wyslijBajty(bajty: Uint8Array<ArrayBuffer>): void {
    if (this.gniazdo?.readyState === OTWARTE) this.gniazdo.send(bajty);
  }

  /** Przekazuje rozmiar okna; po ponownym połączeniu jest wysyłany jeszcze raz. */
  zmienRozmiar(kolumny: number, wiersze: number): void {
    this.rozmiar = { kolumny, wiersze };
    this.wyslijRozmiar();
  }

  /** Zamknięcie karty: ramka zamknięcia 1000, serwer kończy proces od razu. */
  zamknij(): void {
    this.zamkniete = true;
    this.zatrzymajZegary();
    const gniazdo = this.gniazdo;
    this.gniazdo = null;
    if (gniazdo && gniazdo.readyState <= OTWARTE) {
      try {
        gniazdo.close(1000);
      } catch {
        /* gniazdo już zamknięte */
      }
    }
  }

  private otworz(): void {
    this.dolaczam = Boolean(this.sesja);
    this.zdarzenia.naStan(this.proba > 0 ? "ponawianie" : "laczenie", { proba: this.proba });
    const adres = adresTerminala(this.opcje.projekt, this.sesja, this.opcje.lokalizacja);
    const gniazdo = this.opcje.fabryka ? this.opcje.fabryka(adres) : new WebSocket(adres);
    gniazdo.binaryType = "arraybuffer";
    this.gniazdo = gniazdo;
    gniazdo.onopen = () => {
      if (this.gniazdo !== gniazdo) return;
      this.ostatniaRamka = Date.now();
      this.wyslijRozmiar();
      this.uruchomPing();
    };
    gniazdo.onmessage = (zdarzenie) => {
      if (this.gniazdo === gniazdo) this.naRamke(zdarzenie.data);
    };
    gniazdo.onclose = (zdarzenie) => {
      if (this.gniazdo !== gniazdo) return;
      this.gniazdo = null;
      this.naZamkniecie(zdarzenie.code);
    };
    gniazdo.onerror = () => {
      /* szczegóły dochodzą w onclose */
    };
  }

  private wyslijRozmiar(): void {
    if (this.rozmiar && this.gniazdo?.readyState === OTWARTE) {
      this.gniazdo.send(JSON.stringify({ typ: "rozmiar", kolumny: this.rozmiar.kolumny, wiersze: this.rozmiar.wiersze }));
    }
  }

  private uruchomPing(): void {
    this.zatrzymajPing();
    this.zegarPing = setInterval(() => {
      const gniazdo = this.gniazdo;
      if (!gniazdo || gniazdo.readyState !== OTWARTE) return;
      if (Date.now() - this.ostatniaRamka > LIMIT_CISZY_MS) {
        gniazdo.close(KOD_MARTWE_POLACZENIE);
        return;
      }
      gniazdo.send(JSON.stringify({ typ: "ping" }));
    }, INTERWAL_PING_MS);
  }

  private zatrzymajPing(): void {
    if (this.zegarPing) clearInterval(this.zegarPing);
    this.zegarPing = null;
  }

  private zatrzymajZegary(): void {
    this.zatrzymajPing();
    if (this.zegarPonowienia) clearTimeout(this.zegarPonowienia);
    this.zegarPonowienia = null;
  }

  private naRamke(dane: unknown): void {
    this.ostatniaRamka = Date.now();
    if (typeof dane === "string") {
      const ramka = odczytajRamke(dane);
      if (!ramka) return;
      if (ramka.typ === "gotowe") {
        this.sesja = ramka.sesja;
        this.limity = ramka.limity;
        this.proba = 0;
        this.zdarzenia.naStan("polaczono");
        this.zdarzenia.naGotowe(ramka.sesja, ramka.limity, this.dolaczam);
      } else if (ramka.typ === "koniec") {
        this.koniecOtrzymany = ramka;
      } else if (ramka.typ === "blad") {
        this.ostatniBlad = ramka.komunikat;
      }
      return;
    }
    if (dane instanceof ArrayBuffer) this.zdarzenia.naDane(new Uint8Array(dane));
  }

  private naZamkniecie(kod: number): void {
    this.zatrzymajPing();
    if (this.zamkniete) return;
    if (this.koniecOtrzymany) {
      const { powod, kod: kodProcesu } = this.koniecOtrzymany;
      this.zakoncz(KOMUNIKATY_KONCA[powod] ?? KOMUNIKATY_KONCA.zamkniete, kodProcesu ?? kod);
      return;
    }
    if ((KODY_OSTATECZNE as readonly number[]).includes(kod)) {
      this.zakoncz(this.komunikatKodu(kod), kod);
      return;
    }
    this.zaplanujPonowienie();
  }

  private komunikatKodu(kod: number): string {
    if (kod === 4404 && this.dolaczam) return KOMUNIKAT_SESJA_WYGASLA;
    if (this.ostatniBlad && KODY_Z_KOMUNIKATEM_SERWERA.includes(kod)) return this.ostatniBlad;
    return KOMUNIKATY_KODOW[kod] ?? (this.ostatniBlad || KOMUNIKATY_KONCA.zamkniete);
  }

  private zaplanujPonowienie(): void {
    this.proba += 1;
    if (this.proba > MAKS_PROB) {
      this.zakoncz("Nie udało się przywrócić połączenia. Otwórz nową kartę.", 1006);
      return;
    }
    const opoznienie = opoznieniePonowienia(this.proba);
    this.zdarzenia.naStan("ponawianie", { proba: this.proba, za_ms: opoznienie });
    this.zegarPonowienia = setTimeout(() => {
      this.zegarPonowienia = null;
      if (!this.zamkniete) this.otworz();
    }, opoznienie);
  }

  private zakoncz(komunikat: string, kod: number): void {
    this.zatrzymajZegary();
    this.zdarzenia.naStan("zakonczono");
    this.zdarzenia.naKoniec(komunikat, kod);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
