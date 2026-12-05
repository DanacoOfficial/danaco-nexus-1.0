// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/section-tools.tsx
// Responsibility:   Implements section-tools.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Twój cyfrowy zespół ekspertów” — dziesięć dziedzin, wszystkie narzędzia: sekcja strony produktu z pełnym zakresem agenta.
//
// Pełny zakres pokazany wprost, żeby Nexus nie wyglądał na program do faktur i kartek.
// Spis pochodzi z rejestru backend/nexus/tools (frontend/scripts/tools.py),
// nagrania z pakietu motion/states — nic tu nie jest przepisane ręcznie ani obiecane na wyrost.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { DZIEDZINY, LICZBA_DZIEDZIN_PROGRAMOW, LICZBA_PROGRAMOW } from "../data/tools";
import { ADRES_ZALOZENIA_KONTA } from "../account-home";
import { odtworz } from "../modules/capabilities/playback";
import { nagranieNarzedzia } from "../modules/capabilities/motion";
import { Naglowek, Sekcja, wstep } from "./sections";
import { WSTEPY_SEKCJI } from "./content";
import { ograniczonyRuch, PrzejscieWidoku, useWidocznosc } from "../motion";
import { useRenderZPrerenderu } from "../prerender/context";
import { ChevronIcon, CloudIcon, MicIcon, MonitorIcon, PauseIcon, PlayIcon } from "../components/icons";
import { CodeIcon, DocumentIcon, GlobeIcon, ImageIcon, LayoutIcon, MailIcon, SearchIcon, type IconProps } from "../shell/icons";
import "./action.css";
import { useTlo } from "./uzyj";
import { MediumSekcji } from "./animations/media-sections";
import { ponadProgramow, wDziedzinach } from "../data/inflection";

/** Nagranie dziedziny: pierwsze narzędzie, dla którego pakiet ruchu ma ujęcie. */
function nagranieDziedziny(indeks: number) {
  const grupa = DZIEDZINY[indeks];
  const narzedzie = grupa.narzedzia.find((pozycja) => nagranieNarzedzia(pozycja.id));
  return narzedzie ? nagranieNarzedzia(narzedzie.id) : null;
}

/**
 * Treść dziedziny. Wybór odwiedzającego idzie przez `PrzejscieWidoku` (przejście widoku
 * dokumentu), a zmiana samoczynna — zwykłym wejściem `ui-widok`: przejście dokumentu na moment
 * zamraża całą stronę, a zegar przełącza dziedzinę także wtedy, gdy ktoś przewija obok.
 */
function WidokDziedziny({ klucz, automatycznie, children }: { klucz: string; automatycznie: boolean; children: ReactNode }) {
  if (automatycznie) {
    return (
      <div key={klucz} className="ui-widok p-6 md:p-8">
        {children}
      </div>
    );
  }
  return (
    <PrzejscieWidoku klucz={klucz} className="p-6 md:p-8">
      {children}
    </PrzejscieWidoku>
  );
}

/** Ikona dziedziny w zakładce — każda dziedzina rozpoznawalna na pierwszy rzut oka. */
const IKONY_DZIEDZIN: Record<string, (p: IconProps) => React.ReactElement> = {
  projekt: LayoutIcon,
  zdjecia: ImageIcon,
  dokumenty: DocumentIcon,
  wiedza: SearchIcon,
  poczta: MailIcon,
  dzwiek: MicIcon,
  strony: GlobeIcon,
  pliki: CloudIcon,
  aplikacje: CodeIcon,
  komputer: MonitorIcon,
};

/** Czas jednej dziedziny w automatycznym przełączaniu — ten sam dla zegara i paska postępu. */
const CZAS_DZIEDZINY_MS = 9000;

const odmiana = (liczba: number) => (liczba === 1 ? "narzędzie" : "narzędzi");

const KLASA_PRZYCISKU =
  "ui-nacisk zakres-strzalka flex items-center gap-1.5 rounded-full border border-line bg-app/70 px-3 py-1.5 text-xs text-muted backdrop-blur hover:text-fg";
const KLASA_STRZALKI =
  "ui-nacisk zakres-strzalka grid size-9 shrink-0 place-items-center rounded-full border border-line bg-app/60 text-fg hover:bg-hover";

export function SekcjaNarzedzi() {
  const [wybrana, setWybrana] = useState(0);
  const [automatycznie, setAutomatycznie] = useState(false);
  const [element, widocznaSurowo, zmierzone] = useWidocznosc<HTMLDivElement>({ ciagla: true });
  // Pokaz i nagranie ruszają dopiero po pomiarze: strona z prerenderu jest „widoczna” z założenia.
  const widoczne = widocznaSurowo && zmierzone;
  const wideo = useRef<HTMLVideoElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const zakladki = useRef<(HTMLButtonElement | null)[]>([]);
  // Dziedziny przełączają się same, dopóki odwiedzający nie wybierze jednej — wtedy strona
  // przestaje mu ją zabierać. Pod kursorem i przy fokusie przełączanie stoi, a przy
  // ograniczonym ruchu nie rusza wcale. Przycisk „Wstrzymaj” to wymóg WCAG 2.2.2.
  // Pierwszy rysunek z prerenderu zakłada ruch (tak jak serwer); przy ograniczonym ruchu poprawia to efekt.
  const zPrerenderu = useRenderZPrerenderu();
  const [auto, ustawAuto] = useState(() => zPrerenderu || !ograniczonyRuch());
  useEffect(() => {
    if (ograniczonyRuch()) ustawAuto(false);
  }, []);
  const [zawieszone, setZawieszone] = useState(false);
  const biegnie = auto && widoczne && !zawieszone;
  // Nagrania dziedzin nie są pobierane, dopóki sekcja nie wejdzie w pole widzenia (`preload="none"`).
  const wczytajWideo = useRef(false);
  if (widoczne) wczytajWideo.current = true;
  const grupa = DZIEDZINY[wybrana];
  const zrodla = nagranieDziedziny(wybrana);
  const liczba = DZIEDZINY.length;

  // Nagranie dziedziny gra w pętli, więc przy ograniczonym ruchu stoi na pierwszej klatce.
  useEffect(() => {
    const film = wideo.current;
    if (!film) return;
    if (widoczne && !ograniczonyRuch()) odtworz(film);
    else film.pause();
  }, [widoczne, wybrana, wczytajWideo.current]);

  useEffect(() => {
    if (!biegnie) return;
    const zegar = window.setTimeout(() => {
      setAutomatycznie(true);
      setWybrana((obecna) => (obecna + 1) % liczba);
    }, CZAS_DZIEDZINY_MS);
    return () => window.clearTimeout(zegar);
  }, [biegnie, wybrana, liczba]);

  // Na wąskim ekranie zakładki stoją w poziomym pasku: wybrana ma być w nim widoczna.
  // Przewijamy wyłącznie pasek w poziomie — `scrollIntoView` ruszyłby całą stroną.
  useEffect(() => {
    const pasek = lista.current;
    const zakladka = zakladki.current[wybrana];
    if (!pasek || !zakladka || pasek.scrollWidth <= pasek.clientWidth) return;
    pasek.scrollTo({ left: zakladka.offsetLeft - 16, behavior: ograniczonyRuch() ? "auto" : "smooth" });
  }, [wybrana]);

  /** Wybór odwiedzającego: przełącza dziedzinę i wyłącza przełączanie automatyczne. */
  const wybierz = (indeks: number, fokus = false) => {
    const cel = (indeks + liczba) % liczba;
    setAutomatycznie(false);
    setWybrana(cel);
    ustawAuto(false);
    if (fokus) zakladki.current[cel]?.focus();
  };

  const klawisze = (zdarzenie: React.KeyboardEvent) => {
    const ruch: Record<string, number> = {
      ArrowDown: wybrana + 1,
      ArrowRight: wybrana + 1,
      ArrowUp: wybrana - 1,
      ArrowLeft: wybrana - 1,
      Home: 0,
      End: liczba - 1,
    };
    if (!(zdarzenie.key in ruch)) return;
    zdarzenie.preventDefault();
    wybierz(ruch[zdarzenie.key], true);
  };

  const tloSekcji = useTlo("aurora-mgla", 0.5);
  return (
    <Sekcja id={WSTEPY_SEKCJI.zespol.id} className="landing-tlo" style={tloSekcji}>
      <Naglowek nad="Na każde zadanie" {...wstep("zespol")} />
      <MediumSekcji klucz="zespol" />
      <p className="mt-6 leading-relaxed text-muted text-pretty">
        {`Za Nexusem stoi ${ponadProgramow(LICZBA_PROGRAMOW)} ${wDziedzinach(LICZBA_DZIEDZIN_PROGRAMOW)}, od grafiki i dokumentów po pocztę, strony internetowe i Twój komputer. Nie musisz ich znać ani wybierać. Opisz jednym zdaniem, czego potrzebujesz, a Nexus dobierze właściwe narzędzia za Ciebie.`}
      </p>

      <div
        ref={element}
        className="mt-12"
        style={{ "--zakres-czas": `${CZAS_DZIEDZINY_MS}ms` } as React.CSSProperties}
        onMouseEnter={() => setZawieszone(true)}
        onMouseLeave={() => setZawieszone(false)}
        onFocus={() => setZawieszone(true)}
        onBlur={(zdarzenie) => {
          if (!zdarzenie.currentTarget.contains(zdarzenie.relatedTarget as Node | null)) setZawieszone(false);
        }}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2.5 text-sm text-muted">
            <span className="relative flex size-2.5" aria-hidden="true">
              {biegnie && <span className="ruch-kropka absolute inset-0 rounded-full bg-accent" />}
              <span className="relative size-2.5 rounded-full bg-accent" />
            </span>
            Wybierz dziedzinę, która Cię interesuje, albo przełączaj je strzałkami.
          </p>
          {auto ? (
            <button
              type="button"
              onClick={() => ustawAuto(false)}
              aria-label="Wstrzymaj przełączanie dziedzin"
              className={KLASA_PRZYCISKU}
            >
              <PauseIcon size={13} /> Wstrzymaj
            </button>
          ) : (
            <button
              type="button"
              onClick={() => ustawAuto(true)}
              aria-label="Przełączaj dziedziny automatycznie"
              className={KLASA_PRZYCISKU}
            >
              <PlayIcon size={13} /> Przełączaj automatycznie
            </button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-[22rem_1fr] lg:items-start lg:gap-8">
          <div
            ref={lista}
            role="tablist"
            aria-label="Dziedziny narzędzi"
            onKeyDown={klawisze}
            className="relative -mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0"
          >
            {DZIEDZINY.map((pozycja, indeks) => {
              const aktywna = indeks === wybrana;
              return (
                <button
                  key={pozycja.id}
                  ref={(wezel) => {
                    zakladki.current[indeks] = wezel;
                  }}
                  type="button"
                  role="tab"
                  id={`zakladka-${pozycja.id}`}
                  aria-selected={aktywna}
                  aria-controls={`panel-${pozycja.id}`}
                  tabIndex={aktywna ? 0 : -1}
                  onClick={() => wybierz(indeks)}
                  className={`zakres-zakladka ui-nacisk group flex min-w-[12rem] shrink-0 snap-start items-center gap-3 overflow-hidden rounded-xl border px-4 py-3 text-left text-sm font-medium lg:w-full lg:min-w-0 ${
                    aktywna
                      ? "text-fg shadow-[var(--shadow-floating)]"
                      : "border-transparent text-muted hover:border-line hover:bg-hover/60 hover:text-fg"
                  }`}
                >
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors ${
                      aktywna ? "bg-accent-soft text-accent" : "bg-hover/60 text-subtle group-hover:text-accent"
                    }`}
                    aria-hidden="true"
                  >
                    {(() => {
                      const Ikona = IKONY_DZIEDZIN[pozycja.id] ?? LayoutIcon;
                      return <Ikona size={16} />;
                    })()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block">{pozycja.tytul}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {pozycja.narzedzia.length} {odmiana(pozycja.narzedzia.length)}
                    </span>
                  </span>
                  <ChevronIcon
                    size={16}
                    aria-hidden="true"
                    className={`shrink-0 transition-transform ${
                      aktywna ? "text-accent" : "text-subtle opacity-0 group-hover:translate-x-0.5 group-hover:opacity-100"
                    }`}
                  />
                  {aktywna && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-line/60" aria-hidden="true">
                      <span
                        key={`${wybrana}-${biegnie}`}
                        className="zakres-postep block h-full bg-accent"
                        data-biegnie={biegnie ? "true" : "false"}
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`panel-${grupa.id}`}
            aria-labelledby={`zakladka-${grupa.id}`}
            className="landing-karta overflow-hidden"
          >
          {zrodla && (
            <video
              ref={wideo}
              key={grupa.id}
              className="aspect-video w-full border-b border-line/60 bg-app object-cover"
              muted
              loop
              playsInline
              preload="none"
              aria-hidden="true"
            >
              {wczytajWideo.current && zrodla.webm && <source src={zrodla.webm} type="video/webm" />}
              {wczytajWideo.current && zrodla.mp4 && <source src={zrodla.mp4} type="video/mp4" />}
            </video>
          )}
          {/* Pasek przełączania pod nagraniem: strzałki, kropki postępu i numer dziedziny. */}
          <div className="flex items-center gap-3 border-b border-line/60 px-4 py-3 md:px-6">
            <button type="button" onClick={() => wybierz(wybrana - 1)} aria-label="Poprzednia dziedzina" className={KLASA_STRZALKI}>
              <ChevronIcon size={16} className="rotate-180" aria-hidden="true" />
            </button>
            <div className="flex flex-1 flex-wrap items-center justify-center gap-1.5">
              {DZIEDZINY.map((pozycja, indeks) => (
                <button
                  key={pozycja.id}
                  type="button"
                  tabIndex={-1}
                  aria-label={pozycja.tytul}
                  title={pozycja.tytul}
                  onClick={() => wybierz(indeks)}
                  className={`zakres-kropka relative h-2 rounded-full ${indeks === wybrana ? "w-6 bg-accent" : "w-2 bg-line hover:bg-muted"}`}
                />
              ))}
            </div>
            <span className="hidden font-mono text-xs text-muted sm:inline">
              {wybrana + 1} / {liczba}
            </span>
            <button type="button" onClick={() => wybierz(wybrana + 1)} aria-label="Następna dziedzina" className={KLASA_STRZALKI}>
              <ChevronIcon size={16} aria-hidden="true" />
            </button>
          </div>
          {/* Zmiana dziedziny to zmiana widoku; nagranie zostaje poza przejściem, bo ma
              własny cykl odtwarzania. */}
          <WidokDziedziny klucz={grupa.id} automatycznie={automatycznie}>
            <h3 className="font-heading text-2xl font-bold tracking-tight">{grupa.tytul}</h3>
            <p className="mt-2 text-base leading-relaxed text-muted">{grupa.opis}</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {grupa.narzedzia.map((narzedzie) => (
                <li key={narzedzie.id} className="rounded-lg border border-line px-3.5 py-2.5 transition-colors hover:border-accent/50 hover:bg-hover">
                  <span className="text-sm font-medium text-fg">{narzedzie.nazwa}</span>
                  {narzedzie.przyklad && (
                    <span className="mt-1 block text-xs text-muted">„{narzedzie.przyklad}”</span>
                  )}
                </li>
              ))}
            </ul>
            {/* Podkreślony sam tekst: strzałka w kontenerze elastycznym dostałaby kreskę razem z nim. */}
            <a href="/portal/narzedzia" className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-accent">
              <span className="odsylacz-w-tekscie">Zobacz katalog narzędzi</span>
              <span aria-hidden="true">→</span>
            </a>
            <p className="mt-4 text-sm text-muted">
              Sprawdzisz je od razu:{" "}
              <a href={ADRES_ZALOZENIA_KONTA} className="odsylacz-w-tekscie">
                załóż konto Nexus Home
              </a>{" "}
              i opisz zadanie własnymi słowami.
            </p>
          </WidokDziedziny>
          </div>
        </div>
      </div>
    </Sekcja>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
