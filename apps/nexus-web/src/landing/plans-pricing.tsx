// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/plans-pricing.tsx
// Responsibility:   Implements plans-pricing.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karty planów w sekcji cennika strony produktu.
//
// Plany, kwoty, zawartość i dostępność zakupu biorą się wyłącznie z cennika Nexus Home
// (`landing/prices.ts`): strona nie wpisuje własnych nazw, cen ani limitów. Ceny są netto
// (decyzja właściciela 10.10.2026).

import { useId, type CSSProperties, type PointerEvent } from "react";

import { CheckIcon, ChevronIcon, SparkIcon } from "../components/icons";
import { ArrowRightIcon } from "../shell/icons";
import {
  cenaPlanu,
  kwota,
  opisNetto,
  opisPrzestrzeni,
  opisZakresuPracy,
  znanyLimitMb,
  type CennikPubliczny,
  type PlanInfo,
} from "../payments/api";
import { kaskada } from "../motion";
import { obietnicaPrzelicznika, wierszePrzelicznika } from "./converter";
import "./sections-bottom.css";

/** Plan wyróżniony na stronie: dla osób pracujących z Nexusem codziennie. */
export const PLAN_POLECANY = "professional";

/** Nazwy aplikacji platformy w zawartości planu. */
const NAZWY_APLIKACJI: Record<string, string> = {
  nexus: "Nexus",
  "nexus-one": "Nexus One",
  "nexus-mail": "Nexus Mail",
};

/** Światło pod kursorem: karta dostaje położenie wskaźnika jako zmienne CSS (`sections-bottom.css`). */
function sledzKursor(zdarzenie: PointerEvent<HTMLElement>) {
  const karta = zdarzenie.currentTarget;
  const obrys = karta.getBoundingClientRect();
  karta.style.setProperty("--kursor-x", `${zdarzenie.clientX - obrys.left}px`);
  karta.style.setProperty("--kursor-y", `${zdarzenie.clientY - obrys.top}px`);
}

/** Znak planu: osoba, a dla planów z wielokrotnym zakresem asystenta — osoba z błyskiem pracy. */
function IkonaPlanu({ wielokrotny }: { wielokrotny: boolean }) {
  const wspolne = {
    width: 26,
    height: 26,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (wielokrotny) {
    return (
      <svg {...wspolne}>
        <circle cx="10" cy="8" r="3.4" />
        <path d="M3.5 19.5c.7-3.4 3.2-5.4 6.5-5.4 1.2 0 2.3.3 3.2.8" />
        <path d="M18.5 12.5l-2.6 3.8h3.2l-2.6 3.9" />
      </svg>
    );
  }
  return (
    <svg {...wspolne}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 19.5c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6" />
    </svg>
  );
}

/** Barwa kafla z ikoną — kolejne plany w kolejnych odcieniach marki. */
const BARWY_PLANOW = [
  "var(--color-brand-sky)",
  "var(--color-brand-apricot)",
  "var(--color-brand-rose)",
  "var(--color-brand-iris)",
  "var(--color-brand-sky)",
];

/** Plany płatne stoją w jednym rzędzie kart; plan bezpłatny ma wiersz pod nimi, żeby rząd nie łamał się na dwa. */
export function podzielPlany(plany: PlanInfo[]): { platne: PlanInfo[]; bezplatne: PlanInfo[] } {
  return { platne: plany.filter((plan) => !plan.bezplatny), bezplatne: plany.filter((plan) => plan.bezplatny) };
}

/** Co dokładnie obejmuje plan: asystent i krotność pracy, miejsce, plik i aplikacje — wszystko z cennika. */
export function szczegolyPlanu(plan: PlanInfo): string {
  const czesci = [opisZakresuPracy(plan)];
  if (znanyLimitMb(plan.przestrzen_mb)) czesci.push(`${opisPrzestrzeni(plan.przestrzen_mb)} na pliki`);
  if (znanyLimitMb(plan.limity?.plik_mb)) czesci.push(`plik do ${opisPrzestrzeni(plan.limity.plik_mb)}`);
  return czesci.join(" · ");
}

export function KartaPlanu({
  plan,
  waluta,
  sprzedaz,
  adres,
  indeks,
  widoczne,
}: {
  plan: PlanInfo;
  waluta: string | undefined;
  sprzedaz: boolean;
  adres: string;
  indeks: number;
  /** Ile kart stoi w siatce — niepełny ostatni rząd jest wyśrodkowany. */
  widoczne: boolean;
}) {
  const polecany = plan.kod === PLAN_POLECANY;
  const doKupienia = plan.bezplatny || (sprzedaz && Boolean(plan.do_kupienia?.miesiac));
  const znacznik = plan.znacznik || (doKupienia ? "Dostępny" : "Wkrótce");
  const etykieta = plan.bezplatny ? "Załóż konto" : `Wybierz plan ${plan.nazwa}`;
  const cena = cenaPlanu(plan, "miesiac") ?? 0;
  const aplikacje = (plan.aplikacje ?? []).map((kod) => NAZWY_APLIKACJI[kod] ?? kod);

  return (
    <div
      className={`ui-ujawnij relative ${polecany ? "z-10 lg:-my-5" : ""}`}
      data-widoczny={widoczne ? "true" : "false"}
      style={kaskada(polecany ? 0 : indeks + 1)}
    >
      {polecany && <div aria-hidden="true" className="plan-poswiata" />}
      <article
        onPointerMove={sledzKursor}
        className={`landing-karta karta-planu group/karta flex h-full flex-col p-7 md:p-8 ${
          polecany ? "karta-planu--polecana lg:py-12" : ""
        }`}
        style={{ "--barwa-planu": BARWY_PLANOW[indeks % BARWY_PLANOW.length] } as CSSProperties}
      >
        {polecany && (
          <p className="plan-znacznik-polecany absolute -top-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold whitespace-nowrap text-white">
            <span className="plan-znacznik-iskra inline-flex" aria-hidden="true">
              <SparkIcon size={13} />
            </span>
            Polecany
          </p>
        )}
        <div className="flex items-start justify-between gap-4">
          <span className="plan-ikona grid size-12 shrink-0 place-items-center rounded-2xl">
            <IkonaPlanu wielokrotny={plan.krotnosc_agenta > 1} />
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              doKupienia ? "bg-success-soft text-success" : "bg-hover text-muted"
            }`}
          >
            {znacznik}
          </span>
        </div>
        <h3 className="mt-5 font-heading text-2xl font-bold tracking-tight">{plan.nazwa}</h3>
        <p className="mt-2 min-h-[4.5em] text-sm leading-relaxed text-muted">{plan.opis}</p>

        {/* Cena: kwota netto, pod nią dopisek o VAT. */}
        <div className="mt-6 border-t border-line pt-6">
          {plan.bezplatny || cena > 0 ? (
            <>
              <p className="flex items-baseline gap-2">
                <span className="font-heading text-4xl font-bold tracking-tighter tabular-nums xl:text-5xl">{kwota(cena, waluta)}</span>
                <span className="text-sm text-muted">/ mies.</span>
              </p>
              <p className="mt-2 text-sm text-muted">{plan.bezplatny ? "Plan bezpłatny" : opisNetto(plan)}</p>
            </>
          ) : (
            // Cennik bez kwoty — zamiast liczby wpisanej na sztywno odsyłacz do pełnego cennika.
            <a href="/portal/cennik" className="odsylacz-w-tekscie font-heading text-xl font-bold tracking-tight">
              Cena w pełnym cenniku
            </a>
          )}
        </div>

        <ul className="mt-6 flex-1 space-y-3 text-sm">
          {plan.zawartosc.map((pozycja) => (
            <li key={pozycja} className="flex gap-2.5">
              <span className="plan-haczyk mt-0.5 grid size-5 shrink-0 place-items-center rounded-full">
                <CheckIcon size={12} />
              </span>
              <span>{pozycja}</span>
            </li>
          ))}
        </ul>

        <details className="group mt-6 border-t border-line pt-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
            Co dokładnie obejmuje
            <ChevronIcon size={15} className="transition-transform group-open:rotate-180" />
          </summary>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {aplikacje.map((nazwa) => (
              <li key={nazwa} className="flex gap-2.5">
                <CheckIcon size={15} className="mt-0.5 shrink-0 text-accent/70" />
                <span>{nazwa}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-subtle">{szczegolyPlanu(plan)}</p>
        </details>

        <a
          href={adres}
          aria-label={etykieta}
          className={`ui-nacisk group/przycisk mt-7 inline-flex h-12 items-center whitespace-nowrap justify-center gap-2 rounded-full px-5 font-medium transition-[background-color,color,border-color,box-shadow] duration-(--duration-base) ${
            polecany
              ? "bg-accent-fill text-on-accent shadow-(--shadow-glow-ai) hover:bg-accent-fill-hover"
              : doKupienia
                ? "border border-accent/45 text-fg hover:border-transparent hover:bg-accent-fill hover:text-on-accent"
                : "border border-line-strong hover:bg-hover"
          }`}
        >
          {/* W rzędzie czterech kart pełna nazwa planu łamała przycisk na dwa wiersze; nazwa stoi w nagłówku karty. */}
          {plan.bezplatny ? etykieta : "Wybierz plan"}
          <ArrowRightIcon size={17} className="transition-transform duration-(--duration-base) group-hover/przycisk:translate-x-1" />
        </a>
      </article>
    </div>
  );
}

/** Przelicznik jako obietnica: ile więcej pracy daje wyższy plan i przedłużenie dostępu — liczby z cennika Home. */
export function PrzelicznikZakresu({ cennik, className = "" }: { cennik: CennikPubliczny | null; className?: string }) {
  const tytul = useId();
  const wiersze = wierszePrzelicznika(cennik);
  if (wiersze.length < 2) return null;
  return (
    <section aria-labelledby={tytul} className={className}>
      <h3 id={tytul} className="font-heading text-2xl leading-tight font-bold tracking-tight text-balance md:text-3xl">
        Więcej pracy za każdą złotówkę
      </h3>
      <p className="mt-3 max-w-prose leading-relaxed text-muted text-pretty">{obietnicaPrzelicznika(cennik)}</p>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {wiersze.map((wiersz) => (
          <div key={wiersz.klucz} className="landing-karta p-5">
            <dt className="text-sm text-muted">{wiersz.podpis}</dt>
            <dd className="mt-1 font-heading text-xl font-bold tabular-nums">{wiersz.cena}</dd>
            <dd className="mt-2 text-sm leading-relaxed">{wiersz.zakres}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
