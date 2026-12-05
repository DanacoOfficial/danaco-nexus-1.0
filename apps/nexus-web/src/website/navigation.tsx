// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/navigation.tsx
// Responsibility:   Implements navigation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Jeden pasek nawigacji całej witryny: strona produktu, portal i logowanie.
//
// Stały u góry, 64 px. Nad pierwszym ekranem strony produktu przezroczysty, po przewinięciu
// szklany; na pozostałych stronach szklany od pierwszej klatki (także w prerenderze).
// Po prawej zawsze te same wejścia: logowanie kontem Nexus Home i „Pobierz Nexus”.

import { useEffect, useRef, useState } from "react";
import { Mark } from "../components/icons";
import { PrzyciskInstalacji } from "../landing/install-section";
import { PASMO, useWejscieDoAplikacji } from "../landing/uzyj";
import { Odsylacz as OdsylaczPortalu } from "../portal/ui";
import { LogotypStrony } from "../prerender/logo";
import { ADRES_ZALOZENIA_KONTA } from "../account-home";
import { kotwica, MATERIALY, type Miejsce, type Odsylacz } from "./map-sites";
import "./website.css";

export interface NawigacjaProps {
  miejsce: Miejsce;
  /** Odsyłacze środka paska (sekcje strony produktu albo strony portalu). */
  odsylacze: Odsylacz[];
  /** Czy odsyłacz wskazuje bieżące miejsce – do `aria-current`. */
  biezacy?: (adres: string) => boolean;
  /** Dokąd prowadzi logo. */
  adresLogo: string;
  /** Rozwijane „Materiały” w pasku (portal). */
  materialy?: boolean;
  /** Bez odsyłaczy środka i menu (logowanie). */
  prosty?: boolean;
}

const POZYCJA_MENU =
  "flex h-11 items-center rounded-xl px-3 text-base text-muted transition-colors hover:bg-raised hover:text-fg aria-[current]:bg-raised aria-[current]:text-fg";

/** Zamyka rozwinięcie klawiszem Escape i kliknięciem poza nim. */
function useZamykanie(otwarte: boolean, zamknij: () => void, obszar: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!otwarte) return;
    const klawisz = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === "Escape") zamknij();
    };
    const klik = (zdarzenie: MouseEvent) => {
      if (obszar.current && !obszar.current.contains(zdarzenie.target as Node)) zamknij();
    };
    window.addEventListener("keydown", klawisz);
    window.addEventListener("mousedown", klik);
    return () => {
      window.removeEventListener("keydown", klawisz);
      window.removeEventListener("mousedown", klik);
    };
  }, [otwarte, zamknij, obszar]);
}

/** „Materiały” w pasku: dokumentacja, blog, centrum wiedzy i wyszukiwarka pod jednym przyciskiem. */
function RozwijaneMaterialy({ biezacy }: { biezacy?: (adres: string) => boolean }) {
  const [otwarte, setOtwarte] = useState(false);
  const obszar = useRef<HTMLDivElement>(null);
  useZamykanie(otwarte, () => setOtwarte(false), obszar);
  const aktywne = MATERIALY.some(({ adres }) => biezacy?.(adres));
  return (
    <div ref={obszar} className="relative">
      <button
        type="button"
        aria-expanded={otwarte}
        aria-controls="pasek-materialy"
        aria-current={aktywne ? "true" : undefined}
        onClick={() => setOtwarte((stan) => !stan)}
        className="pasek-zakladka gap-1 px-1.5 xl:px-2"
      >
        Materiały
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path d={otwarte ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
        </svg>
      </button>
      {otwarte && (
        <ul
          id="pasek-materialy"
          className="ui-wejscie absolute top-11 left-0 z-(--z-sticky) w-56 rounded-2xl border border-line bg-app/95 p-2 shadow-floating backdrop-blur-xl"
        >
          {MATERIALY.map(({ etykieta, adres }) => (
            <li key={adres}>
              <OdsylaczPortalu
                adres={adres}
                onClick={() => setOtwarte(false)}
                aria-current={biezacy?.(adres) ? "page" : undefined}
                className={`${POZYCJA_MENU} text-sm`}
              >
                {etykieta}
              </OdsylaczPortalu>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Menu na telefonie: cała nawigacja paska w rozwijanym panelu, poniżej `lg`. */
export function MenuMobilne({
  odsylacze,
  biezacy,
  materialy = false,
  miejsce = "produkt",
}: {
  odsylacze: Odsylacz[];
  biezacy?: (adres: string) => boolean;
  materialy?: boolean;
  miejsce?: Miejsce;
}) {
  const [otwarte, setOtwarte] = useState(false);
  const wejscie = useWejscieDoAplikacji();
  const obszar = useRef<HTMLDivElement>(null);
  useZamykanie(otwarte, () => setOtwarte(false), obszar);
  const pozycje = materialy ? [...odsylacze, ...MATERIALY] : odsylacze;
  return (
    <div ref={obszar} className="lg:hidden">
      <button
        type="button"
        onClick={() => setOtwarte((stan) => !stan)}
        aria-expanded={otwarte}
        aria-controls="menu-strony"
        aria-label={otwarte ? "Zamknij menu" : "Otwórz menu"}
        className="grid size-11 place-items-center rounded-full text-muted transition-colors hover:bg-raised hover:text-fg"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true">
          {otwarte ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {otwarte && (
        <div
          id="menu-strony"
          className="safe-top fixed inset-x-0 top-16 z-(--z-sticky) max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-app/95 px-4 pb-6 backdrop-blur-xl"
        >
          <nav className="flex flex-col gap-0.5 pt-2" aria-label={miejsce === "produkt" ? "Sekcje strony" : "Strony portalu"}>
            {pozycje.map(({ etykieta, adres }) => (
              <OdsylaczPortalu
                key={adres}
                adres={adres}
                onClick={() => setOtwarte(false)}
                aria-current={biezacy?.(adres) ? "true" : undefined}
                className={POZYCJA_MENU}
              >
                {etykieta}
              </OdsylaczPortalu>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            <a
              href={wejscie.adres}
              className="flex h-11 items-center justify-center rounded-full text-sm font-medium text-muted transition-colors hover:text-fg"
            >
              {wejscie.etykieta}
            </a>
            <a
              href={ADRES_ZALOZENIA_KONTA}
              className="flex h-11 items-center justify-center rounded-full text-sm font-medium text-muted transition-colors hover:text-fg"
            >
              Załóż konto
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export function Nawigacja({ miejsce, odsylacze, biezacy, adresLogo, materialy = false, prosty = false }: NawigacjaProps) {
  const naProdukcie = miejsce === "produkt";
  const [szklo, setSzklo] = useState(!naProdukcie);
  const wejscie = useWejscieDoAplikacji();
  useEffect(() => {
    if (!naProdukcie) return;
    const przewin = () => setSzklo(window.scrollY > 24);
    przewin();
    window.addEventListener("scroll", przewin, { passive: true });
    return () => window.removeEventListener("scroll", przewin);
  }, [naProdukcie]);
  return (
    <header
      data-pasek-witryny
      className={`safe-top fixed inset-x-0 top-0 z-(--z-sticky) transition-colors duration-(--duration-base) ${
        szklo ? "border-b border-line bg-app/90 backdrop-blur-xl" : "border-b border-transparent"
      }`}
    >
      <div className={`${PASMO} flex h-16 items-center gap-4 xl:gap-6`}>
        <OdsylaczPortalu adres={adresLogo} className="flex items-center" aria-label="Danaco Nexus – strona główna">
          {/* Na telefonie sam znak – logotyp z napisem zepchnąłby akcje do drugiego wiersza. */}
          <Mark size={24} className="hidden max-sm:block" />
          <LogotypStrony height={24} className="max-sm:hidden" />
        </OdsylaczPortalu>
        {!prosty && (
          <nav
            className="hidden items-center text-sm lg:flex xl:gap-0.5"
            aria-label={naProdukcie ? "Sekcje strony" : "Strony portalu"}
          >
            {odsylacze.map(({ etykieta, adres }) => (
              <OdsylaczPortalu
                key={adres}
                adres={adres}
                aria-current={biezacy?.(adres) ? (naProdukcie ? "true" : "page") : undefined}
                className="pasek-zakladka px-1.5 xl:px-2"
              >
                {etykieta}
              </OdsylaczPortalu>
            ))}
            {materialy && <RozwijaneMaterialy biezacy={biezacy} />}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          <a href={wejscie.adres} className="pasek-zakladka hidden px-3 font-medium sm:inline-flex xl:px-4">
            {wejscie.etykieta}
          </a>
          <PrzyciskInstalacji rozmiar="maly" adres={kotwica("instalacja", miejsce)} />
          {!prosty && <MenuMobilne odsylacze={odsylacze} biezacy={biezacy} materialy={materialy} miejsce={miejsce} />}
        </div>
      </div>
    </header>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
