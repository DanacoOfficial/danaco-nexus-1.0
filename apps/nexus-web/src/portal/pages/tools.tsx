// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/tools.tsx
// Responsibility:   Implements tools.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Narzędzia: publiczny katalog wszystkich narzędzi agenta — po to, żeby przed założeniem konta
// dało się sprawdzić, czy Nexus robi to, czego się od niego oczekuje.
//
// Spis pochodzi z rejestru backend/nexus/tools (generuje go frontend/scripts/tools.py),
// a nagrania z pakietu motion/states (frontend/scripts/assets.py). Nic tu nie jest przepisane
// ręcznie, więc strona nie może obiecać narzędzia, którego agent nie ma.

import { useEffect, useMemo, useRef, useState } from "react";
import { DZIEDZINY, LICZBA_NARZEDZI, LICZBA_PROGRAMOW, type Narzedzie } from "../../data/tools";
import { odtworz } from "../../modules/capabilities/playback";
import { ograniczonyRuch } from "../../preferences";
import { nagranieNarzedzia } from "../../modules/capabilities/motion";
import { okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { sciezka } from "../routes";
import { NaglowekStrony, OdsylaczPrzycisk, Znacznik } from "../ui";
import { Karta, Wezwanie } from "../../website";
import { liczbaNarzedzi, ponadProgramow } from "../../data/inflection";
import { ADRES_ZALOZENIA_KONTA } from "../../account-home";

const OPIS =
  `${liczbaNarzedzi(LICZBA_NARZEDZI)}, po które Nexus sięga w Twoim imieniu – od odczytania skanu po ` +
  `publikację strony, a jedno z nich, „Uruchom program serwera”, uruchamia ${ponadProgramow(LICZBA_PROGRAMOW)}. ` +
  "Nie musisz ich znać ani wybierać: piszesz zdaniem, co ma powstać, a Nexus dobiera, czym to zrobić.";

function Nagranie({ id }: { id: string }) {
  const zrodla = nagranieNarzedzia(id);
  const element = useRef<HTMLVideoElement>(null);
  // Pętla trwa dłużej niż 5 s, więc musi dać się zatrzymać (WCAG 2.2.2).
  const [wstrzymane, setWstrzymane] = useState(false);
  const [bezRuchu, setBezRuchu] = useState(false);
  useEffect(() => setBezRuchu(ograniczonyRuch()), []);

  // Nagranie rusza dopiero, gdy wejdzie w kadr, i staje, gdy z niego wyjdzie.
  // Osiem sekcji odtwarzanych naraz kosztowałoby pasmo i baterię bez żadnego pożytku.
  useEffect(() => {
    const wideo = element.current;
    // Nagranie gra w pętli, więc przy ograniczonym ruchu stoi na pierwszej klatce.
    if (!wideo || ograniczonyRuch()) return;
    if (wstrzymane) {
      wideo.pause();
      return;
    }
    if (typeof IntersectionObserver !== "function") {
      odtworz(wideo);
      return;
    }
    const obserwator = new IntersectionObserver(
      ([wpis]) => {
        if (wpis.isIntersecting) odtworz(wideo);
        else wideo.pause();
      },
      { rootMargin: "100px" },
    );
    obserwator.observe(wideo);
    return () => obserwator.disconnect();
  }, [wstrzymane]);

  if (!zrodla) return null;
  return (
    <div className="relative">
      <video
        ref={element}
        className="aspect-video w-full rounded-2xl border border-line-strong bg-app object-cover shadow-floating"
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
      >
        {zrodla.webm && <source src={zrodla.webm} type="video/webm" />}
        {zrodla.mp4 && <source src={zrodla.mp4} type="video/mp4" />}
      </video>
      {!bezRuchu && (
        <button
          type="button"
          onClick={() => setWstrzymane((stan) => !stan)}
          aria-pressed={wstrzymane}
          className="absolute right-3 bottom-3 rounded-full bg-raised/90 px-3 py-1.5 text-sm text-fg shadow-floating transition-colors hover:bg-hover"
        >
          {wstrzymane ? "Wznów nagranie" : "Wstrzymaj nagranie"}
        </button>
      )}
    </div>
  );
}

function Pozycja({ narzedzie }: { narzedzie: Narzedzie }) {
  return (
    // min-w-0 i break-words: pozycja siatki ma domyślnie „min-width: auto”, więc jeden
    // długi ciąg w opisie rozpychał kartę ponad szerokość telefonu.
    <li className="flex min-w-0 break-words">
      <Karta tytul={narzedzie.nazwa} opis={narzedzie.opis}>
        {narzedzie.przyklad && (
          <p className="mt-2 border-l-2 border-accent/60 pl-3 text-sm text-subtle italic">„{narzedzie.przyklad}”</p>
        )}
      </Karta>
    </li>
  );
}

export function Narzedzia() {
  const [szukane, setSzukane] = useState("");

  usePozycjonowanie({
    ...seoStrony("/portal/narzedzia"),
    sciezka: sciezka("narzedzia"),
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: "Narzędzia Nexusa", sciezka: sciezka("narzedzia") },
    ]),
  });

  const igla = szukane.trim().toLocaleLowerCase("pl");
  const widoczne = useMemo(
    () =>
      DZIEDZINY.map((grupa) => ({
        ...grupa,
        narzedzia: igla
          ? grupa.narzedzia.filter((narzedzie) =>
              [narzedzie.nazwa, narzedzie.opis, narzedzie.przyklad].some((pole) =>
                pole.toLocaleLowerCase("pl").includes(igla),
              ),
            )
          : grupa.narzedzia,
      })).filter((grupa) => grupa.narzedzia.length > 0),
    [igla],
  );
  const znalezione = widoczne.reduce((suma, grupa) => suma + grupa.narzedzia.length, 0);

  return (
    <>
      <NaglowekStrony
        okruszki={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: "Narzędzia Nexusa", sciezka: sciezka("narzedzia") },
        ]}
        nad="Narzędzia"
        tytul="Twój cyfrowy zespół ekspertów"
        opis={OPIS}
      >
        <div className="flex flex-wrap gap-2">
          <Znacznik tekst={liczbaNarzedzi(LICZBA_NARZEDZI)} />
          <Znacznik tekst={`${DZIEDZINY.length} dziedzin`} ton="cichy" />
        </div>
      </NaglowekStrony>

      <label className="mt-8 block">
        <span className="sr-only">Szukaj wśród narzędzi</span>
        <input
          value={szukane}
          onChange={(zdarzenie) => setSzukane(zdarzenie.target.value)}
          placeholder="Wpisz, co masz do zrobienia: faktury, nagranie, tło, logo, strona…"
          className="h-12 w-full rounded-full border border-line-control bg-raised px-5 text-sm outline-none transition-colors focus:border-accent"
        />
      </label>
      <p aria-live="polite" className="mt-2 text-xs text-subtle">
        {igla ? `Pasujących narzędzi: ${znalezione}` : `Wszystkich narzędzi: ${LICZBA_NARZEDZI}`}
      </p>

      {widoczne.length === 0 && (
        <p className="mt-10 text-sm text-muted">
          Nic nie pasuje do „{szukane}”. Katalog przeszukuje nazwy, opisy i przykłady poleceń, więc
          spróbuj nazwać zadanie inaczej. Jeśli takiego narzędzia u nas nie ma, napisz do nas.
        </p>
      )}

      {widoczne.map((grupa, indeks) => (
        <section key={grupa.id} aria-labelledby={`dziedzina-${grupa.id}`} className="py-12 md:py-16">
          {/* Nagranie raz z prawej, raz z lewej – kolumna z nim zawsze ma tę samą szerokość,
              więc zamiana stron nie rozciąga obrazu na pół sekcji. */}
          <div
            className={`grid gap-6 md:items-center ${
              indeks % 2 === 1 ? "md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : "md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
            }`}
          >
            <div className={indeks % 2 === 1 ? "md:order-2" : ""}>
              <p className="inline-flex items-center gap-3 text-xs font-semibold tracking-[0.08em] text-accent uppercase">
                <span aria-hidden="true" className="h-px w-8 bg-current" />
                {String(indeks + 1).padStart(2, "0")} · {liczbaNarzedzi(grupa.narzedzia.length)}
              </p>
              <h2 id={`dziedzina-${grupa.id}`} className="mt-4 font-heading text-3xl leading-tight font-bold tracking-tighter text-balance text-fg md:text-4xl">
                {grupa.tytul}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-muted">{grupa.opis}</p>
            </div>
            <div className={indeks % 2 === 1 ? "md:order-1" : ""}>
              {/* Pierwsze narzędzie dziedziny, dla którego istnieje nagranie –
                  nie każda pozycja ma swoje ujęcie w pakiecie ruchu. */}
              <Nagranie
                id={(grupa.narzedzia.find((n) => nagranieNarzedzia(n.id)) ?? grupa.narzedzia[0]).id}
              />
            </div>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {grupa.narzedzia.map((narzedzie) => (
              <Pozycja key={narzedzie.id} narzedzie={narzedzie} />
            ))}
          </ul>
        </section>
      ))}

      <Wezwanie
        tytul="Cały zespół do Twojej dyspozycji"
        opis="Zleć jedno z tych zadań na własnym pliku – wynik dostaniesz w tej samej rozmowie, bez instalacji. Wystarczy konto Nexus Home i plan z asystentem."
      >
        <OdsylaczPrzycisk adres={ADRES_ZALOZENIA_KONTA}>Załóż konto</OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={sciezka("cennik")} wariant="drugorzedny">
          Zobacz cennik
        </OdsylaczPrzycisk>
      </Wezwanie>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
