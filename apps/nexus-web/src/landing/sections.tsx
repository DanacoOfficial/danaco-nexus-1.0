// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/sections.tsx
// Responsibility:   Implements sections.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Sekcje strony produktu: kroki, różnice, ruch, filmy, prywatność, zaufanie, cennik, pytania, wezwanie końcowe.
// Wstępy sekcji opowieści (tytuł, podtytuł, akapit) idą z `WSTEPY_SEKCJI` w tresc.ts.
// Treść i zachowanie: landing/LANDING_PAGE_SPEC.md, rozdz. 7.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, ChevronIcon, DownloadIcon, FileIcon, PlusIcon, StopIcon } from "../components/icons";
import { ArrowRightIcon, DocumentIcon, GlobeIcon, LockIcon, ShieldIcon } from "../shell/icons";
import {
  FILMY,
  GWARANCJE,
  KROKI,
  LICZBY,
  NAGRANIA,
  PRZED_I_PO,
  PRZYKLADY_DO_POBRANIA,
  ROZNICE,
  WSTEPY_SEKCJI,
  TECHNOLOGIE,
  ZASADY,
  type FilmPromocyjny,
} from "./content";
import { DZIEDZINY } from "../data/tools";

/** Polskie nazwy narzędzi z katalogu po identyfikatorze rejestru. */
const NAZWY_NARZEDZI = new Map(
  DZIEDZINY.flatMap((grupa) => grupa.narzedzia.map((n) => [n.id, n.nazwa] as const)),
);

/**
 * Dawne identyfikatory narzędzi, które przeszły do programów serwera (`run_program`) i nie mają
 * już własnej pozycji w rejestrze – wskazują pozycję katalogu albo podają nazwę wprost.
 */
const DAWNE_NARZEDZIA: Record<string, string> = {
  enhance_document_scan: "program-ocr",
  ocr_documents: "program-ocr",
  design_vector: "program-grafika-wektorowa",
  design_compose: "program-druk",
  write_document: "program-dokument",
  transcribe_audio: "program-transkrypcja",
  enhance_photo: "program-zdjecie-korekta",
  convert_images: "Zmień format i rozmiar zdjęć",
  video_compose: "program-film",
  video_to_gif: "Zrób GIF z filmu",
  remove_background: "program-zdjecie-tlo",
  change_background: "Wstaw nowe tło",
  erase_objects: "Usuń obiekt z kadru",
  translate_document: "program-tlumaczenie",
};

/**
 * Karta wymienia narzędzia identyfikatorami z rejestru („ocr_documents · write_document”);
 * odwiedzający i wyszukiwarka widzą je po polsku, tak jak w katalogu narzędzi (audyt SEO,
 * raport 02, ustalenie 13). Opis spoza rejestru (np. „Tryb rozmowy głosowej”) zostaje
 * bez zmian, a powtórzona nazwa pojawia się raz.
 */
export function nazwyNarzedzi(opis: string): string {
  const nazwy = opis.split(" · ").map((czesc) => {
    const id = DAWNE_NARZEDZIA[czesc.trim()] ?? czesc.trim();
    const nazwa = NAZWY_NARZEDZI.get(id) ?? id;
    // Opis spoza rejestru bywa zapisany małą literą („czytanie odpowiedzi na głos”) – na karcie stoi jak nazwa.
    return nazwa.charAt(0).toLocaleUpperCase("pl") + nazwa.slice(1);
  });
  return [...new Set(nazwy)].join(" · ");
}
import { ADRES_PLANOW, ADRES_ZALOZENIA_KONTA } from "../account-home";
import { planyWKolejnosci } from "../payments/api";
import { pytaniaZCenami, useCennikPubliczny } from "./prices";
import { useTlo, useWejscieDoAplikacji } from "./uzyj";
import { kaskada, TloNaZywo, useOgraniczonyRuch, useOdtwarzajWWidoku, useWidocznosc, WarstwaZiarna } from "../motion";
import { useOknoModalne } from "../ui/use-window-modal";
import { DrogaDanych } from "./path-data";
import { Licznik } from "./counter";
import { MediumSekcji } from "./animations/media-sections";
import { ZnakZHaslem } from "./animations/mark-with-password";

/** Sekcja, nagłówek sekcji i podtytuł – wspólny wzorzec witryny (`website/`). */
export { KLASA_PODTYTULU, NaglowekSekcji as Naglowek } from "../website/header-sections";
export { Sekcja } from "../website/section";
import { KLASA_PODTYTULU, NaglowekSekcji as Naglowek } from "../website/header-sections";
import { Sekcja } from "../website/section";

/**
 * Wynik „przed i po” tuż pod nagłówkiem „Jak to działa”: dwa obrazy obok siebie i odnośnik do
 * pliku wynikowego. Zwykłe elementy `<img>` z wymiarami i `loading="lazy"` – bez skryptu, więc
 * prerender i hydratacja widzą to samo, a obrazy nie wchodzą do pierwszego ekranu (LCP).
 */
function PrzedIPo() {
  const { przed, po, podpis, plik } = PRZED_I_PO;
  return (
    <figure className="przed-po mx-auto mt-12 max-w-3xl md:mt-14">
      <div className="grid grid-cols-2 gap-3 md:gap-5">
        {(
          [
            ["Przed", przed],
            ["Po", po],
          ] as const
        ).map(([etykieta, obraz]) => (
          <div key={etykieta} className="przed-po__kadr relative overflow-hidden rounded-xl border border-line bg-raised">
            <img
              src={obraz.src}
              alt={obraz.alt}
              width={obraz.szerokosc}
              height={obraz.wysokosc}
              loading="lazy"
              decoding="async"
              className="block h-auto w-full"
            />
            <span
              className={`przed-po__znacznik absolute top-2 left-2 rounded-full px-3 py-1 text-xs font-semibold md:top-3 md:left-3 ${etykieta === "Po" ? "bg-accent-fill text-on-accent" : "bg-app text-fg"}`}
            >
              {etykieta}
            </span>
          </div>
        ))}
      </div>
      {/* Podpis na pełnym tle strony: pod obrazami sekcja ma jasną poświatę świtu, na której muted tekst nie dawał kontrastu. */}
      <figcaption className="mx-auto mt-4 flex w-fit max-w-full flex-col items-center gap-1 rounded-2xl bg-app px-5 py-3 text-center text-sm text-muted">
        <span>{podpis}</span>
        <a href={plik.adres} download className="odsylacz-w-tekscie inline-flex items-center gap-1.5 pointer-coarse:min-h-11">
          <DownloadIcon size={14} aria-hidden="true" />
          {plik.etykieta}
        </a>
      </figcaption>
    </figure>
  );
}

/** Wstęp sekcji z brzmień właściciela (`WSTEPY_SEKCJI`): kotwica, tytuł, podtytuł i akapit. */
export function wstep(klucz: keyof typeof WSTEPY_SEKCJI) {
  const { tytul, podtytul, akapit } = WSTEPY_SEKCJI[klucz];
  return { tytul, podtytul, akapit };
}

/** „Czas jest najcenniejszym zasobem” – droga od wyblakłej odbitki do kartki do druku w czterech krokach. */
export function SekcjaKroki() {
  const [element, widoczne] = useWidocznosc<HTMLOListElement>();
  const tloSekcji = useTlo("cieply-swit", 0.7);
  return (
    <Sekcja id={WSTEPY_SEKCJI.czas.id} className="landing-tlo" style={tloSekcji}>
      <Naglowek nad="Krok po kroku" {...wstep("czas")} />
      <MediumSekcji klucz="czas" />
      {/* Przykład pod wstępem: jedno zdanie, które rozpisują „przed i po” oraz cztery karty kroków niżej. */}
      <p className="mt-12 max-w-3xl leading-relaxed text-muted text-pretty md:mt-14">
        „Babcia kończy w niedzielę 80 lat. Odśwież to zdjęcie i zrób z niego kartkę do wydruku.” Tyle wystarczy. Resztą zajmie się
        Nexus, a Ty możesz śledzić każdy etap pracy.
      </p>
      <PrzedIPo />
      {/* Kreska postępu biegnie przez numery kroków i rysuje się, gdy siatka wejdzie w kadr. */}
      <ol
        ref={element}
        data-widoczny={widoczne ? "true" : "false"}
        className={`kroki-siatka relative mt-16 grid gap-4 md:grid-cols-2 xl:grid-cols-4 ${KARUZELA_TELEFONU}`}
        tabIndex={0}
        aria-label="Kroki pracy Nexusa"
      >
        {KROKI.map((krok, indeks) => (
          <li
            key={krok.numer}
            className="landing-karta krok-karta ui-ujawnij group flex flex-col p-6 xl:p-7"
            data-widoczny={widoczne ? "true" : "false"}
            style={kaskada(indeks)}
          >
            <span className="krok-numer relative grid size-11 place-items-center rounded-full font-heading text-lg font-bold tabular-nums">
              {krok.numer}
            </span>
            <h3 className="mt-6 font-heading text-xl font-bold tracking-tight">{krok.tytul}</h3>
            <p className="mt-2 leading-relaxed text-muted">{krok.opis}</p>
            <div className="mt-auto pt-5">
              <p className="krok-znacznik rounded-md bg-code px-2.5 py-1.5 font-mono text-xs">{krok.znacznik}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-10 text-sm text-muted">
        Sprawdź to na własnym zdjęciu.{" "}
        <a href={ADRES_ZALOZENIA_KONTA} className="odsylacz-w-tekscie">
          Załóż konto Nexus Home
        </a>
        , dodaj zdjęcie i odbierz gotową kartkę bez wychodzenia z rozmowy.
      </p>
    </Sekcja>
  );
}

/** Barwy kart różnic – tokeny marki, po jednej na kartę. */
const AKCENTY_ROZNIC = [
  "var(--color-brand-iris)",
  "var(--color-brand-sky)",
  "var(--color-brand-apricot)",
  "var(--color-brand-rose)",
];

/** „Więcej niż sztuczna inteligencja” – odpowiedź na pytanie o przewagę nad zwykłym czatem z modelem. */
export function SekcjaRoznice() {
  const [element, widoczne] = useWidocznosc<HTMLUListElement>();
  return (
    <Sekcja id={WSTEPY_SEKCJI.dzialanie.id}>
      <Naglowek nad="Co wyróżnia Nexusa" {...wstep("dzialanie")} />
      <MediumSekcji klucz="dzialanie" />
      {/* Cztery karty w jednym rzędzie na pełną szerokość pasma; każda w innej barwie marki,
          która pod kursorem zapala obwódkę i poświatę karty. */}
      <ul
        ref={element}
        className={`mt-14 grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${KARUZELA_TELEFONU}`}
        tabIndex={0}
        aria-label="Co wyróżnia Nexusa"
      >
        {ROZNICE.map(({ tytul, opis }, indeks) => {
          const akcent = AKCENTY_ROZNIC[indeks % AKCENTY_ROZNIC.length];
          return (
            <li
              key={tytul}
              className="landing-karta karta-akcji ui-ujawnij group flex flex-col p-6"
              data-widoczny={widoczne ? "true" : "false"}
              style={{ ...kaskada(indeks), "--akcent": akcent } as React.CSSProperties}
            >
              <div className="flex items-center justify-between">
                <span
                  className="karta-akcji-kropka karta-akcji-znak grid size-10 place-items-center rounded-full border"
                  style={{ borderColor: akcent, color: akcent, background: `color-mix(in srgb, ${akcent} 12%, transparent)` }}
                >
                  <CheckIcon size={18} />
                </span>
                <span className="font-mono text-xs text-subtle" aria-hidden="true">
                  {String(indeks + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="karta-akcji-tytul mt-5 font-heading text-lg font-bold tracking-tight">{tytul}</h3>
              <p className="mt-2 leading-relaxed text-muted">{opis}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-10 text-sm text-muted">
        Przekonaj się na własnym dokumencie.{" "}
        <a href={ADRES_ZALOZENIA_KONTA} className="odsylacz-w-tekscie">
          Załóż konto Nexus Home
        </a>{" "}
        i powierz Nexusowi pierwsze zadanie.
      </p>
    </Sekcja>
  );
}

/** Nagranie z pakietu ruchu: gra tylko w polu widzenia, bez dźwięku, z opisem dla czytnika. */
function Nagranie({ zrodlo, opis }: { zrodlo: string; opis: string }) {
  const [element, widocznaSurowo, zmierzone] = useWidocznosc<HTMLVideoElement>({ ciagla: true });
  // Nagranie rusza dopiero po pomiarze: strona z prerenderu jest „widoczna” z założenia.
  const widoczne = widocznaSurowo && zmierzone;
  // Przy ograniczonym ruchu nagranie nie rusza samo: stoi pierwsza klatka, a sterowanie
  // pozwala je puścić świadomie. Treść `main` rysuje się od nowa po zmianie przełącznika.
  const bezRuchu = useOgraniczonyRuch();
  useEffect(() => {
    const film = element.current;
    if (!film || bezRuchu) return;
    if (widoczne) void film.play().catch(() => undefined);
    else film.pause();
  }, [widoczne, element, bezRuchu]);
  return (
    <video
      ref={element}
      className="w-full rounded-lg border border-line bg-app"
      src={zrodlo}
      muted
      loop
      playsInline
      controls={bezRuchu}
      preload={bezRuchu ? "metadata" : "none"}
      aria-label={opis}
    />
  );
}

/** „Mniej obowiązków. Więcej czasu” – nagrania zachowań interfejsu z pakietu motion. */
export function SekcjaRuch() {
  const [siatka, widoczne] = useWidocznosc<HTMLDivElement>();
  return (
    <Sekcja id={WSTEPY_SEKCJI.rutyna.id}>
      <Naglowek nad="Prosto i wygodnie" {...wstep("rutyna")} />
      <MediumSekcji klucz="rutyna" />
      <div
        ref={siatka}
        className={`mt-14 grid gap-4 sm:grid-cols-2 ${KARUZELA_TELEFONU}`}
        role="group"
        tabIndex={0}
        aria-label="Nagrania działania Nexusa"
      >
        {NAGRANIA.map((nagranie, indeks) => (
          <figure
            key={nagranie.plik}
            className="landing-karta karta-akcji ui-ujawnij p-5"
            data-widoczny={widoczne ? "true" : "false"}
            style={kaskada(indeks)}
          >
            {/* Kadr przycina nagranie, które pod kursorem lekko się przybliża. */}
            <div className="ruch-kadr relative">
              <Nagranie zrodlo={nagranie.plik} opis={`Nagranie: ${nagranie.tytul}`} />
            </div>
            <figcaption className="mt-4 flex gap-4">
              <span className="pt-1 font-mono text-xs text-subtle" aria-hidden="true">
                {String(indeks + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="karta-akcji-tytul font-heading text-lg font-bold tracking-tight">{nagranie.tytul}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{nagranie.opis}</p>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </Sekcja>
  );
}

/** Funkcje w grupach tematycznych: banery na przemian z kartą pracy (landing/section-features.tsx). */
export { SekcjaFunkcje } from "./section-features";

/** Kafel jednego filmu: plakat z zajawką w pętli, tytuł i zdanie opisu.
 *
 * Zajawka gra tylko wtedy, gdy kafel jest na ekranie. Sekcja z filmami leży kilkanaście
 * tysięcy pikseli niżej niż początek strony, a dwie sześciosekundowe pętle chodziły od
 * wejścia na stronę – dekodowanie obrazu, którego nikt nie widzi, kosztuje baterię.
 */
/** Podpis w rogu kafla filmu – ten sam tekst wchodzi do nazwy dostępnej przycisku. */
const METRYKA_FILMU = "Minuta z lektorem, napisy po polsku i angielsku";

function KafelFilmu({ film, onOtworz }: { film: FilmPromocyjny; onOtworz: () => void }) {
  const zajawka = useRef<HTMLVideoElement>(null);
  // Źródło zajawki ustawiamy dopiero, gdy kafel zbliża się do pola widzenia (`preload="none"`):
  // sześć nagrań pobieranych od wejścia na stronę to megabajty, których nikt jeszcze nie ogląda.
  // Strona z prerenderu jest „widoczna” z założenia – źródło czeka na pierwszy pomiar obserwatora.
  const [kafel, bliskoSurowo, zmierzone] = useWidocznosc<HTMLElement>({ margines: "200px" });
  const blisko = bliskoSurowo && zmierzone;
  // Zajawka w pętli to ruch dłuższy niż pięć sekund – przy ograniczonym ruchu stoi na plakacie.
  const bezRuchu = useOgraniczonyRuch();
  useOdtwarzajWWidoku(zajawka, [bezRuchu, blisko], bezRuchu);
  return (
    // `landing-karta` daje uniesienie, obrys i cień pod kursorem jak w pozostałych sekcjach;
    // przycinanie stoi piętro niżej, bo `overflow-hidden` na karcie uciąłby jej cień.
    <article ref={kafel} className="landing-karta group/kafel h-full">
      <div className="h-full overflow-hidden rounded-[inherit] bg-app">
        <button
          type="button"
          onClick={onOtworz}
          className="group relative block aspect-video w-full cursor-pointer"
          /* Nazwa dostępna musi zawierać widoczny podpis przycisku co do znaku (WCAG 2.5.3
            „Label in Name”) – inaczej czytnik ekranu czyta jedno, a sterowanie głosem szuka
            drugiego. Samo ukrycie podpisu `aria-hidden` nie wystarcza: reguła patrzy na to,
            co widać, a nie na to, co dociera do technologii wspomagających. */
          aria-label={`Odtwórz film „${film.tytul}” – ${METRYKA_FILMU}`}
        >
          <video
            ref={zajawka}
            className="size-full object-cover transition-transform duration-(--duration-slow) ease-(--easing-standard) group-hover:scale-[1.04]"
            src={blisko ? film.zajawka : undefined}
            preload="none"
            poster={blisko ? film.plakat : undefined}
            autoPlay={!bezRuchu}
            muted
            loop
            playsInline
            aria-hidden="true"
          />
          <span className="absolute inset-0 grid place-items-center bg-scrim transition-colors duration-(--duration-base) group-hover:bg-scrim/60">
            <span className="aurora-tlo grid size-20 place-items-center rounded-full text-white shadow-[var(--shadow-glow-ai)] transition-transform duration-(--duration-base) group-hover:scale-110 group-focus-visible:scale-110">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            </span>
          </span>
          {/* Podpis zostaje widoczny, a `aria-hidden` chroni przed przeczytaniem go dwa razy:
            ten sam tekst jest już w nazwie dostępnej przycisku. */}
          <span
            aria-hidden="true"
            className="absolute right-4 bottom-4 rounded-full bg-app/80 px-3 py-1 text-xs text-fg backdrop-blur"
          >
            {METRYKA_FILMU}
          </span>
        </button>
        <div className="p-6">
          <h3 className="font-heading text-xl font-bold tracking-tight text-balance transition-colors duration-(--duration-base) group-hover/kafel:text-accent">
            {film.tytul}
          </h3>
          <p className="mt-2.5 leading-relaxed text-muted text-pretty">{film.opis}</p>
        </div>
      </div>
    </article>
  );
}

/** Powiększenie wybranego filmu: odtwarzacz na przyciemnionym tle, zamykany Esc i tłem. */
function PowiekszenieFilmu({ film, onZamknij }: { film: FilmPromocyjny; onZamknij: () => void }) {
  const nakladka = useRef<HTMLDivElement>(null);
  // Esc, uwięzienie tabulacji w nakładce i powrót fokusu na kafelek filmu.
  useOknoModalne(nakladka, onZamknij);
  useEffect(() => {
    const poprzedni = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = poprzedni;
    };
  }, []);

  return (
    <div
      ref={nakladka}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Film „${film.tytul}”`}
      className="fixed inset-0 z-(--z-dialog) grid place-items-center bg-scrim p-4 backdrop-blur-sm md:p-10"
      onClick={onZamknij}
    >
      <div className="w-full max-w-(--container-page)" onClick={(zdarzenie) => zdarzenie.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 pb-3">
          <h3 className="font-heading text-lg font-bold tracking-tight text-fg md:text-2xl">{film.tytul}</h3>
          <button
            type="button"
            onClick={onZamknij}
            className="rounded-md border border-line-strong px-3 py-1.5 text-sm text-fg hover:bg-hover"
          >
            Zamknij
          </button>
        </div>
        <video
          className="aspect-video w-full overflow-hidden rounded-2xl border border-line bg-app shadow-[var(--shadow-floating)]"
          controls
          autoPlay
          preload="metadata"
          poster={film.plakat}
          crossOrigin="anonymous"
        >
          {film.zrodla.map((zrodlo) => (
            <source key={zrodlo.plik} src={zrodlo.plik} type={zrodlo.typ} />
          ))}
          {film.napisy.map((napis, indeks) => (
            <track key={napis.jezyk} kind="captions" srcLang={napis.jezyk} label={napis.etykieta} src={napis.plik} default={indeks === 0} />
          ))}
        </video>
      </div>
    </div>
  );
}

/** „Dla Ciebie, Twojej firmy i Twojej rodziny” – dwa filmy promocyjne: zwykły dzień i dzień pracy. */
export function SekcjaFilmy() {
  const [otwarty, setOtwarty] = useState<FilmPromocyjny | null>(null);
  const [kafle, widoczne] = useWidocznosc<HTMLDivElement>();
  const tloSekcji = useTlo("aurora-mgla", 0.85);
  return (
    <Sekcja id={WSTEPY_SEKCJI.dlaCiebie.id} className="landing-tlo" style={tloSekcji}>
      {/* Ziarno filmowe nad sekcją ze statyczną grafiką – tła na żywo mają je w złożeniu.
          Na czas odtwarzania gaśnie: film ma własne ziarno w materiale, a nakładanie
          drugiej warstwy brudzi obraz. */}
      <WarstwaZiarna ukryta={otwarty !== null} />
      <Naglowek nad="Zobacz na filmie" {...wstep("dlaCiebie")} />
      <div ref={kafle} className="mt-14 grid gap-8 md:grid-cols-2">
        {FILMY.map((film, indeks) => (
          <div key={film.id} className="ui-ujawnij h-full" data-widoczny={widoczne ? "true" : "false"} style={kaskada(indeks)}>
            <KafelFilmu film={film} onOtworz={() => setOtwarty(film)} />
          </div>
        ))}
      </div>
      {otwarty && <PowiekszenieFilmu film={otwarty} onZamknij={() => setOtwarty(null)} />}
    </Sekcja>
  );
}

/** Ikony czterech gwarancji prywatności – kolejność jak w `GWARANCJE`. */
const IKONY_GWARANCJI = [
  <DocumentIcon key="pliki" size={20} />,
  <GlobeIcon key="serwer-ue" size={20} />,
  <ShieldIcon key="uprawnienia" size={20} />,
  <LockIcon key="logowanie" size={20} />,
];

/** Prywatność – „Do zadania idzie tylko to, co potrzebne”. Schemat drogi danych i cztery gwarancje.
 *
 * Układ: nagłówek z opisem po lewej, schemat po prawej, pod spodem rząd czterech kart
 * gwarancji na całą szerokość pasma – tekst z jednej strony schematu, żeby było wiadomo,
 * co czytać najpierw.
 */
export function SekcjaPrywatnosc() {
  const [gwarancje, widoczne] = useWidocznosc<HTMLDivElement>();
  const tloSekcji = useTlo("noc-horyzont", 0.9);
  return (
    <Sekcja id="prywatnosc" className="landing-tlo" style={tloSekcji}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
        <Naglowek
          nad="Prywatność i bezpieczeństwo"
          tytul="Twoje dane pod dobrą ochroną"
          akapit="Każde konto ma w chmurze Nexusa własne, oddzielone miejsce – nawet 2 GB. Trafiają tam Twoje pliki, historia rozmów, baza wiedzy i wyniki pracy. Dostęp do nich masz tylko Ty, bo żadne konto nie widzi zawartości innego. Co dokładnie wychodzi poza serwer, wyjaśnia karta o serwerze w Unii Europejskiej poniżej."
        />
        <DrogaDanych />
      </div>
      <div
        ref={gwarancje}
        className={`mt-12 grid gap-4 sm:grid-cols-2 lg:mt-16 xl:grid-cols-4 ${KARUZELA_TELEFONU}`}
        role="group"
        tabIndex={0}
        aria-label="Gwarancje prywatności"
      >
        {GWARANCJE.map(({ tytul, opis }, indeks) => (
          <div key={tytul} className="ui-ujawnij" data-widoczny={widoczne ? "true" : "false"} style={kaskada(indeks)}>
            <div className="landing-karta group h-full p-6">
              <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent transition-transform duration-(--duration-base) group-hover:scale-110">
                {IKONY_GWARANCJI[indeks]}
              </span>
              <h3 className="mt-4 font-semibold">{tytul}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{opis}</p>
            </div>
          </div>
        ))}
      </div>
    </Sekcja>
  );
}

/** Trzy gotowe pliki wynikowe do pobrania: przykłady własne Danaco, bez opinii i logotypów klientów. */
function PrzykladyDoPobrania() {
  return (
    <div className="mt-14">
      <ul className={`grid gap-4 md:grid-cols-3 ${KARUZELA_TELEFONU}`} tabIndex={0} aria-label="Przykładowe pliki do pobrania">
        {PRZYKLADY_DO_POBRANIA.map(({ tytul, opis, format, adres }) => (
          <li key={adres} className="landing-karta group flex flex-col p-6">
            <span className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent">
                <FileIcon size={18} />
              </span>
              <span className="rounded-full border border-line px-2.5 py-1 font-mono text-xs text-muted">{format}</span>
            </span>
            <h3 className="mt-5 font-heading text-lg font-bold tracking-tight">{tytul}</h3>
            <p className="mt-2 flex-1 leading-relaxed text-muted">{opis}</p>
            <a
              href={adres}
              download
              className="odsylacz-w-tekscie mt-5 inline-flex items-center gap-2 text-sm font-medium pointer-coarse:min-h-11"
            >
              <DownloadIcon size={15} aria-hidden="true" />
              Pobierz {format}
              <span className="sr-only"> – {tytul}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-subtle">Przykłady przygotował zespół Danaco na danych fikcyjnych.</p>
    </div>
  );
}

/** Zaufanie: pliki do pobrania i liczby sprawdzalne w aplikacji; bez opinii klientów. */
export function SekcjaZaufanie() {
  const [liczby, widoczne, zmierzone] = useWidocznosc<HTMLDListElement>();
  return (
    <Sekcja id="zaufanie">
      <Naglowek
        nad="Efekty do pobrania"
        tytul="Zobacz efekty, zanim zaczniesz"
        akapit="Pobierz przykładowe pliki i oceń ich jakość na własne oczy. Każdy z nich Nexus przygotował na podstawie jednego polecenia. Niżej znajdziesz liczby, które sprawdzisz w aplikacji."
      />
      <PrzykladyDoPobrania />
      {/* Liczby odliczają się od zera przy wejściu w widok (`Licznik`). */}
      {/* Na telefonie liczby stoją po dwie w rzędzie: kafel to krótka liczba i podpis, kolumna jedna pod drugą wydłużała sekcję. */}
      <dl ref={liczby} className="mt-10 grid grid-cols-2 gap-4 xl:grid-cols-3">
        {LICZBY.map(({ liczba, podpis }, indeks) => (
          // Kafel stoi od razu, a odsłania się jego treść: `<dl>` dopuszcza wokół pary dt/dd tylko
          // jeden `<div>`, a klasa odsłaniania na tym samym elemencie co `landing-karta` przejmuje
          // przejście i uniesienie pod kursorem szło z opóźnieniem kaskady.
          // Poświata w Aurorze na górnej krawędzi pod kursorem – jako `::before`, bo w `<dl>`
          // wewnątrz `<div>` mogą stać wyłącznie dt i dd.
          <div
            key={podpis}
            className="landing-karta group overflow-hidden p-7 text-center before:pointer-events-none before:absolute before:inset-x-6 before:top-0 before:h-px before:bg-(--color-brand-aurora) before:opacity-0 before:transition-opacity before:duration-(--duration-base) before:content-[''] hover:before:opacity-100"
          >
            <dt
              className="ui-ujawnij font-heading text-4xl font-bold tracking-tighter tabular-nums md:text-5xl"
              data-widoczny={widoczne ? "true" : "false"}
              style={kaskada(indeks)}
            >
              <span className="transition-colors duration-(--duration-base) group-hover:text-accent">
                <Licznik tekst={liczba} start={widoczne && zmierzone} />
              </span>
            </dt>
            <dd
              className="ui-ujawnij mt-2 text-sm text-muted"
              data-widoczny={widoczne ? "true" : "false"}
              style={kaskada(indeks)}
            >
              {podpis}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {ZASADY.map(({ tytul, opis }, indeks) => (
          <div key={tytul} className="landing-karta group flex items-start gap-4 px-6 py-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent transition-transform duration-(--duration-base) group-hover:scale-110">
              {indeks === 0 ? <StopIcon size={18} /> : <FileIcon size={18} />}
            </span>
            <span>
              <h3 className="font-semibold">{tytul}</h3>
              <p className="mt-1 text-sm text-muted">{opis}</p>
            </span>
          </div>
        ))}
      </div>
      <ul className="mt-8 flex flex-wrap justify-center gap-2 text-sm text-muted">
        {TECHNOLOGIE.map((nazwa) => (
          <li
            key={nazwa}
            className="rounded-full border border-line px-3.5 py-1.5 transition-colors duration-(--duration-base) hover:border-accent/50 hover:text-fg"
          >
            {nazwa}
          </li>
        ))}
      </ul>
    </Sekcja>
  );
}

import { KartaPlanu, PLAN_POLECANY, podzielPlany, PrzelicznikZakresu } from "./plans-pricing";
import { zdanieOPlanieWiekszym } from "./converter";
import { KARUZELA_TELEFONU } from "./phone-carousel";

/** Cennik – plany, ceny i dostępność bierzemy z cennika Nexus Home, nie z treści strony.
 *
 * Plan polecany jest większy i podświetlony; plany płatne stoją w jednym rzędzie kart jak na stronie
 * z 01.10, a plan bezpłatny ma wiersz pod nimi (`landing/plans-pricing.tsx`). Przycisk prowadzi do wyboru planu w panelu konta Home —
 * bez konta Home najpierw zakłada je i wraca do planów.
 */
export function SekcjaCennik() {
  const [plany, widoczne] = useWidocznosc<HTMLDivElement>();
  // Jedno pobranie cennika dla tej sekcji i odpowiedzi o cenie (`landing/prices.ts`).
  const zServera = useCennikPubliczny();
  const sprzedaz = Boolean(zServera?.sprzedaz_aktywna);
  const wKolejnosci = planyWKolejnosci(zServera);
  const { platne, bezplatne } = podzielPlany(wKolejnosci);

  return (
    <Sekcja id="cennik">
      <Naglowek
        nad="Plany i ceny"
        tytul="Płacisz za pracę, którą Nexus wykona za Ciebie"
        akapit={[
          "Jedno konto Nexus Home obejmuje wszystkie aplikacje platformy. Asystent Nexus pracuje w planach, które mają go w zawartości.",
          zdanieOPlanieWiekszym(zServera, PLAN_POLECANY),
          "Ceny podajemy netto.",
        ]
          .filter(Boolean)
          .join(" ")}
      />
      <div ref={plany}>
        {platne.length > 0 ? (
          <>
            <div
              className={`mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4 lg:items-stretch lg:gap-5 ${KARUZELA_TELEFONU}`}
              role="group"
              tabIndex={0}
              aria-label="Plany płatne"
            >
              {platne.map((plan, indeks) => (
                <KartaPlanu
                  key={plan.kod}
                  plan={plan}
                  waluta={zServera?.waluta}
                  sprzedaz={sprzedaz}
                  adres={ADRES_PLANOW}
                  indeks={indeks}
                  widoczne={widoczne}
                />
              ))}
            </div>
            {bezplatne.map((plan) => (
              <p key={plan.kod} className="mt-10 text-center text-muted text-pretty">
                <span className="font-medium text-fg">{plan.nazwa}</span> – bez opłat. {plan.opis}{" "}
                <a href={ADRES_PLANOW} className="odsylacz-w-tekscie">
                  Załóż konto
                </a>
              </p>
            ))}
          </>
        ) : (
          <p className="mt-16 text-muted">
            Cennik wczytuje się z Nexus Home.{" "}
            <a href={ADRES_PLANOW} className="odsylacz-w-tekscie">
              Zobacz plany w Nexus Home
            </a>
            .
          </p>
        )}
        <PrzelicznikZakresu cennik={zServera} className="mt-16" />
      </div>
    </Sekcja>
  );
}

/** Początek odpowiedzi – zajawka pod tytułem zamkniętego pytania. Bardzo krótkie pierwsze zdanie
 * („Tak.”, „Nie musisz.”) dostaje następne, żeby zajawka coś mówiła. */
export function zajawka(odpowiedz: string): string {
  // Koniec zdania to znak [.!?] przed spacją albo końcem tekstu – kropka w adresie
  // („danaco-nexus.pl/konto”) zdania nie kończy.
  const koniec = /[.!?](?=\s|$)/g;
  for (const dopasowanie of odpowiedz.matchAll(koniec)) {
    const kawalek = odpowiedz.slice(0, (dopasowanie.index ?? 0) + 1);
    if (kawalek.length >= 40) return kawalek;
  }
  return odpowiedz;
}

/** Ile pytań widać od razu; reszta czeka za przyciskiem.
 *
 * Wszystkie pytania są w dokumencie od początku (klasa `hidden` tylko je chowa) – dane
 * strukturalne FAQPage opisują wyłącznie pytania obecne w treści strony.
 *
 * Dwadzieścia pozycji jedna pod drugą to sekcja dłuższa niż cała reszta strony razem –
 * przewijało się przez nią jak przez spis treści, a większość pytań i tak nie dotyczy
 * osoby, która właśnie weszła. Sześć pierwszych odpowiada na to, o co pytają wszyscy.
 */
const PYTAN_OD_RAZU = 6;

/** Pytania – otwarte jest jedno naraz (`name` na elemencie `details`).
 *
 * Przycisk „pokaż wszystkie” pod listą wyglądałby jak jeszcze jedna pozycja akordeonu,
 * więc na szerokim ekranie stoi w lewej kolumnie pod wprowadzeniem, jako
 * wyraźny przycisk; na telefonie – pod listą, bo tam kolumny idą jedna pod drugą.
 */
export function SekcjaPytania() {
  const [wszystkie, setWszystkie] = useState(false);
  const [lista, widoczne] = useWidocznosc<HTMLDivElement>();
  const pytania = pytaniaZCenami(useCennikPubliczny());
  const ukryte = pytania.length > PYTAN_OD_RAZU;
  const przycisk = (klasa: string) =>
    ukryte && (
      <button
        type="button"
        onClick={() => setWszystkie((stan) => !stan)}
        aria-expanded={wszystkie}
        aria-controls="lista-pytan"
        className={`ui-nacisk group/przycisk h-12 items-center justify-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-6 font-medium text-fg transition-colors hover:border-transparent hover:bg-accent-fill hover:text-on-accent ${klasa}`}
      >
        {wszystkie ? "Pokaż tylko najczęstsze" : `Pokaż wszystkie pytania (${pytania.length})`}
        <ChevronIcon size={16} className={`transition-transform ${wszystkie ? "rotate-180" : ""}`} />
      </button>
    );
  return (
    <Sekcja id="pytania">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <Naglowek
            nad="Warto wiedzieć"
            tytul="Odpowiedzi na najczęstsze pytania"
            akapit="Zebraliśmy tu odpowiedzi na pytania o pliki, prywatność, ceny i instalację. Opisują to, co Nexus potrafi już dziś. Jeśli czegoś brakuje, załóż konto Nexus Home i sprawdź Nexusa na własnym zadaniu albo napisz do nas."
          />
          {przycisk("mt-8 hidden lg:inline-flex")}
          <p className="mt-6 text-sm text-muted">
            Pomoc:{" "}
            <a href="mailto:support@danaco-nexus.pl" className="odsylacz-w-tekscie">
              support@danaco-nexus.pl
            </a>
          </p>
        </div>
        <div ref={lista} className="min-w-0">
          <div id="lista-pytan" className="space-y-3">
            {pytania.map(({ pytanie, odpowiedz }, indeks) => (
              <details
                key={pytanie}
                name="pytania"
                className={`pytanie ui-ujawnij group rounded-2xl ${!wszystkie && indeks >= PYTAN_OD_RAZU ? "hidden" : ""}`}
                data-widoczny={widoczne ? "true" : "false"}
                style={kaskada(indeks)}
              >
                <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 font-medium md:px-6 md:py-5 [&::-webkit-details-marker]:hidden">
                  <span className="w-7 shrink-0 font-heading text-sm font-semibold text-accent tabular-nums">
                    {String(indeks + 1).padStart(2, "0")}
                  </span>
                  {/* Pod tytułem pierwsze zdanie odpowiedzi – krótki tytuł nie zostawia pustego pasa do znaku „+”,
                      a czytający widzi, czego dotyczy odpowiedź, zanim ją otworzy. */}
                  <span className="min-w-0 flex-1">
                    <span className="block">{pytanie}</span>
                    <span className="mt-1 block truncate text-sm font-normal text-muted group-open:hidden">{zajawka(odpowiedz)}</span>
                  </span>
                  <span className="pytanie-znak grid size-8 shrink-0 place-items-center rounded-full">
                    <PlusIcon size={16} />
                  </span>
                </summary>
                <p className="px-5 pb-5 pl-16 leading-relaxed text-muted md:px-6 md:pr-16 md:pl-[4.25rem]">{odpowiedz}</p>
              </details>
            ))}
          </div>
          {przycisk("mt-6 flex w-full lg:hidden")}
        </div>
      </div>
    </Sekcja>
  );
}

/** „Przyszłość zaczyna się teraz” – zamknięcie strony; przyciski bez zmian (decyzja właściciela). */
export function WezwanieKoncowe({ instaluj }: { instaluj: ReactNode }) {
  const wejscie = useWejscieDoAplikacji();
  const { id, tytul, podtytul, akapit } = WSTEPY_SEKCJI.przyszlosc;
  return (
    <Sekcja id={id} className="landing-tlo">
      {/* Wejście do własnego konta: łuk na żywo zamiast klatki, z klatką pod spodem. */}
      <TloNaZywo nazwa="arc" opcje={{ intensywnosc: 0.8 }} />
      {/* Panel na całą szerokość paska – krawędź i poświata reagują na kursor (`sections-bottom.css`). */}
      <div className="wezwanie-panel relative isolate overflow-hidden rounded-(--radius-2xl) px-6 py-20 text-center md:px-12 md:py-28">
        <ZnakZHaslem />
        <h2 className="font-heading text-4xl leading-tight font-bold tracking-tighter text-balance md:text-6xl">{tytul}</h2>
        <p className={`mx-auto mt-4 max-w-(--container-prose) ${KLASA_PODTYTULU}`}>{podtytul}</p>
        <p className="mx-auto mt-5 max-w-(--container-prose) text-lg text-muted text-pretty">{akapit}</p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {instaluj}
          <a
            href={wejscie.adres}
            className="ui-nacisk group/przycisk inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line-strong px-6 font-medium transition-colors hover:border-accent hover:bg-hover sm:w-auto"
          >
            {wejscie.etykieta}{" "}
            <ArrowRightIcon size={18} className="transition-transform group-hover/przycisk:translate-x-1" />
          </a>
        </div>
        <p className="mt-5 text-sm text-muted">
          <a href={ADRES_ZALOZENIA_KONTA} className="odsylacz-w-tekscie">
            Załóż konto Nexus Home
          </a>{" "}
          i sprawdź Nexusa na własnym zadaniu. Jedno konto otwiera wszystkie aplikacje platformy.
        </p>
      </div>
    </Sekcja>
  );
}

/** Odsyłacze sekcji w pasku strony produktu – z mapy witryny. */
export { SEKCJE_PRODUKTU as SEKCJE_NAWIGACJI } from "../website/map-sites";
import { SEKCJE_PRODUKTU as SEKCJE_NAWIGACJI } from "../website/map-sites";

/** Która sekcja jest teraz czytana – do `aria-current` w nawigacji. */
export function useAktywnaSekcja(): string {
  const [aktywna, setAktywna] = useState("");
  const stan = useRef<Record<string, number>>({});
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const obserwator = new IntersectionObserver(
      (wpisy) => {
        for (const wpis of wpisy) stan.current[wpis.target.id] = wpis.isIntersecting ? wpis.intersectionRatio : 0;
        const najlepsza = Object.entries(stan.current).sort((a, b) => b[1] - a[1])[0];
        setAktywna(najlepsza && najlepsza[1] > 0 ? najlepsza[0] : "");
      },
      { threshold: [0, 0.25, 0.5], rootMargin: "-20% 0px -60% 0px" },
    );
    for (const { id } of SEKCJE_NAWIGACJI) {
      const element = document.getElementById(id);
      if (element) obserwator.observe(element);
    }
    return () => obserwator.disconnect();
  }, []);
  return aktywna;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
