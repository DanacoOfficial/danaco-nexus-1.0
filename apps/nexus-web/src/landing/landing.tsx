// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/landing.tsx
// Responsibility:   Implements landing.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Publiczna strona produktu Danaco Nexus (dla odwiedzającego bez sesji).
// Treść, układ i ruch: landing/LANDING_PAGE_SPEC.md. Wartości wizualne: design-tokens.

import { Fragment, useRef } from "react";
import { CheckIcon } from "../components/icons";
import { useReducedMotion } from "../ui/use-reduced-motion";
import { useSamaAktualizacja } from "../pwa";
import { GlobeIcon, PhoneIcon } from "../shell/icons";
import { ScenaHero } from "./scene-hero";
import { GLOWNY, InstallSection, PrzyciskInstalacji } from "./install-section";
import {
  WezwanieKoncowe,
  SEKCJE_NAWIGACJI,
  SekcjaCennik,
  SekcjaFilmy,
  SekcjaFunkcje,
  SekcjaKroki,
  SekcjaPrywatnosc,
  SekcjaPytania,
  SekcjaRoznice,
  SekcjaRuch,
  SekcjaZaufanie,
  useAktywnaSekcja,
} from "./sections";
import { SekcjaNarzedzi } from "./section-tools";
import { SekcjaPolecen } from "./section-commands";
import { HeroWarianty } from "./hero-variants";
import { HERO_MARKA, HERO_ODZNAKI } from "./content";
import { pytaniaZCenami, useCennikPubliczny } from "./prices";
import { PASMO, useWejscieDoAplikacji } from "./uzyj";
import { PasSwitu, TloNaZywo, useOtwarcie, useWidocznosc } from "../motion";
import { useTypografia } from "../typography";
import { MenuMobilne as MenuWitryny, Nawigacja as NawigacjaWitryny, Stopka as StopkaWitryny } from "../website";
import "./wstep.css";

export { ODSYLACZE_PRAWNE } from "../website";

/** Opóźnienie wejścia liczone w krokach tokenu `--stagger-step` (żadnych wartości czasu w kodzie). */
function opoznienieKroku(kroki: number): string {
  return `calc(var(--krok-wejscia, var(--stagger-step)) * ${kroki})`;
}

/** Nagłówek wchodzący słowo po słowie – kaskada co jeden krok (LANDING_PAGE_SPEC, rozdz. 7.2). */
function Kaskada({ tekst, krok, className = "" }: { tekst: string; krok: number; className?: string }) {
  const slowa = tekst.split(" ");
  return (
    <>
      {slowa.map((slowo, indeks) => (
        // Odstęp stoi poza maską – `overflow: hidden` zjadłby spację na końcu słowa.
        <Fragment key={`${slowo}-${indeks}`}>
          <span className="maska-slowa">
            <span
              className={`wejscie-slowo ${className}`}
              style={
                {
                  "--opoznienie": opoznienieKroku(krok + indeks),
                } as React.CSSProperties
              }
            >
              {slowo}
            </span>
          </span>
          {indeks < slowa.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}

/** Łuk znaku w skali hero: rysuje się przy wejściu, punkt opada i oddycha. */
function LukHero() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto w-full max-w-5xl">
      {/* Cel przelotu ekranu ładowania: łuk znaku dolatuje dokładnie w ten łuk i przestaje
        być znakiem, a staje się łukiem nagłówka. Znacznik jest osobnym, pustym prostokątem,
        bo skrypt planszy mierzy prostokąt znacznika, a prostokąt <svg> jest szerszy niż
        łuk w środku (łuk zajmuje 40…360 z 400 jednostek kadru) i przelot kończyłby się
        łukiem o kilkanaście procent za szerokim. Skrypt planszy rysuje łuk kołowy, więc
        prostokąt opisuje koło tego łuku w kadrze 400 × 260: środek 200, promień 160
        (wierzchołek na 40, podstawy na 40 i 360), podstawa 260. */}
      <div
        data-dn-luk
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{ left: "10%", width: "80%", top: "15.385%", height: "84.615%" }}
      />
      <svg className="pointer-events-none block w-full opacity-70" viewBox="0 0 400 260" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="hero-aurora" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-brand-apricot)" />
            <stop offset="0.38" stopColor="var(--color-brand-rose)" />
            <stop offset="0.72" stopColor="var(--color-brand-iris)" />
            <stop offset="1" stopColor="var(--color-brand-sky)" />
          </linearGradient>
          <mask id="hero-wygaszenie">
            <rect width="400" height="260" fill="url(#hero-zanik)" />
          </mask>
          <linearGradient id="hero-zanik" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="white" />
            <stop offset="1" stopColor="black" />
          </linearGradient>
        </defs>
        <g mask="url(#hero-wygaszenie)">
          <path
            className="luk-rysuje"
            d="M40 260V150a160 110 0 0 1 320 0v110"
            stroke="url(#hero-aurora)"
            strokeWidth="1.6"
            strokeLinecap="round"
            pathLength={1}
            style={{ strokeDasharray: 1 }}
          />
        </g>
        <circle className="punkt-opada" cx="200" cy="40" r="5" fill="url(#hero-aurora)" />
      </svg>
    </div>
  );
}

/** Dane strukturalne pytań i odpowiedzi (schema.org FAQPage) – LANDING_PAGE_SPEC, rozdz. 13. */
export function DanePytan() {
  // Odpowiedź o cenie z kwotami z cennika serwera (`landing/prices.ts`) – te dane czytają
  // wyszukiwarki i asystenci AI, więc nie mogą mówić o cenach inaczej niż kasa.
  const pytania = pytaniaZCenami(useCennikPubliczny());
  const dane = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pytania.map(({ pytanie, odpowiedz }) => ({
      "@type": "Question",
      name: pytanie,
      acceptedAnswer: { "@type": "Answer", text: odpowiedz },
    })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dane).replace(/</g, "\\u003c") }} />;
}

/** Odsyłacze paska strony produktu: kotwice sekcji. */
const ODSYLACZE_PASKA = SEKCJE_NAWIGACJI.map(({ id, etykieta }) => ({ etykieta, adres: `#${id}` }));

/** Menu na telefon strony produktu – wspólne menu witryny z kotwicami sekcji. */
export function MenuMobilne({ aktywna }: { aktywna: string }) {
  return <MenuWitryny odsylacze={ODSYLACZE_PASKA} biezacy={(adres) => adres === `#${aktywna}`} />;
}

/** Pasek strony produktu: wspólny pasek witryny, przezroczysty nad hero. */
function Nawigacja() {
  const aktywna = useAktywnaSekcja();
  return (
    <NawigacjaWitryny
      miejsce="produkt"
      odsylacze={ODSYLACZE_PASKA}
      biezacy={(adres) => adres === `#${aktywna}`}
      adresLogo="#top"
    />
  );
}

/** Stopka strony produktu – ta sama co w całej witrynie. */
export function Stopka() {
  return <StopkaWitryny miejsce="produkt" />;
}

/** Ikony odznak pierwszego ekranu, w kolejności `HERO_ODZNAKI`. */
const IKONY_ODZNAK = [CheckIcon, GlobeIcon, PhoneIcon];

/** Odznaki pod przyciskami; odznaka z adresem jest odsyłaczem, wyglądem taka jak pozostałe. */
function OdznakiHero() {
  return (
    <ul className="mx-auto flex max-w-[45rem] flex-wrap justify-center gap-2" aria-label="W skrócie">
      {HERO_ODZNAKI.map(({ etykieta, adres }, indeks) => {
        const Ikona = IKONY_ODZNAK[indeks % IKONY_ODZNAK.length];
        const ikona = <Ikona size={14} className="shrink-0 opacity-80" aria-hidden="true" />;
        return (
          <li key={etykieta} className="flex">
            {adres ? (
              <a href={adres} className="hero-odznaka">
                {ikona}
                {etykieta}
              </a>
            ) : (
              <span className="hero-odznaka">
                {ikona}
                {etykieta}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Hero() {
  const wejscie = useWejscieDoAplikacji();
  // Ruch ozdobny hero (oddech punktu, płótno Aurory) stoi, gdy sekcja zejdzie z ekranu.
  const [sekcja, widoczna] = useWidocznosc<HTMLElement>({
    margines: "200px",
    ciagla: true,
  });
  return (
    <section
      id="top"
      ref={sekcja}
      data-widoczny={widoczna ? "true" : "false"}
      className="landing-tlo hero-tlo hero-wejscie relative pt-36 pb-16 md:pt-52 md:pb-20"
    >
      {/* Zorza gra pełnym światłem; kontrast tekstu trzyma własna poświata kolumny treści
          (`.hero-tresc`), a nie przygaszanie całego tła – ściemniony ekran psułby pierwsze wrażenie. */}
      <TloNaZywo nazwa="aurora" hero opcje={{ maska: "obie", intensywnosc: 0.9, wstega: 0.75 }} />
      <LukHero />
      <div className={`${PASMO} hero-tresc text-center`}>
        <h1 className="font-heading text-[clamp(6rem,19vw,20rem)] leading-[0.9] font-bold tracking-tighter">
          <Kaskada tekst={HERO_MARKA} krok={1} className="aurora-tekst" />
        </h1>
        <HeroWarianty style={{ "--opoznienie": opoznienieKroku(2) } as React.CSSProperties} />
        <div
          className="wejscie mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row"
          style={{ "--opoznienie": opoznienieKroku(3) } as React.CSSProperties}
        >
          {/* Dwie osobne drogi: Nexus działa od razu w przeglądarce („Otwórz Nexusa”, bez instalacji),
              a „Pobierz” instaluje go jako aplikację. Logowanie zostaje w pasku nawigacji. */}
          <a href={wejscie.adres} className={`${GLOWNY} h-12 w-full px-6 sm:w-auto`}>
            Otwórz Nexusa
          </a>
          <PrzyciskInstalacji nazwa="Pobierz" drugorzedny />
        </div>
        <div className="wejscie mt-6" style={{ "--opoznienie": opoznienieKroku(4) } as React.CSSProperties}>
          <OdznakiHero />
        </div>
      </div>
      <div className={`${PASMO} wejscie mt-16 md:mt-24`} style={{ "--opoznienie": opoznienieKroku(5) } as React.CSSProperties}>
        <ScenaHero />
      </div>
    </section>
  );
}

export function Landing() {
  // Wejście strony czeka na planszę otwarcia (ekran ładowania marki). Stan ustalamy przy
  // pierwszym rysowaniu, bo później byłoby za późno – kaskada nagłówka ruszyłaby pod zasłoną.
  const otwarcieTrwa = useOtwarcie();
  const ograniczony = useReducedMotion();
  useSamaAktualizacja();
  // Twarde spacje po jednoliterowych wyrazach w całej stronie (`typography.ts`).
  const strona = useRef<HTMLDivElement>(null);
  useTypografia(strona);
  return (
    <div
      ref={strona}
      className="landing min-h-full overflow-x-hidden bg-app text-fg"
      data-otwarcie={otwarcieTrwa ? "gra" : "po"}
    >
      <a
        href="#tresc"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-(--z-toast) focus:rounded-md focus:bg-accent-fill focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Przejdź do treści
      </a>
      <DanePytan />
      <Nawigacja />
      {/* Zmiana wyciszenia rysuje treść od nowa: pokazy czytają ustawienie przy starcie, a tak
          każdy z nich od razu staje (albo rusza) zgodnie z przełącznikiem. */}
      <main id="tresc" key={ograniczony ? "bez-ruchu" : "z-ruchem"}>
        <Hero />
        {/* Dziesięć sekcji opowieści w kolejności `KOLEJNOSC_SEKCJI` (tresc.ts); między 9 a 10
            stoją prywatność, instalacja, zaufanie, cennik i pytania. */}
        <SekcjaPolecen />
        <SekcjaFunkcje sekcja="praca" />
        <SekcjaFunkcje sekcja="zycie" />
        <SekcjaFunkcje sekcja="tworczosc" />
        <SekcjaNarzedzi />
        <SekcjaRuch />
        <SekcjaRoznice />
        <SekcjaFilmy />
        <SekcjaKroki />
        {/* Świt prowadzi z dnia w noc prywatności – kolory obu sekcji, wschód sprzężony z przewijaniem. */}
        <PasSwitu barwa="chlodny" od="var(--app)" do="var(--app)" />
        <SekcjaPrywatnosc />
        <InstallSection />
        <SekcjaZaufanie />
        <SekcjaCennik />
        <SekcjaPytania />
        <WezwanieKoncowe instaluj={<PrzyciskInstalacji />} />
      </main>
      <Stopka />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
