// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/portal.tsx
// Responsibility:   Implements portal.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Portal produktowy danaco-nexus.pl: nawigacja, trasowanie /portal/… i leniwe ładowanie stron.
//
// Portal działa bez logowania; konta klientów prowadzi Nexus Home. Pasek i stopka są wspólne
// z całą witryną (`website/`). Aplikacja użytkownika (rozmowy, moduły) pozostaje pod adresami / oraz /m/…

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PASMO } from "../ui/band";
import { SCIEZKA } from "../shell/route";
import { portalApi, type StanPortalu } from "./api";
import { jestOknemAplikacji, useSamaAktualizacja } from "../pwa";
import { czyAktywna, czyPortal, parsujTrase, PREFIKS, rodzajTresci, type PortalTrasa } from "./routes";
import { WSTEP_BLOGA, WSTEP_WIEDZY } from "./pages/intros";
import { DostawcaNawigacji, Ladowanie, useNawigacja } from "./ui";
import { MapaWitryny, Nawigacja, Stopka, STRONY_PORTALU } from "../website";
import { NieZnalezionoStrony } from "./not-found";
import { useTypografia } from "../typography";
import { useReducedMotion } from "../ui/use-reduced-motion";
import { useAdresPrerenderu, useRenderZPrerenderu } from "../prerender/context";

const Glowna = lazy(() => import("./pages/home").then((m) => ({ default: m.Glowna })));
const Oferta = lazy(() => import("./pages/offer").then((m) => ({ default: m.Oferta })));
const Funkcje = lazy(() => import("./pages/features").then((m) => ({ default: m.Funkcje })));
const Narzedzia = lazy(() => import("./pages/tools").then((m) => ({ default: m.Narzedzia })));
const Zastosowania = lazy(() => import("./pages/uses").then((m) => ({ default: m.Zastosowania })));
const Cennik = lazy(() => import("./pages/pricing").then((m) => ({ default: m.Cennik })));
const Dokumentacja = lazy(() => import("./pages/documentation").then((m) => ({ default: m.Dokumentacja })));
const ListaWpisow = lazy(() => import("./pages/list-entries").then((m) => ({ default: m.ListaWpisow })));
const Wpis = lazy(() => import("./pages/entry").then((m) => ({ default: m.Wpis })));
const Szukaj = lazy(() => import("./pages/search").then((m) => ({ default: m.Szukaj })));
const PanelAdministratora = lazy(() =>
  import("./pages/panel-admin").then((m) => ({ default: m.PanelAdministratora })),
);

/**
 * Adres odnośnika „Strona produktu”: w przeglądarce to „/” (adres kanoniczny, do którego
 * prowadzą też odnośniki z artykułów), a w oknie aplikacji – „/start”, bo tam „/” jest
 * startem aplikacji, nie stroną. Bez `navigator` (budowanie po stronie serwera) – „/”.
 */
export function adresStronyProduktu(userAgent: string | null = typeof navigator === "undefined" ? null : navigator.userAgent): string {
  return userAgent !== null && jestOknemAplikacji(userAgent) ? SCIEZKA.stronaProduktu : "/";
}

/**
 * Adres „Strona produktu” ustalany po zamontowaniu: pierwszy render (także prerender strony
 * po stronie serwera) daje „/”, więc hydratacja nie trafia na inny `href` w oknie aplikacji.
 */
function useAdresStronyProduktu(): string {
  const [adres, setAdres] = useState("/");
  useEffect(() => setAdres(adresStronyProduktu()), []);
  return adres;
}

interface Adres {
  pathname: string;
  search: string;
}

const biezacyAdres = (): Adres => ({
  pathname: window.location.pathname,
  search: window.location.search,
});

/** Adres pierwszego rysunku: na serwerze ten, dla którego powstaje strona; w przeglądarce bieżący. */
const adresPoczatkowy = (adresPrerenderu: string | null): Adres =>
  typeof window === "undefined"
    ? { pathname: adresPrerenderu ?? PREFIKS, search: "" }
    : biezacyAdres();

function Nieznana({ adres }: { adres: string }) {
  const nawiguj = useNawigacja();
  return (
    <NieZnalezionoStrony adres={adres} nawiguj={nawiguj}>
      <div className="mt-12 border-t border-line pt-8">
        <h2 className="font-heading text-xl font-semibold text-fg">Spis witryny</h2>
        <MapaWitryny miejsce="portal" naglowek="h3" className="mt-6" />
      </div>
    </NieZnalezionoStrony>
  );
}

function Zawartosc({
  trasa,
  adres,
  stan,
}: {
  trasa: PortalTrasa;
  adres: string;
  stan: StanPortalu | null;
}) {
  const rodzaj = rodzajTresci(trasa.strona);
  if (trasa.strona === "dokumentacja") return <Dokumentacja slug={trasa.slug} />;
  if (rodzaj && trasa.slug) {
    const nazwy = { blog: "Blog", wiedza: "Centrum wiedzy", dokumentacja: "Dokumentacja", strona: "Portal" };
    return <Wpis strona={trasa.strona} rodzaj={rodzaj} slug={trasa.slug} nazwaSekcji={nazwy[rodzaj]} />;
  }
  switch (trasa.strona) {
    case "glowna":
      return <Glowna />;
    case "oferta":
      return <Oferta />;
    case "funkcje":
      return <Funkcje />;
    case "narzedzia":
      return <Narzedzia />;
    case "zastosowania":
      return <Zastosowania />;
    case "cennik":
      return <Cennik />;
    case "blog":
      return (
        <ListaWpisow
          key="blog"
          strona="blog"
          rodzaj="blog"
          tytul="Blog"
          opis="Materiały o pracy z Danaco Nexusem i zmianach w produkcie."
          wstep={WSTEP_BLOGA}
        />
      );
    case "wiedza":
      return (
        <ListaWpisow
          key="wiedza"
          strona="wiedza"
          rodzaj="wiedza"
          tytul="Centrum wiedzy"
          opis="Opracowania, poradniki i odpowiedzi na częste pytania."
          wstep={WSTEP_WIEDZY}
        />
      );
    case "szukaj":
      return <Szukaj zapytanie={trasa.parametr} />;
    case "admin":
      return <PanelAdministratora administrator={stan?.admin ?? false} />;
    default:
      return <Nieznana adres={adres} />;
  }
}

/**
 * Znacznik końca hydratacji fragmentu: jego efekt rusza dopiero wtedy, gdy React przejął HTML
 * z prerenderu w otaczającym `Suspense` (strony portalu ładują się leniwie, więc hydratują się
 * po powłoce). Wcześniejsze przepisanie tekstu w tym HTML-u rozjechałoby go z tym, czego React
 * oczekuje, i wymusiło rysunek od nowa.
 */
function ZnacznikHydratacji({ gotowe }: { gotowe: () => void }) {
  useEffect(gotowe, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function Portal() {
  const adresPrerenderu = useAdresPrerenderu();
  const [adres, setAdres] = useState<Adres>(() => adresPoczatkowy(adresPrerenderu));
  const [stan, setStan] = useState<StanPortalu | null>(null);
  const adresProduktu = useAdresStronyProduktu();
  const trasa = useMemo(() => parsujTrase(adres.pathname, adres.search), [adres.pathname, adres.search]);
  useSamaAktualizacja(trasa.strona !== "admin");
  // Portal wychodzi z `App` przed efektem, który stawia znacznik ruchu na korzeniu dokumentu —
  // bez tego przełącznik „Wycisz animacje” nie wyciszał tu animacji CSS.
  useReducedMotion();

  // Adres spoza portalu (aplikacja, strona produktu, kotwica, adres zewnętrzny)
  // wymaga zwykłego przejścia — trasowanie portalu nie obsłużyłoby go i pokazałoby stronę główną.
  const nawiguj = useCallback((docelowy: string) => {
    if (!czyPortal(docelowy.split(/[?#]/)[0])) {
      window.location.assign(docelowy);
      return;
    }
    if (docelowy === window.location.pathname + window.location.search) return;
    window.history.pushState(null, "", docelowy);
    setAdres(biezacyAdres());
  }, []);

  useEffect(() => {
    const powrot = () => setAdres(biezacyAdres());
    window.addEventListener("popstate", powrot);
    return () => window.removeEventListener("popstate", powrot);
  }, []);

  useEffect(() => {
    portalApi.stan().then(setStan).catch(() => setStan(null));
  }, []);

  // Zmiana trasy: powrót na górę strony i przeniesienie uwagi na nagłówek (nawigacja klawiaturą).
  // Pierwsze wejście jest pomijane — inaczej strona otwierałaby się z pierścieniem fokusu.
  const pierwszeWejscie = useRef(true);
  useEffect(() => {
    if (pierwszeWejscie.current) {
      pierwszeWejscie.current = false;
      return;
    }
    window.scrollTo?.({ top: 0, behavior: "auto" });
    document.getElementById("portal-tytul")?.focus({ preventScroll: true });
  }, [trasa.strona, trasa.slug, trasa.parametr]);

  // Twarde spacje po jednoliterowych wyrazach we wszystkich stronach portalu, także
  // w materiałach z serwera (`typography.ts`).
  // Z prerenderu: twarde spacje wchodzą po hydratacji treści, nie w trakcie (`ZnacznikHydratacji`).
  const strona = useRef<HTMLDivElement>(null);
  const pusty = useRef<HTMLDivElement>(null);
  const zPrerenderu = useRenderZPrerenderu();
  const [zhydratowane, setZhydratowane] = useState(!zPrerenderu);
  useTypografia(zhydratowane ? strona : pusty);

  return (
    <DostawcaNawigacji nawiguj={nawiguj}>
      <div ref={strona} className="portal flex min-h-dvh flex-col bg-app text-fg">
        <a
          href="#tresc-portalu"
          className="sr-only rounded-md bg-accent-fill px-4 py-2 text-on-accent focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-30"
        >
          Przejdź do treści
        </a>
        <Nawigacja
          miejsce="portal"
          odsylacze={STRONY_PORTALU}
          biezacy={(cel) => czyAktywna(adres.pathname, cel)}
          adresLogo={adresProduktu}
          materialy
        />
        {/* Pasek jest stały (64 px), więc treść zaczyna się pod nim. */}
        <main id="tresc-portalu" className={`${PASMO} safe-top grow pt-16 pb-16`}>
          <Suspense fallback={<div className="pt-12"><Ladowanie wierszy={4} etykieta="Wczytywanie strony" /></div>}>
            <ZnacznikHydratacji gotowe={() => setZhydratowane(true)} />
            <Zawartosc
              trasa={trasa}
              adres={adres.pathname}
              stan={stan}
            />
          </Suspense>
        </main>
        <Stopka miejsce="portal" />
      </div>
    </DostawcaNawigacji>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
