// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/section-features.tsx
// Responsibility:   Implements section-features.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Funkcje w grupach tematycznych, w trzech sekcjach strony: „Stworzony do pracy”, „Stworzony
// również do życia” i „Twórczość bez granic” (wstępy z `WSTEPY_SEKCJI`, grupy z `groups-functions.ts`).
//
// Każda grupa ma jeden układ: po lewej nagłówek grupy i pod nim jedna animowana karta pracy
// (polecenie → kroki → wynik), po prawej karty grupy jedna pod drugą; kolumny od góry.
// Kroki i wynik mówią słowami klienta (`GrupaFunkcji.kroki`), bez nazw narzędzi agenta.

import { useEffect, useState, type ReactNode } from "react";
import { CheckIcon, DownloadIcon, FileIcon, Logo, MicIcon, SunIcon } from "../components/icons";
import { DocumentIcon, ImageIcon, LayoutIcon, MailIcon, SearchIcon } from "../shell/icons";
import { kaskada, ograniczonyRuch, useWidocznosc } from "../motion";
import { GRUPY_FUNKCJI, grupySekcji, kartyBezGrupy, kartyGrupy, type GrupaFunkcji, type SekcjaFunkcji } from "./groups-functions";
import { Naglowek, Sekcja, wstep } from "./sections";
import { WSTEPY_SEKCJI, type Karta } from "./content";
import "./action.css";
import { MediumSekcji } from "./animations/media-sections";
import { KARUZELA_TELEFONU } from "./phone-carousel";

/** Barwy legendy kart: Apricot znaczy życie, Sky pracę (tokeny marki, bez wartości własnych). */
const BARWA_ZYCIE = "var(--color-brand-apricot)";
const BARWA_PRACA = "var(--color-brand-sky)";

const barwa = (rodzaj: Karta["rodzaj"]) => (rodzaj === "zycie" ? BARWA_ZYCIE : BARWA_PRACA);

/** Ikona tematu grupy — ta sama na kartach grupy i w panelu obok nich. */
const IKONY_GRUP: Record<string, (rozmiar: number) => ReactNode> = {
  papiery: (r) => <DocumentIcon size={r} />,
  zdjecia: (r) => <ImageIcon size={r} />,
  grafika: (r) => <LayoutIcon size={r} />,
  glos: (r) => <MicIcon size={r} />,
  plany: (r) => <SunIcon size={r} />,
  wiedza: (r) => <SearchIcon size={r} />,
  poczta: (r) => <MailIcon size={r} />,
};
const ikonaGrupy = (id: string, rozmiar: number) => (IKONY_GRUP[id] ?? IKONY_GRUP.papiery)(rozmiar);

/** Najwyżej cztery kroki w karcie pracy — dłuższa lista nie mieści się w jednym spojrzeniu. */
export const NAJWIECEJ_KROKOW = 4;
/** Takt animacji karty pracy. */
const TAKT_MS = 1100;

/** Karta pracy: polecenie, kroki po kolei i wynik. Gra tylko w polu widzenia.
 *
 * Na telefonie jej nie ma: tam grupy stoją jedna pod drugą, a sześć okien animacji
 * wydłużało sekcję o półtora ekranu, nie mówiąc nic ponad nagłówek i karty grupy. */
function KartaPracy({ grupa, kroki, akcent }: { grupa: GrupaFunkcji; kroki: string[]; akcent: string }) {
  const [okno, widocznaSurowo, zmierzone] = useWidocznosc<HTMLDivElement>({ ciagla: true });
  // Pokaz rusza dopiero po pomiarze: strona z prerenderu jest „widoczna” z założenia.
  const widoczne = widocznaSurowo && zmierzone;
  // Faza 0: dymek się pisze; 1..n: trwa krok n; n+1 i dalej: wynik stoi, potem pętla od nowa.
  const koniec = kroki.length + 1;
  // Przebieg to faza 0..koniec+2; licznik taktów prowadzi obie wartości naraz.
  const dlugosc = koniec + 3;
  const [takt, setTakt] = useState<number | null>(null);

  useEffect(() => {
    if (!widoczne || ograniczonyRuch()) {
      setTakt(null);
      return;
    }
    setTakt(0);
    const zegar = window.setInterval(() => setTakt((n) => (n ?? 0) + 1), TAKT_MS);
    return () => window.clearInterval(zegar);
  }, [widoczne]);

  // Poza kadrem i przy ograniczonym ruchu karta stoi w stanie końcowym: wszystko zrobione.
  const faza = takt === null ? koniec : takt % dlugosc;
  const przebieg = takt === null ? -1 : Math.floor(takt / dlugosc);
  const gotowe = faza >= koniec;
  return (
    <div
      ref={okno}
      aria-hidden="true"
      className="funkcje-okno mt-6 hidden p-5 sm:block md:p-6"
      style={{ "--akcent": akcent } as React.CSSProperties}
    >
      <span className="funkcje-kula -top-1/4 -right-1/4" />
      <span className="funkcje-kula -bottom-1/3 -left-1/4" data-druga="" />
      <div className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-line" />
        <span className="size-2.5 rounded-full bg-line" />
        <span className="size-2.5 rounded-full bg-line" />
      </div>
      <p
        key={przebieg}
        className="funkcje-dymek mt-5 ml-auto w-fit max-w-[85%] rounded-lg rounded-br-sm bg-accent-fill px-4 py-2.5 text-sm font-medium text-on-accent"
      >
        {grupa.zlecenie}
      </p>
      <p className="mt-5 flex items-center gap-2.5 text-sm font-semibold">
        <Logo size={22} />
        {gotowe ? "Gotowe." : "Nexus pracuje…"}
      </p>
      <ul className="mt-3 space-y-2.5 pl-8">
        {kroki.map((krok, indeks) => {
          const stan = faza > indeks + 1 ? "gotowy" : faza === indeks + 1 ? "trwa" : "czeka";
          return (
            <li key={krok} className="funkcje-krok flex items-center gap-3 text-sm" data-stan={stan}>
              <span
                className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-app/60"
                style={stan === "gotowy" ? { background: akcent, borderColor: akcent } : undefined}
              >
                {stan === "gotowy" ? (
                  <CheckIcon size={13} className="text-app" />
                ) : stan === "trwa" ? (
                  <span
                    className="funkcje-krecenie size-3.5 rounded-full border-2 border-line"
                    style={{ borderTopColor: akcent }}
                  />
                ) : null}
              </span>
              <span className={stan === "czeka" ? "text-muted" : "text-fg"}>{krok}</span>
            </li>
          );
        })}
      </ul>
      <div
        className="funkcje-wynik mt-4 ml-8 flex items-center gap-3 rounded-xl border px-3.5 py-2.5"
        style={{ borderColor: `color-mix(in srgb, ${akcent} 55%, transparent)`, background: `color-mix(in srgb, ${akcent} 10%, transparent)` }}
        data-gotowe={gotowe ? "true" : "false"}
      >
        <span
          className="grid size-8 shrink-0 place-items-center rounded-lg"
          style={{ color: akcent, background: `color-mix(in srgb, ${akcent} 18%, transparent)` }}
        >
          <FileIcon size={16} />
        </span>
        <span className="min-w-0 flex-1 text-sm font-medium text-fg">{grupa.wynik}</span>
        <DownloadIcon size={15} style={{ color: akcent }} />
      </div>
    </div>
  );
}

function KartaFunkcji({
  karta,
  grupa,
  indeks,
  widoczne,
}: {
  karta: Karta;
  grupa: GrupaFunkcji;
  indeks: number;
  widoczne: boolean;
}) {
  const akcent = barwa(karta.rodzaj);
  return (
    <article
      className="landing-karta karta-akcji ui-ujawnij flex h-full flex-col p-6"
      data-widoczny={widoczne ? "true" : "false"}
      style={{ ...kaskada(indeks + 1), "--akcent": akcent } as React.CSSProperties}
    >
      {/* Na komputerze ikona, tytuł i plakietka stoją w jednym wierszu – karta w kolumnie obok pokazu jest niższa. */}
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3">
        <span
          className="karta-akcji-kropka karta-akcji-znak col-start-1 row-start-1 grid size-10 place-items-center rounded-xl"
          style={{ color: akcent, background: `color-mix(in srgb, ${akcent} 14%, transparent)` }}
          aria-hidden="true"
        >
          {ikonaGrupy(grupa.id, 20)}
        </span>
        {/* Rodzaj karty podany słowem, nie samą barwą kropki – barwa nie może być jedynym nośnikiem informacji. */}
        <span
          className="col-start-3 row-start-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-fg"
          style={{ background: `color-mix(in srgb, ${akcent} 12%, transparent)` }}
        >
          {/* Barwa grupy stoi na kropce obok tekstu, sam tekst ma kontrast roli --fg (WCAG 1.4.3). */}
          <span className="size-2 rounded-full" style={{ background: akcent }} aria-hidden="true" />
          {karta.rodzaj === "zycie" ? "Życie" : "Praca"}
        </span>
        <h4 className="karta-akcji-tytul col-span-3 row-start-2 mt-5 font-heading text-xl font-bold tracking-tight text-balance lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:mt-0">
          {karta.naglowek}
        </h4>
      </div>
      <p className="mt-2.5 leading-relaxed text-muted lg:mt-4">{karta.opis}</p>
      {/* Plakietka: jedna korzyść karty słowami klienta. */}
      <p className="mt-auto flex pt-5">
        <span className="funkcje-narzedzie rounded-full border border-line px-2.5 py-1 text-xs text-muted">{karta.plakietka}</span>
      </p>
    </article>
  );
}

function RzadGrupy({ grupa, karty, indeks }: { grupa: GrupaFunkcji; karty: Karta[]; indeks: number }) {
  const [rzad, widoczne] = useWidocznosc<HTMLDivElement>({ margines: "0px 0px -10% 0px" });
  // Akcent panelu idzie za przewagą kart: więcej „życia” — Apricot, więcej „pracy” — Sky.
  const zycia = karty.filter((karta) => karta.rodzaj === "zycie").length;
  const akcent = zycia * 2 > karty.length ? BARWA_ZYCIE : zycia * 2 === karty.length ? "var(--color-brand-iris)" : BARWA_PRACA;
  const kroki = grupa.kroki.slice(0, NAJWIECEJ_KROKOW);
  return (
    <div ref={rzad} className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10" aria-labelledby={`grupa-${grupa.id}`} role="group">
      <div className="lg:col-span-5">
        {/* Tekst etykiety w roli --accent (kontrast w obu motywach), barwa grupy na ikonie i kresce obok. */}
        <p className="flex items-center gap-2.5 text-xs font-semibold tracking-[0.08em] text-accent uppercase">
          <span
            className="grid size-8 place-items-center rounded-lg"
            style={{ color: akcent, background: `color-mix(in srgb, ${akcent} 14%, transparent)` }}
            aria-hidden="true"
          >
            {ikonaGrupy(grupa.id, 16)}
          </span>
          <span className="font-mono">{String(indeks + 1).padStart(2, "0")}</span>
          <span className="h-px w-8" style={{ background: akcent }} />
          {grupa.nad}
        </p>
        <h3 id={`grupa-${grupa.id}`} className="mt-3 font-heading text-2xl font-bold tracking-tight text-balance md:text-3xl">
          {grupa.tytul}
        </h3>
        <p className="mt-3 leading-relaxed text-muted text-pretty">{grupa.komunikat}</p>
        <KartaPracy grupa={grupa} kroki={kroki} akcent={akcent} />
      </div>
      {/* Karty jedną kolumną obok tekstu i pokazu, na tablecie dwiema; rząd siatki wyrównuje ich wysokość. */}
      <div
        className={`grid gap-4 sm:grid-cols-2 lg:col-span-7 lg:grid-cols-1 ${KARUZELA_TELEFONU}`}
        role="group"
        tabIndex={0}
        aria-label={`Przykłady: ${grupa.tytul}`}
      >
        {karty.map((karta, pozycja) => (
          <KartaFunkcji key={karta.naglowek} karta={karta} grupa={grupa} indeks={pozycja} widoczne={widoczne} />
        ))}
      </div>
    </div>
  );
}

/** Nadtytuł (kreska nad nagłówkiem) sekcji funkcji. */
const NAD: Record<SekcjaFunkcji, string> = { praca: "W pracy", zycie: "Na co dzień", tworczosc: "Dla Twoich pomysłów" };

/** Jedna z trzech sekcji funkcji. Kropka Apricot oznacza życie, Sky pracę – legenda stoi tylko
 * tam, gdzie karty są obu rodzajów (w sekcjach pracy i życia każda karta ma rodzaj sekcji). */
export function SekcjaFunkcje({ sekcja }: { sekcja: SekcjaFunkcji }) {
  const reszta = kartyBezGrupy();
  const grupy = grupySekcji(sekcja);
  const ostatniaStrony = GRUPY_FUNKCJI.length - 1;
  const mieszane = new Set(grupy.flatMap(({ grupa }) => kartyGrupy(grupa).map((karta) => karta.rodzaj))).size > 1;
  return (
    <Sekcja id={WSTEPY_SEKCJI[sekcja].id}>
      <Naglowek nad={NAD[sekcja]} {...wstep(sekcja)} />
      <MediumSekcji klucz={sekcja} />
      {mieszane && (
        <p className="mt-6 flex flex-wrap items-center gap-5 text-sm text-muted">
          <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: BARWA_ZYCIE }} /> Życie
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: BARWA_PRACA }} /> Praca
          </span>
        </p>
      )}
      <div className="mt-12 space-y-16 md:space-y-20">
        {grupy.map(({ grupa, numer }) => {
          // Karta dopisana w tresc.ts, a nieprzydzielona do grupy, nie znika — staje w ostatniej grupie strony.
          const karty = numer === ostatniaStrony ? [...kartyGrupy(grupa), ...reszta] : kartyGrupy(grupa);
          return <RzadGrupy key={grupa.id} grupa={grupa} karty={karty} indeks={numer} />;
        })}
      </div>
    </Sekcja>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
