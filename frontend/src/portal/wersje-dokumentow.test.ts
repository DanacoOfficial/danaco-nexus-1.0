// Wersje dokumentów prawnych (docs/zgodnosc/TRYB-ZMIAN.md):
// — serwer (poczta, rejestr zgód) zna te same wersje co strona (`dokumenty_prawne.json` z `WERSJE`),
// — treść obowiązującego dokumentu nie zmienia się pod tym samym numerem (skrót w pliku serwera),
// — każda wersja z wykazu archiwum ma plik z ostatnim brzmieniem i jest starsza od obowiązującej.

import { describe, expect, it } from "vitest";
import ARCHIWUM from "./archiwum-prawne.json";
import { COOKIES, POLITYKA_PRYWATNOSCI, REGULAMIN, WERSJE, type DokumentPrawny } from "./tresc-prawna";

const DOKUMENTY: Record<keyof typeof WERSJE, DokumentPrawny> = {
  regulamin: REGULAMIN,
  prywatnosc: POLITYKA_PRYWATNOSCI,
  cookies: COOKIES,
};

async function modulyNode() {
  // Import przez zmienną: tsconfig aplikacji nie ma typów Node, a ten test biegnie wyłącznie w vitest.
  const fs = "node:fs";
  const crypto = "node:crypto";
  return {
    fs: (await import(/* @vite-ignore */ fs)) as {
      existsSync: (sciezka: string) => boolean;
      readFileSync: (sciezka: string, kodowanie: "utf-8") => string;
    },
    crypto: (await import(/* @vite-ignore */ crypto)) as {
      createHash: (algorytm: string) => { update: (dane: string) => { digest: (format: "hex") => string } };
    },
  };
}

function porownaj(a: string, b: string): number {
  const [x, y] = [a.split(".").map(Number), b.split(".").map(Number)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  }
  return 0;
}

describe("wersje dokumentów prawnych", () => {
  it("serwer zna te same wersje i daty co strona", async () => {
    const { fs } = await modulyNode();
    const serwer = JSON.parse(fs.readFileSync("../backend/nexus/portal/dokumenty_prawne.json", "utf-8"));
    for (const [kod, wersja] of Object.entries(WERSJE)) {
      expect(serwer[kod]?.wersja, kod).toBe(wersja.wersja);
      expect(serwer[kod]?.obowiazujeOd, kod).toBe(wersja.obowiazujeOd);
      expect(DOKUMENTY[kod as keyof typeof WERSJE].wersja, kod).toBe(wersja.wersja);
    }
  });

  it("treść obowiązującego dokumentu nie zmienia się bez nowego numeru", async () => {
    const { fs, crypto } = await modulyNode();
    const serwer = JSON.parse(fs.readFileSync("../backend/nexus/portal/dokumenty_prawne.json", "utf-8"));
    for (const [kod, dokument] of Object.entries(DOKUMENTY)) {
      const skrot = `sha256:${crypto.createHash("sha256").update(JSON.stringify(dokument.sekcje)).digest("hex")}`;
      expect(
        skrot,
        `${kod} ${dokument.wersja}: treść zmieniona pod tym samym numerem — nowy numer w WERSJE, ` +
          "archiwum poprzedniej wersji i node tools/dokumenty/wersje.mjs (docs/zgodnosc/TRYB-ZMIAN.md)",
      ).toBe(serwer[kod].skrot);
    }
  });

  it("każda wersja z wykazu archiwum ma plik z ostatnim brzmieniem i jest starsza od obowiązującej", async () => {
    const { fs } = await modulyNode();
    expect(ARCHIWUM.wersje.length).toBeGreaterThan(0);
    for (const pozycja of ARCHIWUM.wersje) {
      for (const kod of pozycja.dokumenty as (keyof typeof WERSJE)[]) {
        const sciezka = `public/prawne/${kod}-${pozycja.wersja}.json`;
        expect(fs.existsSync(sciezka), sciezka).toBe(true);
        const plik = JSON.parse(fs.readFileSync(sciezka, "utf-8"));
        expect([plik.dokument, plik.wersja, plik.od, plik.do], sciezka).toEqual([
          kod,
          pozycja.wersja,
          pozycja.od,
          pozycja.do,
        ]);
        expect(plik.zrodlo.commit, sciezka).toBe(pozycja.commit);
        expect(plik.sekcje.length, sciezka).toBeGreaterThan(0);
        expect(porownaj(pozycja.wersja, WERSJE[kod].wersja), sciezka).toBeLessThan(0);
      }
    }
  });
});
