// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/__tests__/connection.test.ts
// Responsibility:   Implements connection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INTERWAL_PING_MS,
  MAKS_PROB,
  opoznieniePonowienia,
  PolaczenieTerminala,
  type StanPolaczenia,
  type ZdarzeniaPolaczenia,
} from "../connection";
import { adresTerminala, KOMUNIKATY_KODOW } from "../protocol";
import { FalszywyWebSocket, GOTOWE } from "./falszywy-web-socket";

const HTTPS = { protocol: "https:", host: "danaco-nexus.pl" };

function zestaw() {
  const stany: StanPolaczenia[] = [];
  const dane: Uint8Array[] = [];
  const gotowe: Array<{ sesja: string; ponownie: boolean }> = [];
  const konce: Array<{ komunikat: string; kod: number }> = [];
  const zdarzenia: ZdarzeniaPolaczenia = {
    naDane: (bajty) => dane.push(bajty),
    naStan: (stan) => stany.push(stan),
    naGotowe: (sesja, _limity, ponownie) => gotowe.push({ sesja, ponownie }),
    naKoniec: (komunikat, kod) => konce.push({ komunikat, kod }),
  };
  const polaczenie = new PolaczenieTerminala(
    { projekt: "moj projekt", lokalizacja: HTTPS, fabryka: (adres) => new FalszywyWebSocket(adres) as unknown as WebSocket },
    zdarzenia,
  );
  return { polaczenie, stany, dane, gotowe, konce };
}

const ostatnie = () => FalszywyWebSocket.instancje[FalszywyWebSocket.instancje.length - 1]!;

beforeEach(() => {
  vi.useFakeTimers();
  FalszywyWebSocket.wyczysc();
});
afterEach(() => vi.useRealTimers());

describe("adres", () => {
  it("wss przy https, ws przy http, nazwa zakodowana, sesja w zapytaniu", () => {
    expect(adresTerminala("a b", undefined, HTTPS)).toBe("wss://danaco-nexus.pl/api/terminal/projekty/a%20b");
    expect(adresTerminala("x", "abc", { protocol: "http:", host: "127.0.0.1:18946" })).toBe(
      "ws://127.0.0.1:18946/api/terminal/projekty/x?sesja=abc",
    );
  });
});

describe("protokół", () => {
  it("wysyła wejście jako ramkę binarną UTF-8", () => {
    const { polaczenie } = zestaw();
    polaczenie.start();
    const gniazdo = ostatnie();
    expect(gniazdo.binaryType).toBe("arraybuffer");
    gniazdo.otworz();
    polaczenie.wyslij("ls żółć\r");
    expect(gniazdo.binarne).toHaveLength(1);
    expect(new TextDecoder().decode(gniazdo.binarne[0])).toBe("ls żółć\r");
  });

  it("nie wysyła wejścia, gdy połączenie nie jest otwarte", () => {
    const { polaczenie } = zestaw();
    polaczenie.start();
    polaczenie.wyslij("x");
    expect(ostatnie().wyslane).toHaveLength(0);
  });

  it("wysyła rozmiar po otwarciu i po każdej zmianie, a bajty wyjścia trafiają do odbiorcy", () => {
    const { polaczenie, dane } = zestaw();
    polaczenie.start();
    polaczenie.zmienRozmiar(80, 24);
    const gniazdo = ostatnie();
    gniazdo.otworz();
    expect(gniazdo.tekstowe).toContainEqual({ typ: "rozmiar", kolumny: 80, wiersze: 24 });
    polaczenie.zmienRozmiar(120, 30);
    expect(gniazdo.tekstowe).toContainEqual({ typ: "rozmiar", kolumny: 120, wiersze: 30 });
    gniazdo.bajty([104, 105]);
    expect(Array.from(dane[0]!)).toEqual([104, 105]);
  });

  it("ramka gotowe podaje sesję i limity", () => {
    const { polaczenie, gotowe, stany } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka(GOTOWE);
    expect(gotowe).toEqual([{ sesja: GOTOWE.sesja, ponownie: false }]);
    expect(polaczenie.limityTerminali?.terminale).toBe(2);
    expect(stany).toContain("polaczono");
  });

  it("ping co 25 s", () => {
    const { polaczenie } = zestaw();
    polaczenie.start();
    const gniazdo = ostatnie();
    gniazdo.otworz();
    vi.advanceTimersByTime(INTERWAL_PING_MS);
    expect(gniazdo.tekstowe.filter((ramka) => ramka.typ === "ping")).toHaveLength(1);
    gniazdo.ramka({ typ: "pong" });
    vi.advanceTimersByTime(INTERWAL_PING_MS);
    expect(gniazdo.tekstowe.filter((ramka) => ramka.typ === "ping")).toHaveLength(2);
  });

  it("zamknięcie karty wysyła zamknięcie 1000 i nie łączy ponownie", () => {
    const { polaczenie } = zestaw();
    polaczenie.start();
    const gniazdo = ostatnie();
    gniazdo.otworz();
    polaczenie.zamknij();
    expect(gniazdo.zamkniecie).toEqual({ kod: 1000 });
    vi.advanceTimersByTime(120_000);
    expect(FalszywyWebSocket.instancje).toHaveLength(1);
  });
});

describe("kody zamknięcia", () => {
  for (const kod of [4401, 4403, 4404, 4408, 4409, 1011, 4429]) {
    it(`kod ${kod} kończy sesję polskim komunikatem i nie łączy ponownie`, () => {
      const { polaczenie, konce } = zestaw();
      polaczenie.start();
      ostatnie().otworz();
      ostatnie().zerwij(kod);
      expect(konce).toEqual([{ komunikat: KOMUNIKATY_KODOW[kod], kod }]);
      vi.advanceTimersByTime(120_000);
      expect(FalszywyWebSocket.instancje).toHaveLength(1);
    });
  }

  it("4429 i 1011 pokazują dokładniejszy komunikat z ramki blad serwera, jeśli przyszedł", () => {
    for (const kod of [4429, 1011]) {
      const { polaczenie, konce } = zestaw();
      polaczenie.start();
      ostatnie().otworz();
      ostatnie().ramka({ typ: "blad", kod: "X", komunikat: "Komunikat serwera po polsku." });
      ostatnie().zerwij(kod);
      expect(konce[0]?.komunikat).toBe("Komunikat serwera po polsku.");
    }
  });

  it("4404 przy ponownym dołączeniu oznacza wygasłą sesję, nie brak projektu", () => {
    const { polaczenie, konce } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka(GOTOWE);
    ostatnie().zerwij(1006);
    vi.advanceTimersByTime(1000);
    ostatnie().zerwij(4404);
    expect(konce[0]?.komunikat).toBe("Sesja terminala wygasła po zerwaniu połączenia. Otwórz nową kartę.");
  });

  it("bezczynność mówi o 15 minutach i o nowej karcie", () => {
    expect(KOMUNIKATY_KODOW[4408]).toBe("Sesja zakończona po 15 minutach bezczynności. Otwórz nową kartę.");
  });

  it("ramka koniec z powodem wyjście daje komunikat o zakończonej powłoce", () => {
    const { polaczenie, konce } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka({ typ: "koniec", kod: 0, powod: "wyjscie" });
    ostatnie().zerwij(1000);
    expect(konce[0]?.komunikat).toBe("Powłoka zakończyła działanie. Otwórz nową kartę.");
  });

  it("ramka koniec z powodem bezczynność daje komunikat o 15 minutach", () => {
    const { polaczenie, konce } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka({ typ: "koniec", kod: null, powod: "bezczynnosc" });
    ostatnie().zerwij(1000);
    expect(konce[0]?.komunikat).toContain("15 minutach bezczynności");
  });

  it("nieznany kod ostateczny pokazuje komunikat z ramki blad", () => {
    const { polaczenie, konce } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka({ typ: "blad", kod: "X", komunikat: "Powłoka jest niedostępna." });
    ostatnie().zerwij(1000);
    expect(konce[0]?.komunikat).toBe("Powłoka jest niedostępna.");
  });
});

describe("ponowne łączenie", () => {
  it("po zerwaniu łączy ponownie z ?sesja=, wykładniczo do 60 s", () => {
    const { polaczenie, gotowe, stany } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka(GOTOWE);
    ostatnie().zerwij(1006);
    expect(stany.at(-1)).toBe("ponawianie");
    vi.advanceTimersByTime(999);
    expect(FalszywyWebSocket.instancje).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FalszywyWebSocket.instancje).toHaveLength(2);
    expect(ostatnie().url).toContain(`?sesja=${GOTOWE.sesja}`);
    ostatnie().otworz();
    ostatnie().ramka(GOTOWE);
    expect(gotowe.at(-1)).toEqual({ sesja: GOTOWE.sesja, ponownie: true });
  });

  it("kolejne opóźnienia rosną 1, 2, 4… s i nie przekraczają 60 s", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(opoznieniePonowienia)).toEqual([1000, 2000, 4000, 8000, 16000, 32000, 60000, 60000]);
  });

  it("ponowne próby zerują się po udanym połączeniu", () => {
    const { polaczenie } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka(GOTOWE);
    ostatnie().zerwij(1006);
    vi.advanceTimersByTime(1000);
    ostatnie().otworz();
    ostatnie().ramka(GOTOWE);
    ostatnie().zerwij(1006);
    vi.advanceTimersByTime(999);
    expect(FalszywyWebSocket.instancje).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FalszywyWebSocket.instancje).toHaveLength(3);
  });

  it("po wyczerpaniu prób kończy z komunikatem", () => {
    const { polaczenie, konce } = zestaw();
    polaczenie.start();
    ostatnie().otworz();
    ostatnie().ramka(GOTOWE);
    for (let i = 0; i < MAKS_PROB + 1; i += 1) {
      ostatnie().zerwij(1006);
      vi.advanceTimersByTime(60_000);
    }
    expect(konce).toHaveLength(1);
    expect(konce[0]!.komunikat).toContain("Nie udało się przywrócić połączenia");
  });

  it("brak jakiejkolwiek ramki przez 70 s uznaje połączenie za martwe", () => {
    const { polaczenie } = zestaw();
    polaczenie.start();
    const gniazdo = ostatnie();
    gniazdo.otworz();
    vi.advanceTimersByTime(100_000);
    expect(gniazdo.zamkniecie?.kod).toBe(4000);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
