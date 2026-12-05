// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/website/footer.tsx
// Responsibility:   Implements footer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Jedna stopka całej witryny: kolumna marki, cztery kolumny mapy witryny i wiersz prawny
// z przełącznikiem animacji. Wariant `skrocona` (sam wiersz prawny) – logowanie.

import { Logo } from "../components/icons";
import { PASMO } from "../landing/uzyj";
import { Odsylacz as OdsylaczPortalu } from "../portal/ui";
import { SPRZEDAWCA } from "../portal/seller";
import { ruchWyciszonySystemowo, ustawOgraniczonyRuch } from "../preferences";
import { useRenderZPrerenderu } from "../prerender/context";
import { LogotypStrony } from "../prerender/logo";
import { PauseIcon, PlayIcon } from "../components/icons";
import { ArrowRightIcon } from "../shell/icons";
import { ADRES_ZALOZENIA_KONTA } from "../account-home";
import { useReducedMotion } from "../ui/use-reduced-motion";
import { kolumnyStopki, ODSYLACZE_PRAWNE, type Miejsce } from "./map-sites";

/** Zdanie marki w stopce – to samo na każdej stronie. */
export const OPIS_MARKI =
  "Danaco Nexus to osobisty asystent AI w chmurze – do pism, skanów, zdjęć, nagrań i poczty. Mówisz, co ma powstać, a odbierasz gotowy plik. Rozmowy i pliki zostają na Twoim koncie.";

/** Wyciszenie animacji całej witryny – dostępne bez konta i bez zmiany ustawień systemu. */
export function PrzelacznikRuchu() {
  // Napis zależy od ustawień przeglądarki: pierwszy render hydratacji pokazuje stan domyślny
  // (jak HTML z prerenderu), a właściwy – zaraz po niej.
  const zPrerenderu = useRenderZPrerenderu();
  const ograniczony = useReducedMotion() && !zPrerenderu;
  const systemowo = !zPrerenderu && ruchWyciszonySystemowo();
  return (
    <button
      type="button"
      onClick={() => ustawOgraniczonyRuch(!ograniczony)}
      disabled={systemowo}
      className="stopka-odsylacz inline-flex cursor-pointer items-center gap-1.5 pointer-coarse:min-h-11 disabled:cursor-default"
    >
      {ograniczony ? <PlayIcon size={13} aria-hidden="true" /> : <PauseIcon size={13} aria-hidden="true" />}
      {systemowo ? "Animacje wyciszone w systemie" : ograniczony ? "Włącz animacje" : "Wycisz animacje"}
    </button>
  );
}

/** Kolumny mapy witryny – stopka i strona 404 pokazują to samo. */
export function MapaWitryny({
  miejsce,
  naglowek: Naglowek = "h2",
  className = "",
}: {
  miejsce: Miejsce;
  naglowek?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={`grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 lg:gap-x-8 ${className}`}>
      {kolumnyStopki(miejsce).map(({ tytul, pozycje }) => (
        <nav key={tytul} aria-label={tytul}>
          {/* Nagłówek kolumny odróżnia się od odsyłaczy: wersaliki, akcent i kreska. */}
          <Naglowek className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-fg uppercase">
            <span aria-hidden="true" className="h-3.5 w-1 rounded-full bg-accent" />
            {tytul}
          </Naglowek>
          <ul className="mt-5 space-y-3 text-sm text-muted">
            {pozycje.map(({ etykieta, adres }) => (
              <li key={etykieta}>
                <OdsylaczPortalu adres={adres} className="stopka-odsylacz inline-flex items-center pb-0.5 pointer-coarse:min-h-11">
                  {etykieta}
                </OdsylaczPortalu>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
  );
}

/** Wiersz prawny: znak, nazwa spółki, dokumenty, przełącznik animacji i adres kontaktowy. */
function WierszPrawny() {
  return (
    <div className="flex flex-col items-center gap-3 border-t border-line pt-6 text-sm text-subtle sm:flex-row sm:flex-wrap">
      <Logo size={20} />
      <span suppressHydrationWarning>
        © {new Date().getFullYear()} {SPRZEDAWCA.nazwa}
      </span>
      <nav aria-label="Dokumenty" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:ml-auto">
        {ODSYLACZE_PRAWNE.map(({ etykieta, adres }) => (
          <OdsylaczPortalu key={adres} adres={adres} className="stopka-odsylacz inline-flex items-center pointer-coarse:min-h-11">
            {etykieta}
          </OdsylaczPortalu>
        ))}
      </nav>
      <PrzelacznikRuchu />
      <span>
        Kontakt:{" "}
        <a href={`mailto:${SPRZEDAWCA.poczta}`} className="stopka-odsylacz inline-flex items-center pointer-coarse:min-h-11">
          {SPRZEDAWCA.poczta}
        </a>
      </span>
    </div>
  );
}

export function Stopka({ miejsce = "produkt", skrocona = false }: { miejsce?: Miejsce; skrocona?: boolean }) {
  if (skrocona) {
    return (
      <footer className="safe-bottom pb-8">
        <div className={PASMO}>
          <WierszPrawny />
        </div>
      </footer>
    );
  }
  return (
    <footer className="safe-bottom border-t border-line pt-16 pb-10 md:pt-20">
      <div className={`${PASMO} grid gap-x-6 gap-y-10 lg:grid-cols-[1.7fr_4fr] lg:gap-x-8`}>
        <div>
          <LogotypStrony height={26} />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">{OPIS_MARKI}</p>
          <a
            href={ADRES_ZALOZENIA_KONTA}
            className="ui-nacisk group/przycisk mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-accent/45 px-4 text-sm font-medium transition-colors hover:border-transparent hover:bg-accent-fill hover:text-on-accent"
          >
            Załóż konto
            <ArrowRightIcon size={15} className="transition-transform group-hover/przycisk:translate-x-1" />
          </a>
        </div>
        <MapaWitryny miejsce={miejsce} />
      </div>
      {/* Kreska idzie po krawędzi treści, nie po krawędzi pasma. */}
      <div className={`${PASMO} mt-14`}>
        <WierszPrawny />
      </div>
    </footer>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
