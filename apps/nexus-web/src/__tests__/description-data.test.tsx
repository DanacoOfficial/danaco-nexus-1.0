// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/description-data.test.tsx
// Responsibility:   Implements description-data.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Jeden opis tego, co wychodzi poza serwer: ta sama treść na stronie produktu, w portalu,
// w katalogu narzędzi i w poradniku, zgodna z polityką prywatności platformy w Nexus Home.

import { describe, expect, it } from "vitest";

import { DZIEDZINY, LICZBA_PROGRAMOW } from "../data/tools";
import { OPIS_DANYCH_POZA_SERWEREM } from "../data/description-data";
import { GWARANCJE, PYTANIA as PYTANIA_PRODUKTU } from "../landing/content";
import { PYTANIA as PYTANIA_PORTALU } from "../portal/content";
import zrodloGlowna from "../portal/pages/home.tsx?raw";
import zrodloOferta from "../portal/pages/offer.tsx?raw";

const spokojnie = (tekst: string) => tekst.replace(/ /g, " ");
const PORADNIK = "../../docs/architecture/nexus/portal/content-blog/02-prywatnosc-i-dane.md";

/** Poradnik czytany z dysku: vite nie podaje plików spoza katalogu aplikacji, a tsconfig nie ma typów Node. */
async function wczytajPoradnik(): Promise<string> {
  const modul = "node:fs";
  const fs = (await import(/* @vite-ignore */ modul)) as { readFileSync: (sciezka: string, kodowanie: "utf-8") => string };
  return spokojnie(fs.readFileSync(PORADNIK, "utf-8"));
}

describe("opis danych poza serwerem", () => {
  it("nie wspomina dostawców ani obszaru przetwarzania", () => {
    expect(OPIS_DANYCH_POZA_SERWEREM).not.toMatch(/EOG|Europejski|Anthropic|Google|Stripe|OpenAI/i);
  });

  it("mówi „silnik”, a nie „model”", () => {
    expect(OPIS_DANYCH_POZA_SERWEREM).toContain("silnik");
    expect(OPIS_DANYCH_POZA_SERWEREM).not.toMatch(/\bmodel/i);
  });

  it("odsyła do polityki prywatności po pełny wykaz odbiorców", () => {
    expect(OPIS_DANYCH_POZA_SERWEREM).toContain("polityka prywatności");
  });

  it("mówi, co zostaje na koncie", () => {
    for (const zostaje of ["baza wiedzy", "hasła", "dane rozliczeniowe"]) {
      expect(OPIS_DANYCH_POZA_SERWEREM, zostaje).toContain(zostaje);
    }
  });
});

describe("ten sam opis w każdym miejscu witryny", () => {
  it("stoi w gwarancji o serwerze, w pytaniach strony produktu i w pytaniach portalu", () => {
    const gwarancja = GWARANCJE.find((pozycja) => pozycja.tytul.startsWith("Serwer"));
    expect(gwarancja?.opis).toContain(OPIS_DANYCH_POZA_SERWEREM);
    const wStronieProduktu = PYTANIA_PRODUKTU.filter((pozycja) => pozycja.odpowiedz.includes(OPIS_DANYCH_POZA_SERWEREM));
    expect(wStronieProduktu.map((pozycja) => pozycja.pytanie)).toEqual([
      "Czy moje dane wychodzą poza Nexusa?",
      "Co Nexus wykonuje na własnym serwerze?",
    ]);
    expect(PYTANIA_PORTALU.filter((pozycja) => pozycja.odpowiedz.includes(OPIS_DANYCH_POZA_SERWEREM))).toHaveLength(1);
  });

  it("stoi na stronie głównej portalu i w ograniczeniach oferty", () => {
    expect(zrodloGlowna).toContain("OPIS_DANYCH_POZA_SERWEREM");
    expect(zrodloOferta).toContain("OPIS_DANYCH_POZA_SERWEREM");
  });

  it("stoi w poradniku o prywatności słowo w słowo", async () => {
    expect(await wczytajPoradnik()).toContain(OPIS_DANYCH_POZA_SERWEREM);
  });

  it("żaden tekst nie opisuje tego samego innymi słowami", async () => {
    const teksty = [
      ...GWARANCJE.map((pozycja) => pozycja.opis),
      ...PYTANIA_PRODUKTU.map((pozycja) => pozycja.odpowiedz),
      ...PYTANIA_PORTALU.map((pozycja) => pozycja.odpowiedz),
      zrodloGlowna,
      zrodloOferta,
      await wczytajPoradnik(),
    ];
    for (const tekst of teksty) {
      expect(tekst).not.toMatch(/trafiają do modelu|do modelu, który prowadzi|Poza tym nic nie opuszcza/);
    }
  });
});

describe("liczba programów w katalogu narzędzi", () => {
  const opisy = DZIEDZINY.flatMap((dziedzina) => [dziedzina.opis, ...dziedzina.narzedzia.map((n) => n.opis)]);

  it("nie zawiera przybliżenia „ponad 500”", () => {
    for (const opis of opisy) expect(opis).not.toContain("ponad 500");
  });

  it("każda liczba programów w opisie to LICZBA_PROGRAMOW", () => {
    const liczby = opisy.flatMap((opis) => [...opis.matchAll(/(\d[\d ]*)\s+(?:programów|pozycji)/g)].map((m) => m[1].trim()));
    expect(liczby.length).toBeGreaterThanOrEqual(3);
    for (const liczba of liczby) expect(liczba).toBe(String(LICZBA_PROGRAMOW));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
