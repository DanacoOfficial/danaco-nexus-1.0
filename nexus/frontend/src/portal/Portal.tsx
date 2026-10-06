// Portal produktowy danaco-nexus.pl: nawigacja, trasowanie /portal/… i leniwe ładowanie stron.
//
// Portal działa bez logowania i ma własny stan konta klienta; pasek i stopka są wspólne
// z całą witryną (`witryna/`). Aplikacja użytkownika (rozmowy, moduły) pozostaje pod adresami / oraz /m/…

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PASMO } from "../ui/pasmo";
import { SCIEZKA } from "../shell/route";
import { portalApi, type ProfilKlienta, type StanPortalu } from "./api";
import { jestOknemAplikacji, useSamaAktualizacja } from "../pwa";
import { czyAktywna, czyPortal, parsujTrase, PREFIKS, rodzajTresci, type PortalTrasa } from "./trasy";
import { WSTEP_BLOGA, WSTEP_WIEDZY } from "./strony/wstepy";
import { DostawcaNawigacji, Ladowanie, useNawigacja } from "./ui";
import { MapaWitryny, Nawigacja, Stopka, STRONY_PORTALU } from "../witryna";
import { NieZnalezionoStrony } from "./NieZnaleziono";
import { useTypografia } from "../typografia";
import { useReducedMotion } from "../ui/useReducedMotion";
import { useAdresPrerenderu, useRenderZPrerenderu } from "../prerender/kontekst";

const Glowna = lazy(() => import("./strony/Glowna").then((m) => ({ default: m.Glowna })));
const Oferta = lazy(() => import("./strony/Oferta").then((m) => ({ default: m.Oferta })));
const Funkcje = lazy(() => import("./strony/Funkcje").then((m) => ({ default: m.Funkcje })));
const Narzedzia = lazy(() => import("./strony/Narzedzia").then((m) => ({ default: m.Narzedzia })));
const Zastosowania = lazy(() => import("./strony/Zastosowania").then((m) => ({ default: m.Zastosowania })));
const Cennik = lazy(() => import("./strony/Cennik").then((m) => ({ default: m.Cennik })));
const Kontakt = lazy(() => import("./strony/Kontakt").then((m) => ({ default: m.Kontakt })));
const Dokumentacja = lazy(() => import("./strony/Dokumentacja").then((m) => ({ default: m.Dokumentacja })));
const ListaWpisow = lazy(() => import("./strony/ListaWpisow").then((m) => ({ default: m.ListaWpisow })));
const Wpis = lazy(() => import("./strony/Wpis").then((m) => ({ default: m.Wpis })));
const Szukaj = lazy(() => import("./strony/Szukaj").then((m) => ({ default: m.Szukaj })));
const Konto = lazy(() => import("./strony/Konto").then((m) => ({ default: m.Konto })));
const PanelKlienta = lazy(() => import("./strony/PanelKlienta").then((m) => ({ default: m.PanelKlienta })));
const PanelAdministratora = lazy(() =>
  import("./strony/PanelAdministratora").then((m) => ({ default: m.PanelAdministratora })),
);
const Prywatnosc = lazy(() => import("./strony/Prywatnosc").then((m) => ({ default: m.Prywatnosc })));
const Regulamin = lazy(() => import("./strony/Regulamin").then((m) => ({ default: m.Regulamin })));
const Cookies = lazy(() => import("./strony/Cookies").then((m) => ({ default: m.Cookies })));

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
  zapytanie,
  konto,
  odswiezKonto,
  stan,
}: {
  trasa: PortalTrasa;
  adres: string;
  /** Zapytanie adresu (`?widok=rejestracja`) — strona konta czyta je raz, przy montowaniu. */
  zapytanie: string;
  konto: ProfilKlienta | null;
  odswiezKonto: () => void;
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
    case "kontakt":
      return <Kontakt />;
    case "blog":
      return (
        <ListaWpisow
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
          strona="wiedza"
          rodzaj="wiedza"
          tytul="Centrum wiedzy"
          opis="Opracowania, poradniki i odpowiedzi na częste pytania."
          wstep={WSTEP_WIEDZY}
        />
      );
    case "szukaj":
      return <Szukaj zapytanie={trasa.parametr} />;
    case "konto":
      // Klucz z zapytania: „Załóż konto” w nagłówku, kliknięte na stronie logowania, zmienia tylko
      // zapytanie — bez nowego montowania strona zostałaby przy widoku logowania.
      return (
        <Konto
          key={zapytanie}
          konto={konto}
          odswiez={odswiezKonto}
          rejestracjaOtwarta={stan?.registration_open ?? true}
          pocztaDziala={stan?.poczta_dziala ?? true}
          zgodaRegulaminu={stan?.zgoda_regulaminu ?? null}
          token={trasa.parametr}
        />
      );
    case "panel":
      return <PanelKlienta konto={konto} odswiez={odswiezKonto} />;
    case "admin":
      return <PanelAdministratora administrator={stan?.admin ?? false} />;
    case "prywatnosc":
      return <Prywatnosc />;
    case "regulamin":
      return <Regulamin />;
    case "cookies":
      return <Cookies />;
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
  const [konto, setKonto] = useState<ProfilKlienta | null>(null);
  const [stan, setStan] = useState<StanPortalu | null>(null);
  const adresProduktu = useAdresStronyProduktu();
  const trasa = useMemo(() => parsujTrase(adres.pathname, adres.search), [adres.pathname, adres.search]);
  useSamaAktualizacja(!["konto", "panel", "admin"].includes(trasa.strona));
  // Portal wychodzi z `App` przed efektem, który stawia znacznik ruchu na korzeniu dokumentu —
  // bez tego przełącznik „Wycisz animacje” nie wyciszał tu animacji CSS.
  useReducedMotion();

  // Adres spoza portalu (aplikacja, strona produktu, piaskownica, kotwica, adres zewnętrzny)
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

  const wczytajKonto = useCallback(() => {
    // Pytanie o stan sesji, a nie o zasób chroniony: gość dostaje `{konto: null}`, a nie
    // 401. Poprzednio przeglądarka zapisywała błąd w konsoli na każdej stronie publicznej.
    portalApi.konto
      .sesja()
      .then((odpowiedz) => setKonto(odpowiedz.konto))
      .catch(() => setKonto(null));
    portalApi.stan().then(setStan).catch(() => setStan(null));
  }, []);

  useEffect(() => wczytajKonto(), [wczytajKonto]);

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
  // w materiałach z serwera (`typografia.ts`).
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
              zapytanie={adres.search}
              konto={konto}
              odswiezKonto={wczytajKonto}
              stan={stan}
            />
          </Suspense>
        </main>
        <Stopka miejsce="portal" />
      </div>
    </DostawcaNawigacji>
  );
}
