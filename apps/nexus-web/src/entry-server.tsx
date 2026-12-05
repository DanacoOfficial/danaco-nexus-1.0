// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/entry-server.tsx
// Responsibility:   Implements entry-server.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wejście serwerowe prerenderu: rysuje stronę produktu (`/`, `/start`) i portal (`/portal/…`)
// tymi samymi komponentami, których używa przeglądarka. Buduje je `vite build --ssr`,
// wywołuje `scripts/prerender.ts`.

import { Suspense } from "react";
import { prerender } from "react-dom/static";
import { Landing } from "./landing/landing";
import { Portal } from "./portal/portal";
import { czyPortal } from "./portal/routes";
import { znacznikiStrony, type ZnacznikiStrony } from "./portal/seo";
import { KLUCZ_CENNIKA } from "./landing/prices";
import { przeniesienieDoHome } from "./account-home";
import { DostawcaDanych, zapiszDanePoczatkowe, type DanePoczatkowe, type Zbieracz } from "./prerender/context";

/** Adresy strony produktu (`/start` pokazuje tę samą treść co `/`). */
const STRONA_PRODUKTU = new Set(["/", "/start"]);
const MAKSIMUM_PRZEBIEGOW = 6;

export interface WynikRenderu {
  /** Zawartość `#root`. */
  html: string;
  /** Znaczniki nagłówka strony portalu; `null` dla strony produktu (jej nagłówek opisuje `index.html`). */
  glowa: ZnacznikiStrony | null;
  /** Dane początkowe jako gotowy znacznik `<script type="application/json" id="dane-poczatkowe">`. */
  daneStart: string;
}

/** Czy adres przeniesiono do Nexus Home — wtedy aplikacja go tylko przekierowuje. */
export function czyPrzeniesiona(sciezka: string): boolean {
  return przeniesienieDoHome(sciezka, "") !== null;
}

/** Czy adres jest stroną, którą umie narysować to wejście. */
export function czyPrerenderowana(sciezka: string): boolean {
  return STRONA_PRODUKTU.has(sciezka) || czyPortal(sciezka);
}

async function wTekst(strumien: ReadableStream<Uint8Array>): Promise<string> {
  const czytnik = strumien.getReader();
  const dekoder = new TextDecoder();
  let tekst = "";
  for (;;) {
    const { done, value } = await czytnik.read();
    if (done) break;
    tekst += dekoder.decode(value, { stream: true });
  }
  return tekst + dekoder.decode();
}

async function jedenPrzebieg(sciezka: string, dane: DanePoczatkowe, zbieracz: Zbieracz): Promise<string> {
  const bledy: unknown[] = [];
  const Strona = STRONA_PRODUKTU.has(sciezka) ? Landing : Portal;
  const { prelude } = await prerender(
    <DostawcaDanych dane={dane} zbieracz={zbieracz}>
      <Suspense fallback={null}>
        <Strona />
      </Suspense>
    </DostawcaDanych>,
    {
      onError: (blad) => void bledy.push(blad),
      // Bez wydzielania dużych fragmentów do osobnych segmentów: te wymagają skryptu, który
      // je wstawia na miejsce, a strona ma być kompletna bez JavaScriptu.
      progressiveChunkSize: Number.POSITIVE_INFINITY,
    },
  );
  const html = await wTekst(prelude);
  if (bledy.length) throw bledy[0] instanceof Error ? bledy[0] : new Error(String(bledy[0]));
  return html;
}

/**
 * Rysuje stronę. Komponenty pobierają dane w hookach (`useZasob`, `useCennikPubliczny`), więc
 * render idzie w kilku przebiegach: każdy zbiera brakujące zasoby, po ich pobraniu następny
 * rysuje stronę z danymi – aż strona niczego więcej nie zażąda.
 */
export async function render(sciezka: string, poczatkowe: Record<string, unknown> = {}): Promise<WynikRenderu> {
  if (!czyPrerenderowana(sciezka)) throw new Error(`Adres ${sciezka} nie jest stroną prerenderowaną`);
  const dane: DanePoczatkowe = { sciezka, zasoby: { ...poczatkowe } };
  for (let przebieg = 0; przebieg < MAKSIMUM_PRZEBIEGOW; przebieg += 1) {
    const zadania = new Map<string, () => Promise<unknown>>();
    let glowa: unknown = null;
    const zbieracz: Zbieracz = {
      zasob: (klucz, pobierz) => {
        if (!zadania.has(klucz)) zadania.set(klucz, pobierz);
      },
      glowa: (dana) => {
        glowa = dana;
      },
    };
    const html = await jedenPrzebieg(sciezka, dane, zbieracz);
    if (zadania.size === 0) {
      return {
        html,
        glowa: glowa ? znacznikiStrony(glowa as Parameters<typeof znacznikiStrony>[0]) : null,
        daneStart: zapiszDanePoczatkowe(dane),
      };
    }
    await Promise.all(
      [...zadania].map(async ([klucz, pobierz]) => {
        // Cennik strony produktu ma treść zapasową (jak w przeglądarce bez odpowiedzi serwera):
        // pusty cennik zapisuje `null` i strona powstaje dalej. Błąd pobrania (strona cennika
        // portalu nie ma treści zapasowej) i brak treści portalu przerywają stronę.
        const zapasowy = klucz === KLUCZ_CENNIKA;
        const wynik = await pobierz().catch((blad: unknown) => {
          throw new Error(`Nie udało się pobrać „${klucz}” dla ${sciezka}: ${String(blad)}`);
        });
        if (wynik === null || wynik === undefined) {
          if (!zapasowy) throw new Error(`Pusta odpowiedź dla „${klucz}” (${sciezka})`);
          console.warn(`prerender: brak cennika dla ${sciezka} – treść zapasowa`);
        }
        dane.zasoby[klucz] = wynik ?? null;
      }),
    );
  }
  throw new Error(`Strona ${sciezka} wciąż prosi o dane po ${MAKSIMUM_PRZEBIEGOW} przebiegach`);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
