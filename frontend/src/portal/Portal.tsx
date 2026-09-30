// Portal produktowy danaco-nexus.pl: nawigacja, trasowanie /portal/… i leniwe ładowanie stron.
//
// Portal jest osobną częścią aplikacji: działa bez logowania, ma własną nawigację i własny stan
// konta klienta. Aplikacja użytkownika (rozmowy, moduły) pozostaje pod adresami / oraz /m/…

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PASMO } from "../ui/pasmo";
import { Mark } from "../components/icons";
import { LogotypStrony } from "../prerender/logotyp";
import { SCIEZKA } from "../shell/route";
import { portalApi, type ProfilKlienta, type StanPortalu } from "./api";
import { SPRZEDAWCA } from "./sprzedawca";
import { usePozycjonowanie } from "./seo";
import { jestOknemAplikacji, useSamaAktualizacja } from "../pwa";
import { czyAktywna, czyPortal, parsujTrase, PREFIKS, sciezka, rodzajTresci, type PortalTrasa } from "./trasy";
import { WSTEP_BLOGA, WSTEP_WIEDZY } from "./strony/wstepy";
import { DostawcaNawigacji, Ladowanie, Odsylacz, OdsylaczPrzycisk, Przycisk } from "./ui";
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

interface PozycjaMapy {
  nazwa: string;
  adres: string;
  /** Pozycja widoczna w pasku nawigacji; pozostałe są w menu, w stopce i na stronie 404. */
  wNawigacji?: boolean;
}

/**
 * Mapa portalu: jedno źródło nazw i adresów dla paska nawigacji, menu, stopki i strony 404.
 * Nazwy są takie same jak tytuły stron w wynikach wyszukiwania i w okruszkach, więc nazewnictwo
 * nie rozjeżdża się między miejscami. Nagłówek na stronie mówi, co użytkownik z niej ma.
 */
const MAPA_PORTALU: { tytul: string; pozycje: PozycjaMapy[] }[] = [
  {
    tytul: "Produkt",
    pozycje: [
      { nazwa: "Portal", adres: sciezka("glowna") },
      { nazwa: "Oferta", adres: sciezka("oferta"), wNawigacji: true },
      { nazwa: "Funkcje", adres: sciezka("funkcje"), wNawigacji: true },
      { nazwa: "Zastosowania", adres: sciezka("zastosowania"), wNawigacji: true },
      { nazwa: "Narzędzia agenta", adres: sciezka("narzedzia"), wNawigacji: true },
      { nazwa: "Cennik", adres: sciezka("cennik"), wNawigacji: true },
      { nazwa: "Strona produktu", adres: SCIEZKA.stronaProduktu },
      { nazwa: "Wejdź bez rejestracji", adres: SCIEZKA.piaskownica },
    ],
  },
  {
    tytul: "Materiały",
    pozycje: [
      { nazwa: "Dokumentacja", adres: sciezka("dokumentacja") },
      { nazwa: "Blog", adres: sciezka("blog") },
      { nazwa: "Centrum wiedzy", adres: sciezka("wiedza") },
      { nazwa: "Szukaj", adres: sciezka("szukaj") },
    ],
  },
  {
    tytul: "Konto i pomoc",
    pozycje: [
      { nazwa: "Kontakt", adres: sciezka("kontakt") },
      { nazwa: "Konto klienta", adres: sciezka("konto") },
      { nazwa: "Panel klienta", adres: sciezka("panel") },
      { nazwa: "Aplikacja", adres: SCIEZKA.aplikacja },
    ],
  },
  {
    tytul: "Zgodność",
    pozycje: [
      { nazwa: "Polityka prywatności", adres: sciezka("prywatnosc") },
      { nazwa: "Regulamin", adres: sciezka("regulamin") },
      { nazwa: "Pliki cookie", adres: sciezka("cookies") },
    ],
  },
];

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

const POZYCJE = MAPA_PORTALU.flatMap((grupa) => grupa.pozycje);
/**
 * Pozycje paska nagłówka. Pasmo treści ma 1120 px na laptopie (1200 px pasma minus
 * marginesy), z czego logotyp i akcje zabierają 470 px — na nazwy zostaje 650 px.
 * Dziewięć pozycji zajmowało 874 px, więc akcje spadały do drugiego wiersza i pasek
 * był dwa razy wyższy na każdej szerokości powyżej 1280 px. W pasku zostaje ścieżka
 * produktu (482 px), reszta mapy portalu jest pod przyciskiem „Menu”, widocznym teraz
 * także na dużym ekranie.
 */
const NAWIGACJA = POZYCJE.filter((pozycja) => pozycja.wNawigacji);

/** Nazwa adresu z mapy portalu: pasek nagłówka i strona 404 nie nazywają tego samego inaczej. */
const nazwa = (adres: string): string => POZYCJE.find((pozycja) => pozycja.adres === adres)?.nazwa ?? adres;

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
  usePozycjonowanie({
    tytul: "Nie znaleziono strony",
    opis: "Tego adresu nie ma w portalu Danaco Nexus. Poniżej jest spis wszystkich sekcji.",
    sciezka: adres,
    noindex: true,
  });
  return (
    <div className="py-16">
      <h1 tabIndex={-1} id="portal-tytul" className="font-heading text-3xl font-semibold text-fg outline-none focus-visible:outline-none">
        Nie znaleziono strony
      </h1>
      <p className="mt-4 max-w-2xl text-muted">
        Adres <span className="text-fg">{adres}</span> nie istnieje w portalu — mógł się zmienić albo zawiera
        literówkę. Wróć na stronę główną, poszukaj treści albo wybierz sekcję ze spisu.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <OdsylaczPrzycisk adres={sciezka("glowna")}>{nazwa(sciezka("glowna"))}</OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={sciezka("szukaj")} wariant="drugorzedny">
          {nazwa(sciezka("szukaj"))}
        </OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={SCIEZKA.aplikacja} wariant="drugorzedny">
          {nazwa(SCIEZKA.aplikacja)}
        </OdsylaczPrzycisk>
      </div>
      <MapaPortalu tytul="Spis sekcji portalu" className="mt-12 border-t border-line pt-8" />
    </div>
  );
}

/**
 * Pełna mapa portalu w kolumnach: menu na węższym ekranie, stopka i strona 404.
 * W stopce całość jest jednym obszarem nawigacji o nazwie z tytułu; grupy są zwykłymi
 * kolumnami, więc czytnik ekranu wymienia mapę raz, a nie cztery razy.
 */
function MapaPortalu({
  tytul,
  tytulUkryty = false,
  obszarNawigacji = false,
  className = "",
}: {
  tytul: string;
  tytulUkryty?: boolean;
  obszarNawigacji?: boolean;
  className?: string;
}) {
  const Obszar = obszarNawigacji ? "nav" : "div";
  const adresProduktu = useAdresStronyProduktu();
  return (
    <Obszar className={className} aria-label={obszarNawigacji ? tytul : undefined}>
      <h2 className={tytulUkryty ? "sr-only" : "font-heading text-xl font-semibold text-fg"}>{tytul}</h2>
      <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {MAPA_PORTALU.map((grupa) => (
          <div key={grupa.tytul}>
            {/* Nagłówek kolumny odróżnia się od odsyłaczy tak samo jak w stopce strony produktu:
                wersaliki, akcent i kreska. */}
            <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-fg uppercase">
              <span aria-hidden="true" className="h-3.5 w-1 rounded-full bg-accent" />
              {grupa.tytul}
            </h3>
            <ul className="mt-4 flex flex-col gap-2.5">
              {grupa.pozycje.map((pozycja) => (
                <li key={pozycja.adres}>
                  <Odsylacz
                    adres={pozycja.adres === SCIEZKA.stronaProduktu ? adresProduktu : pozycja.adres}
                    className="stopka-odsylacz pb-0.5 text-sm text-muted hover:text-fg">
                    {pozycja.nazwa}
                  </Odsylacz>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Obszar>
  );
}

function Naglowek({
  aktywna,
  zalogowany,
  otwarte,
  przelacz,
}: {
  aktywna: string;
  zalogowany: boolean;
  otwarte: boolean;
  przelacz: () => void;
}) {
  return (
    <header className="safe-top sticky top-0 z-20 border-b border-line bg-glass backdrop-blur-xl">
      <div className={`${PASMO} flex min-h-16 flex-wrap items-center gap-4 py-2`}>
        <Odsylacz adres={sciezka("glowna")} className="flex items-center" aria-label={nazwa(sciezka("glowna"))}>
          {/* Na telefonie (poniżej 640 px) sam znak: logotyp z napisem zajmuje 151 px, a obok
              „Aplikacji” i „Menu” stoi tam jeszcze odsyłacz do konta — z napisem pasek spadłby
              do drugiego wiersza. Znak ma 23 px i pasek zostaje jednowierszowy także przy 360 px. */}
          {/* Warianty z zapytaniem o szerokość, bo logotyp ma na stałe `inline-flex`, które
              wygrywa ze zwykłym `hidden`. */}
          <Mark size={24} className="hidden max-sm:block" />
          <LogotypStrony height={24} className="max-sm:hidden" />
        </Odsylacz>
        <nav aria-label="Nawigacja portalu" className="hidden grow xl:block">
          <ul className="flex flex-wrap items-center gap-1">
            {NAWIGACJA.map((pozycja) => {
              const biezaca = czyAktywna(aktywna, pozycja.adres);
              return (
                <li key={pozycja.adres}>
                  <Odsylacz
                    adres={pozycja.adres}
                    aria-current={biezaca ? "page" : undefined}
                    className={`inline-flex h-9 items-center rounded-full px-3 text-sm transition-colors ${
                      biezaca ? "text-fg" : "text-muted hover:text-fg"
                    }`}
                  >
                    {pozycja.nazwa}
                  </Odsylacz>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Odsylacz
            adres={sciezka("szukaj")}
            className="hidden h-9 items-center rounded-full px-3 text-sm text-muted transition-colors hover:text-fg 2xl:inline-flex"
          >
            {nazwa(sciezka("szukaj"))}
          </Odsylacz>
          <Odsylacz
            adres={zalogowany ? sciezka("panel") : sciezka("konto")}
            className="hidden h-9 items-center rounded-full px-3 text-sm text-muted transition-colors hover:text-fg sm:inline-flex"
          >
            {nazwa(zalogowany ? sciezka("panel") : sciezka("konto"))}
          </Odsylacz>
          {/* Telefon: pełna nazwa konta jest schowana, a nowa osoba potrzebuje drogi do rejestracji
              bez otwierania menu. */}
          <Odsylacz
            adres={zalogowany ? sciezka("panel") : `${sciezka("konto")}?widok=rejestracja`}
            className="inline-flex h-9 items-center rounded-full px-3 text-sm text-muted transition-colors hover:text-fg sm:hidden"
          >
            {zalogowany ? "Konto" : "Załóż konto"}
          </Odsylacz>
          {/* Główne wezwanie to najmniejszy krok: konto próbne bez rejestracji. „Aplikacja” (logowanie
              obecnych klientów) jest drugim przyciskiem; na telefonie zostaje w menu. „Szukaj” w pasku
              zostaje dopiero od 1536 px: przy węższym pasku drugi przycisk zepchnąłby akcje do
              drugiego wiersza, a wyszukiwarka jest w menu. */}
          <OdsylaczPrzycisk adres={SCIEZKA.piaskownica}>Wypróbuj</OdsylaczPrzycisk>
          <OdsylaczPrzycisk adres={SCIEZKA.aplikacja} wariant="drugorzedny" className="max-sm:hidden">
            {nazwa(SCIEZKA.aplikacja)}
          </OdsylaczPrzycisk>
          <Przycisk
            wariant="drugorzedny"
            aria-expanded={otwarte}
            aria-controls="menu-portalu"
            onClick={przelacz}
          >
            Menu
          </Przycisk>
        </div>
      </div>
      {/* Rozwinięcie wchodzi ruchem, jak reszta portalu: `ui-wejscie` startuje od nowa przy
          każdym pokazaniu, bo element wraca z `display: none`. */}
      <nav id="menu-portalu" aria-label="Menu portalu" hidden={!otwarte} className="ui-wejscie border-t border-line">
        <MapaPortalu tytul="Menu portalu" tytulUkryty className={`${PASMO} pt-4 pb-6`} />
      </nav>
    </header>
  );
}

function Stopka() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className={`${PASMO} py-10`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <LogotypStrony height={22} />
            <p className="mt-3 max-w-md text-sm text-muted">
              Twój agent do dokumentów, poczty, kalendarza i wiedzy. Rozmowy, pliki i historia
              w Twojej przestrzeni w chmurze.
            </p>
          </div>
          <OdsylaczPrzycisk adres={SCIEZKA.aplikacja} wariant="drugorzedny">
            {nazwa(SCIEZKA.aplikacja)}
          </OdsylaczPrzycisk>
        </div>
        <MapaPortalu tytul="Mapa portalu" tytulUkryty obszarNawigacji className="mt-8" />
      </div>
      {/* Kreska po krawędzi treści, nie po krawędzi pasma — `PASMO` ma własne odstępy
        boczne, więc obramowanie na nim samym wychodziło poza tekst z obu stron. */}
      <div className={PASMO}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-5 text-sm text-subtle">
          {/* Stopka jak na stronie produktu: nazwa spółki bez oznaczeń rejestrowych — to strona
              produktu. Pełne dane sprzedawcy są na stronie kontaktu i w dokumentach prawnych. */}
          <p suppressHydrationWarning>
            © {new Date().getFullYear()} {SPRZEDAWCA.nazwa}
          </p>
          <p className="flex gap-4">
            <a href="/portal/atom.xml" className="hover:text-fg">
              Kanał Atom
            </a>
            <a href="/sitemap.xml" className="hover:text-fg">
              Mapa witryny
            </a>
          </p>
        </div>
      </div>
    </footer>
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
          opis="Materiały o pracy z Danaco Nexus i zmianach w produkcie."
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
  const [menu, setMenu] = useState(false);
  const trasa = useMemo(() => parsujTrase(adres.pathname, adres.search), [adres.pathname, adres.search]);
  useSamaAktualizacja(!["konto", "panel", "admin"].includes(trasa.strona));
  // Portal wychodzi z `App` przed efektem, który stawia znacznik ruchu na korzeniu dokumentu —
  // bez tego przełącznik „Wycisz animacje” nie wyciszał tu animacji CSS.
  useReducedMotion();

  // Escape zamyka rozwiniętą mapę portalu — tak samo jak menu na stronie produktu
  // (`landing/Landing.tsx`). Od kiedy „Menu” jest widoczne także na dużym ekranie,
  // rozwinięcie zasłania górę strony i musi dać się zamknąć klawiaturą.
  useEffect(() => {
    if (!menu) return;
    const klawisz = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", klawisz);
    return () => window.removeEventListener("keydown", klawisz);
  }, [menu]);

  // Adres spoza portalu (aplikacja, strona produktu, piaskownica, kotwica, adres zewnętrzny)
  // wymaga zwykłego przejścia — trasowanie portalu nie obsłużyłoby go i pokazałoby stronę główną.
  const nawiguj = useCallback((docelowy: string) => {
    setMenu(false);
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
    // Wybranie pozycji zamyka menu w `nawiguj`, ale cofnięcie się w przeglądarce omija
    // tę drogę — bez tego rozwinięta mapa portalu zostawała nad nową stroną.
    setMenu(false);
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
        <Naglowek
          aktywna={adres.pathname}
          zalogowany={Boolean(konto)}
          otwarte={menu}
          przelacz={() => setMenu((otwarte) => !otwarte)}
        />
        <main id="tresc-portalu" className={`${PASMO} grow pb-16`}>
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
        <Stopka />
      </div>
    </DostawcaNawigacji>
  );
}
