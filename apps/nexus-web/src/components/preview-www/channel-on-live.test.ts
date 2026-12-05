// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/channel-on-live.test.ts
// Responsibility:   Implements channel-on-live.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KOD, KanalNaZywo, type GniazdoSieciowe, PomiarOpoznien, adresKanalu, mapujWspolrzedne } from "./channel-on-live";

class AtrapaGniazda implements GniazdoSieciowe {
  static wszystkie: AtrapaGniazda[] = [];
  readyState = 0;
  onopen: GniazdoSieciowe["onopen"] = null;
  onmessage: GniazdoSieciowe["onmessage"] = null;
  onclose: GniazdoSieciowe["onclose"] = null;
  onerror: GniazdoSieciowe["onerror"] = null;
  wyslane: Record<string, unknown>[] = [];
  constructor(readonly adres: string) {
    AtrapaGniazda.wszystkie.push(this);
  }
  send(dane: string) {
    this.wyslane.push(JSON.parse(dane));
  }
  close() {
    this.readyState = 3;
  }
  otworz() {
    this.readyState = 1;
    this.onopen?.({});
  }
  odbierz(wiadomosc: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(wiadomosc) });
  }
  zamknij(kod: number) {
    this.readyState = 3;
    this.onclose?.({ code: kod });
  }
}

const ostatnie = () => AtrapaGniazda.wszystkie[AtrapaGniazda.wszystkie.length - 1];

function nowyKanal(zegar = () => 1_000_000) {
  return new KanalNaZywo({ adres: "ws://test/api/przegladarka-na-zywo/ws", fabryka: (a) => new AtrapaGniazda(a), zegar, opoznieniaPonowien: [100, 200], odstepPingu: 5000 });
}

beforeEach(() => {
  AtrapaGniazda.wszystkie = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("adres i współrzędne", () => {
  it("wybiera ws:// dla http i wss:// dla https", () => {
    expect(adresKanalu({ protocol: "http:", host: "localhost:8930" })).toBe("ws://localhost:8930/api/przegladarka-na-zywo/ws");
    expect(adresKanalu({ protocol: "https:", host: "danaco-nexus.pl" })).toBe("wss://danaco-nexus.pl/api/przegladarka-na-zywo/ws");
  });

  it("mapuje współrzędne canvasu na piksele strony i przycina do jej granic", () => {
    const prostokat = { left: 100, top: 50, width: 720, height: 450 };
    expect(mapujWspolrzedne({ clientX: 460, clientY: 275 }, prostokat, 1440, 900)).toEqual({ x: 720, y: 450 });
    expect(mapujWspolrzedne({ clientX: 100, clientY: 50 }, prostokat, 1440, 900)).toEqual({ x: 0, y: 0 });
    expect(mapujWspolrzedne({ clientX: 5000, clientY: -20 }, prostokat, 1440, 900)).toEqual({ x: 1440, y: 0 });
    expect(mapujWspolrzedne({ clientX: 1, clientY: 1 }, { ...prostokat, width: 0 }, 1440, 900)).toBeNull();
    expect(mapujWspolrzedne({ clientX: 1, clientY: 1 }, prostokat, 0, 0)).toBeNull();
  });
});

describe("pomiar opóźnień", () => {
  it("liczy medianę i 95. percentyl", () => {
    const pomiar = new PomiarOpoznien();
    expect(pomiar.mediana).toBeNull();
    for (let i = 1; i <= 100; i++) pomiar.dodaj(i);
    expect(pomiar.mediana).toBe(50);
    expect(pomiar.p95).toBe(95);
    expect(pomiar.ostatni).toBe(100);
    pomiar.dodaj(Number.NaN);
    expect(pomiar.liczba).toBe(100);
  });

  it("opóźnienie klatki uwzględnia przesunięcie zegara serwera z pingu", () => {
    let teraz = 1_000_000;
    const kanal = nowyKanal(() => teraz);
    kanal.polacz();
    ostatnie().otworz();
    const ping = ostatnie().wyslane[0] as { t: number };
    teraz += 40; // obieg 40 ms; zegar serwera 5000 ms do przodu
    ostatnie().odbierz({ typ: "pong", t: ping.t, s: ping.t + 20 + 5000 });
    expect(kanal.rtt).toBe(40);
    // klatka przechwycona na serwerze 30 ms temu (zegar serwera)
    const opoznienie = kanal.zapiszWyswietlenie({ w: 1, h: 1, s: 0, dane: "", t: teraz + 5000 - 30 });
    expect(opoznienie).toBeCloseTo(30, 5);
    expect(kanal.opoznienia.mediana).toBeCloseTo(30, 5);
  });
});

describe("połączenie", () => {
  it("łączy się, wysyła ping i zapisuje stan z serwera", () => {
    const kanal = nowyKanal();
    const stany: string[] = [];
    kanal.naStan((s) => stany.push(s.polaczenie));
    kanal.polacz();
    expect(kanal.pobierzStan().polaczenie).toBe("laczenie");
    ostatnie().otworz();
    expect(kanal.pobierzStan().polaczenie).toBe("polaczono");
    expect(ostatnie().wyslane[0]).toMatchObject({ typ: "ping" });
    ostatnie().odbierz({ typ: "stan", seq: 1, aktywna: true, sterowanie: "uzytkownik", adres: "https://a.pl/", tytul: "A", wskazywanie: false });
    expect(kanal.pobierzStan()).toMatchObject({ aktywna: true, sterowanie: "uzytkownik", adres: "https://a.pl/", tytul: "A" });
    vi.advanceTimersByTime(5000);
    expect(ostatnie().wyslane.filter((w) => w.typ === "ping")).toHaveLength(2);
  });

  it("po zerwaniu łączy się ponownie z rosnącym opóźnieniem", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    ostatnie().zamknij(1006);
    expect(kanal.pobierzStan().polaczenie).toBe("rozlaczono");
    expect(AtrapaGniazda.wszystkie).toHaveLength(1);
    vi.advanceTimersByTime(100);
    expect(AtrapaGniazda.wszystkie).toHaveLength(2);
    ostatnie().zamknij(1006); // bez otwarcia: kolejna próba po 200 ms
    vi.advanceTimersByTime(199);
    expect(AtrapaGniazda.wszystkie).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(AtrapaGniazda.wszystkie).toHaveLength(3);
    ostatnie().otworz();
    expect(kanal.pobierzStan().polaczenie).toBe("polaczono");
  });

  it.each([
    [KOD.BEZCZYNNOSC, "bezczynnosc", "10 minutach"],
    [KOD.BRAK_SESJI, "brak-sesji", "zaloguj"],
    [KOD.OBCY_ORIGIN, "obcy-origin", "pochodzenie"],
    [KOD.LIMIT, "limit", "zbyt wiele"],
  ])("kod %i kończy połączenie bez ponawiania i podaje powód", (kod, powod, fragment) => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    ostatnie().zamknij(kod);
    vi.advanceTimersByTime(60_000);
    expect(AtrapaGniazda.wszystkie).toHaveLength(1);
    expect(kanal.pobierzStan()).toMatchObject({ polaczenie: "zamkniete", powodZamkniecia: powod });
    expect(kanal.pobierzStan().komunikat.toLowerCase()).toContain(fragment.toLowerCase());
  });

  it("gdy konto ma już otwarty podgląd, ponawia kilka razy, a potem się poddaje", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    for (let i = 0; i < 5; i++) {
      ostatnie().zamknij(KOD.ZAJETE);
      expect(kanal.pobierzStan().polaczenie).toBe("rozlaczono");
      vi.advanceTimersByTime(2000);
    }
    ostatnie().zamknij(KOD.ZAJETE);
    expect(kanal.pobierzStan()).toMatchObject({ polaczenie: "zamkniete", powodZamkniecia: "zajete" });
    kanal.polaczPonownie();
    expect(kanal.pobierzStan().polaczenie).toBe("laczenie");
  });

  it("rozłączenie na życzenie nie uruchamia ponawiania", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    kanal.rozlacz();
    vi.advanceTimersByTime(60_000);
    expect(AtrapaGniazda.wszystkie).toHaveLength(1);
    expect(kanal.pobierzStan().polaczenie).toBe("zamkniete");
  });

  it("nie wysyła niczego przed otwarciem gniazda", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    expect(kanal.wyslij({ typ: "przejmij" })).toBe(false);
  });
});

describe("wiadomości", () => {
  it("wysyła polecenia sterowania w ustalonym kształcie", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    kanal.przejmij();
    kanal.mysz("wcisnieto", 10, 20, { przycisk: "lewy", liczbaKlikniec: 1 });
    kanal.klawisz("wcisnieto", "a", "KeyA", 0);
    kanal.nawiguj("https://a.pl");
    kanal.historia("wstecz");
    kanal.rozmiar(640, 400, 60);
    kanal.wlaczWskazywanie();
    kanal.oddaj();
    expect(ostatnie().wyslane.slice(1)).toEqual([
      { typ: "przejmij" },
      { typ: "mysz", zdarzenie: "wcisnieto", x: 10, y: 20, przycisk: "lewy", liczbaKlikniec: 1 },
      { typ: "klawisz", zdarzenie: "wcisnieto", klawisz: "a", kod: "KeyA", modyfikatory: 0 },
      { typ: "nawiguj", adres: "https://a.pl" },
      { typ: "historia", akcja: "wstecz" },
      { typ: "rozmiar", szerokosc: 640, wysokosc: 400, jakosc: 60 },
      { typ: "wskazywanie", wlacz: true },
      { typ: "oddaj" },
    ]);
  });

  it("przekazuje klatki i pamięta ostatnią dla nowych odbiorców", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    const klatki: number[] = [];
    kanal.naKlatke((k) => klatki.push(k.w));
    ostatnie().odbierz({ typ: "klatka", seq: 2, w: 1440, h: 900, t: 1, s: 2, dane: "AAAA" });
    const pozniej: number[] = [];
    kanal.naKlatke((k) => pozniej.push(k.h));
    expect(klatki).toEqual([1440]);
    expect(pozniej).toEqual([900]);
  });

  it("konsola i sieć trafiają do subskrybentów, także do tych, którzy dołączyli później", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    ostatnie().odbierz({ typ: "konsola", seq: 1, poziom: "error", tekst: "boom", zrodlo: "app.js", wiersz: 12, kolumna: 3, czas: 5 });
    ostatnie().odbierz({ typ: "siec", seq: 2, metoda: "GET", adres: "https://a.pl/x", status: 404, czasMs: 12, rodzaj: "fetch" });
    ostatnie().odbierz({ typ: "konsola", seq: 3, poziom: "dziwny", tekst: "x" });
    const zdarzenia: unknown[] = [];
    const koniec = kanal.subskrybuj((z) => zdarzenia.push(z));
    expect(zdarzenia).toEqual([
      { rodzaj: "konsola", wpis: { poziom: "error", tekst: "boom", zrodlo: "app.js", wiersz: 12, kolumna: 3, czas: 5 } },
      { rodzaj: "siec", wpis: { metoda: "GET", adres: "https://a.pl/x", status: 404, czasMs: 12, rodzaj: "fetch" } },
      { rodzaj: "konsola", wpis: expect.objectContaining({ poziom: "log", tekst: "x" }) },
      { rodzaj: "gotowe" },
    ]);
    ostatnie().odbierz({ typ: "nawigacja", seq: 4, adres: "https://b.pl/" });
    expect(zdarzenia.at(-1)).toEqual({ rodzaj: "nawigacja", adres: "https://b.pl/" });
    koniec();
    ostatnie().odbierz({ typ: "nawigacja", seq: 5, adres: "https://c.pl/" });
    expect(zdarzenia.at(-1)).toEqual({ rodzaj: "nawigacja", adres: "https://b.pl/" });
  });

  it("bufor zdarzeń jest ograniczony do 500 wpisów", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    for (let i = 0; i < 650; i++) ostatnie().odbierz({ typ: "konsola", poziom: "log", tekst: String(i) });
    const teksty: string[] = [];
    kanal.subskrybuj((z) => z.rodzaj === "konsola" && teksty.push(z.wpis.tekst));
    expect(teksty).toHaveLength(500);
    expect(teksty[0]).toBe("150");
  });

  it("wskazany element dociera do panelu i wyłącza tryb wskazywania", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    ostatnie().odbierz({ typ: "stan", aktywna: true, sterowanie: "uzytkownik", wskazywanie: true });
    const wskazania: unknown[] = [];
    kanal.naWskazanie((w) => wskazania.push(w));
    const zdarzenia: unknown[] = [];
    kanal.subskrybuj((z) => zdarzenia.push(z));
    const wezel = { selektor: "button#kup", znacznik: "button", atrybuty: { id: "kup" } };
    ostatnie().odbierz({ typ: "wskazano", wezel, obrys: { x: 1, y: 2, w: 3, h: 4 } });
    expect(kanal.pobierzStan().wskazywanie).toBe(false);
    expect(wskazania).toEqual([{ wezel, obrys: { x: 1, y: 2, w: 3, h: 4 } }]);
    expect(zdarzenia).toContainEqual({ rodzaj: "wskazano", wezel });
  });

  it("pobierzWezel i zrzut czekają na odpowiedź o tym samym numerze", async () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    const obietnica = kanal.pobierzWezel("#a");
    const zadanie = ostatnie().wyslane.at(-1) as { id: number; typ: string; selektor: string };
    expect(zadanie).toMatchObject({ typ: "wezel", selektor: "#a" });
    ostatnie().odbierz({ typ: "wezel", id: zadanie.id + 100, wezel: null });
    ostatnie().odbierz({ typ: "wezel", id: zadanie.id, wezel: { selektor: "#a", znacznik: "div", atrybuty: {} } });
    expect(await obietnica).toMatchObject({ znacznik: "div" });

    const zrzut = kanal.zrzut();
    const id = (ostatnie().wyslane.at(-1) as { id: number }).id;
    ostatnie().odbierz({ typ: "zrzut", id, dane: btoa("PNG!") });
    const blob = await zrzut;
    expect(blob.type).toBe("image/png");
    expect(blob.size).toBe(4);
  });

  it("zrzut bez odpowiedzi serwera kończy się błędem, a zerwanie odrzuca oczekujące żądania", async () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    const obietnica = kanal.pobierzWezel("#a");
    ostatnie().zamknij(1006);
    expect(await obietnica).toBeNull();
    const zrzut = kanal.zrzut(); // bez gniazda
    await expect(zrzut).rejects.toThrow("zrzutu");
  });

  it("stan i błędy serwera ustawiają komunikat, a zamknięcie sesji wyłącza sterowanie", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    ostatnie().odbierz({ typ: "stan", aktywna: true, sterowanie: "uzytkownik", adres: "", tytul: "" });
    ostatnie().odbierz({ typ: "blad", kod: "adres", komunikat: "Nie można otworzyć tego adresu: zablokowany" });
    expect(kanal.pobierzStan().komunikat).toContain("zablokowany");
    ostatnie().odbierz({ typ: "zamkniete", powod: "bezczynnosc" });
    expect(kanal.pobierzStan()).toMatchObject({ aktywna: false, sterowanie: "agent" });
    ostatnie().odbierz({ typ: "nieznany" });
    ostatnie().onmessage?.({ data: "{nie json" });
    expect(kanal.pobierzStan().aktywna).toBe(false);
  });
});

describe("najazd we wskazywaniu", () => {
  it("przekazuje obrys elementu pod wskaźnikiem i jego brak", () => {
    const kanal = nowyKanal();
    kanal.polacz();
    ostatnie().otworz();
    const obrysy: unknown[] = [];
    const koniec = kanal.naNajazd((o) => obrysy.push(o));
    ostatnie().odbierz({ typ: "najazd", obrys: { x: 1, y: 2, w: 3, h: 4 } });
    ostatnie().odbierz({ typ: "najazd", obrys: null });
    koniec();
    ostatnie().odbierz({ typ: "najazd", obrys: { x: 9, y: 9, w: 9, h: 9 } });
    expect(obrysy).toEqual([{ x: 1, y: 2, w: 3, h: 4 }, null]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
