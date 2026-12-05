// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/app.tsx
// Responsibility:   Implements app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Aplikacja: trasy (strona startowa, logowanie, powłoka z modułami, panel osadzony) i stan logowania.

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { przySmianiePreferencji, wczytajPreferencje, zastosujRuch } from "./preferences";
import { saveTheme } from "./theme";
import { Login } from "./components/login";
import { przeniesienieDoHome } from "./account-home";
import { isStandalone, jestOknemAplikacji } from "./pwa";
import { EkranStartowy } from "./shell/screen-start";
import { applyIndexing } from "./seo";
import { zapamietajZalogowanie } from "./trace-login";
import { adresStronyProduktu, parseRoute, resolveScreen, safeNext, SCIEZKA, type Screen } from "./shell/route";

/** Ile plansza otwarcia czeka na odpowiedź o sesji, zanim ustąpi ujęciu uruchomienia. */
const CZEKANIE_NA_SESJE_MS = 2500;

/** Ekran ładowania marki, jeżeli jest na stronie (public/loading/loading.js). */
interface Ladowanie {
  czekaj?: (zadanie: Promise<unknown>) => void;
}

// Ekrany ładowane na żądanie: gość na stronie produktu nie pobiera powłoki aplikacji ani modułów.
const Landing = lazy(() => import("./landing/landing").then((m) => ({ default: m.Landing })));
const Workspace = lazy(() => import("./shell/workspace").then((m) => ({ default: m.Workspace })));
const PanelApp = lazy(() => import("./shell/panel-app").then((m) => ({ default: m.PanelApp })));
const Portal = lazy(() => import("./portal/portal").then((m) => ({ default: m.Portal })));
const NieZnaleziono = lazy(() => import("./portal/not-found").then((m) => ({ default: m.NieZnalezionoStrony })));
const PasekPubliczny = lazy(() =>
  import("./website/navigation").then((m) => ({
    default: () => <m.Nawigacja miejsce="portal" odsylacze={[]} adresLogo={adresStronyProduktu(jestOknemAplikacji())} prosty />,
  })),
);
const StopkaPubliczna = lazy(() =>
  import("./website/footer").then((m) => ({ default: () => <m.Stopka miejsce="portal" skrocona /> })),
);

/** Znaczniki strony dla bieżącego ekranu; podmiana poza cyklem renderowania Reacta. */
function aktualizujZnaczniki(screen: Screen): void {
  queueMicrotask(() => applyIndexing(screen));
}

/** Pusta powierzchnia w barwie tła na czas pobierania ekranu. */
const Pusto = () => <div className="h-full bg-app" />;

/** Zasłona na czas pobierania ekranu **za progiem logowania**.
 *
 * Tam, gdzie tuż przedtem stał ekran startowy (`user === undefined`), pusta powierzchnia
 * robiła mignięcie: znak marki znikał, przez ułamek sekundy było czarno, dopiero potem
 * wchodziło okno. Zmierzone na pierwszym wejściu: ekran startowy do ~2,2 s,
 * czarno do ~2,5 s, potem pasek modułów. Ten sam ekran startowy w zasłonie znaczy,
 * że nic nie znika i nic nie mignie — ruch jest jeden, od pierwszej klatki do okna. */
const Zaslona = () => <EkranStartowy />;

interface Location {
  pathname: string;
  search: string;
}

/** Bieżący adres. Dawne strony kont portalu (stare odsyłacze) przechodzą do Nexus Home przed
 * wyborem ekranu — także przy wejściu z zewnątrz, „wstecz” i `navigate`. */
const currentLocation = (): Location => {
  const doHome = przeniesienieDoHome(window.location.pathname, window.location.search);
  if (doHome) window.location.replace(doHome);
  return { pathname: window.location.pathname, search: window.location.search };
};

export default function App() {
  const [location, setLocation] = useState<Location>(currentLocation);

  const navigate = useCallback((path: string, replace = false) => {
    if (path === window.location.pathname + window.location.search) return;
    window.history[replace ? "replaceState" : "pushState"](null, "", path);
    setLocation(currentLocation());
  }, []);

  useEffect(() => {
    const onPop = () => setLocation(currentLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Kliknięcie powiadomienia push otwiera wskazaną rozmowę w tym oknie. Nasłuch stoi w App,
  // bo worker wybiera dowolne okno aplikacji — także stojące na stronie produktu.
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      const target = data?.type === "nexus:open" ? safeNext(data.url ?? null) : null;
      if (target) navigate(target);
    };
    worker.addEventListener("message", onMessage);
    return () => worker.removeEventListener("message", onMessage);
  }, [navigate]);

  const route = parseRoute(location.pathname, location.search, jestOknemAplikacji());
  if (route.view === "panel")
    return (
      <Suspense fallback={<Pusto />}>
        <PanelApp />
      </Suspense>
    );
  // Portal produktowy jest publiczny i ma własną nawigację – nie przechodzi przez stan logowania.
  if (route.view === "portal")
    return (
      <Suspense fallback={<Pusto />}>
        <Portal />
      </Suspense>
    );
  // Adres spoza listy tras aplikacji: ekran „Nie znaleziono strony” dla zalogowanego i gościa,
  // bez pytania o sesję – literówka nie wpuszcza ani do czatu, ani na logowanie.
  if (route.view === "notFound")
    return (
      <Suspense fallback={<Pusto />}>
        <main className="h-full overflow-y-auto bg-app text-fg">
          <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
            <NieZnaleziono adres={route.sciezka} nawiguj={(adres) => navigate(adres)} />
          </div>
        </main>
      </Suspense>
    );
  // Strona produktu pod „/” i „/start” wygląda tak samo dla gościa i zalogowanego, więc nie
  // czeka na /api/auth/me: mniej o jeden obieg i o ujęcie uruchomienia.
  if (route.view === "landing") {
    aktualizujZnaczniki("landing");
    return (
      <Suspense fallback={<Pusto />}>
        <Landing />
      </Suspense>
    );
  }
  return <MainApp location={location} navigate={navigate} />;
}

function MainApp({
  location,
  navigate,
}: {
  location: Location;
  navigate: (path: string, replace?: boolean) => void;
}) {
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [cloudUrl, setCloudUrl] = useState("");
  const route = parseRoute(location.pathname, location.search, jestOknemAplikacji());

  const loadMe = useCallback(
    () =>
      api
        .me()
        .then((me) => {
          setCloudUrl(me.cloud_url ?? "");
          setUser(me.username);
          zapamietajZalogowanie(true);
        })
        .catch((awaria) => {
          // Zerwane łącze albo błąd serwera to nie wylogowanie: zamiast ekranu logowania
          // okno czeka i pyta o sesję ponownie.
          if (!(awaria instanceof ApiError) || awaria.status >= 500) {
            setPonowienie((liczba) => liczba + 1);
            return;
          }
          setUser(null);
          // Ślad kasujemy wyłącznie wtedy, gdy serwer **powiedział**, że sesji nie ma.
          if (awaria.status === 401) zapamietajZalogowanie(false);
        }),
    [],
  );
  const [ponowienie, setPonowienie] = useState(0);
  useEffect(() => {
    if (!ponowienie) return;
    const czasomierz = window.setTimeout(() => void loadMe(), Math.min(30_000, 2_000 * ponowienie));
    return () => window.clearTimeout(czasomierz);
  }, [ponowienie, loadMe]);

  useEffect(() => {
    // Pakiet ekranu, który zaraz wejdzie, pobieramy **równolegle** z pytaniem o sesję.
    // Bez tego pobieranie zaczynało się dopiero po odpowiedzi i zasłona na czas pobrania
    // zdążyła się pokazać. Teraz zwykle nie ma jej wcale: pakiet jest już na miejscu,
    // kiedy wiadomo, kto patrzy. `catch` jest celowo pusty — nieudane wyprzedzenie nic
    // nie psuje, bo `Suspense` pobierze pakiet jeszcze raz, już z zasłoną.
    //
    // Strona produktu (`/`, `/start`) nie dochodzi do `MainApp`, więc gość na niej nie
    // pobiera 560 kB pakietu okna, którego nie zobaczy.
    void import("./shell/workspace").catch(() => undefined);

    const sesja = loadMe();
    // Otwarcie okna rysuje ekran ładowania marki — ten sam, co na stronie produktu.
    // Niech poczeka, aż wiadomo, kto patrzy: inaczej plansza schodziłaby w chwili, gdy
    // odpowiedź o sesji jest jeszcze w drodze, i tuż za nią wchodziłoby drugie ujęcie
    // uruchomienia. Jedno otwarcie od pierwszej klatki do gotowego okna czyta się jak
    // jeden ruch; dwa pod rząd wyglądają na zacięcie.
    //
    // Czeka jednak najwyżej `CZEKANIE_NA_SESJE_MS`. Plansza ma własny twardy limit
    // dziesięciu sekund, a tyle nikt nie ma patrzeć na znak, gdy serwer się ociąga —
    // po tym czasie okno przejmuje ujęcie uruchomienia, które jest w pętli i wygląda
    // na pracę, a nie na zawieszenie.
    const czekanie = Promise.race([sesja, new Promise((ok) => window.setTimeout(ok, CZEKANIE_NA_SESJE_MS))]);
    (window as { DanacoLadowanie?: Ladowanie }).DanacoLadowanie?.czekaj?.(czekanie);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadMe]);

  // Preferencje konta jadą za użytkownikiem, nie za przeglądarką: po zalogowaniu
  // pobieramy je raz i od razu stosujemy motyw. Moduł startowy otwieramy wyłącznie
  // przy wejściu na czat bez wskazanej rozmowy — adres modułu albo rozmowy ma
  // pierwszeństwo nad ustawieniem.
  // Znacznik ograniczonego ruchu stoi na korzeniu dokumentu od pierwszej klatki — także
  // na ekranie logowania, zanim konto zdąży podać swoje preferencje. Zmiana przełącznika
  // w Ustawieniach przestawia go od razu.
  useEffect(() => {
    zastosujRuch();
    return przySmianiePreferencji(() => zastosujRuch());
  }, []);

  const startUstawiony = useRef(false);
  useEffect(() => {
    if (!user || startUstawiony.current) return;
    startUstawiony.current = true;
    void wczytajPreferencje()
      .then((dane) => {
        // Motyw konta jest źródłem prawdy; kopia lokalna schodzi się z nim od razu.
        saveTheme(dane.motyw);
        zastosujRuch();
        const naStarcie = dane.modul_startowy;
        // „/” dochodzi tu tylko jako start aplikacji (`?source=pwa`, okno na Androida i komputer).
        const zapytanie = new URLSearchParams(location.search);
        zapytanie.delete("source");
        const sciezka = location.pathname.replace(/\/+$/, "") || "/";
        const pustyCzat = (sciezka === SCIEZKA.czat || sciezka === "/") && !zapytanie.toString();
        if (naStarcie && naStarcie !== "chat" && pustyCzat) {
          navigate(`/m/${naStarcie}`, true);
        }
      })
      .catch(() => undefined);
  }, [user, location.pathname, location.search, navigate]);

  // Wejście z chmury bez sesji (?next=cloud): po zalogowaniu powrót do chmury.
  useEffect(() => {
    if (user && cloudUrl && new URLSearchParams(location.search).get("next") === "cloud") {
      window.location.replace(cloudUrl);
    }
  }, [user, cloudUrl, location.search]);

  // Zalogowany na /zaloguj wraca pod adres z ?next= albo do czatu.
  useEffect(() => {
    if (route.view !== "login" || !user) return;
    navigate(safeNext(new URLSearchParams(location.search).get("next")) ?? SCIEZKA.czat, true);
  }, [user, route.view]);

  // Dopóki nie wiadomo, kto patrzy, okno gra ujęciem uruchomienia zamiast stać puste.
  // W zwykłym otwarciu nie widać go wcale: plansza marki czeka na tę samą odpowiedź
  // o sesji, więc schodzi już nad gotowym oknem. Ujęcie zostaje na wypadek, gdy sesja
  // rozstrzyga się długo (słaba sieć, zimny serwer) — wtedy okno ma czym grać zamiast
  // stać puste. Jest jedno (pełne, dobrane do urządzenia i motywu) i chodzi w pętli;
  // podmiana wariantu w połowie przerywałaby odtwarzanie i widać by było skok.
  if (user === undefined) return <EkranStartowy />;

  const screen = resolveScreen(route, Boolean(user));
  // Aplikacja jest jednostronicowa: bez tego wywołania wyszukiwarka i podgląd odsyłacza
  // widziały znaczniki z `index.html` niezależnie od tego, na którym ekranie stoi użytkownik
  // — a ekrany za logowaniem mają mieć „noindex”. Moduł `seo` istniał, ale nikt go nie wołał.
  aktualizujZnaczniki(screen);

  if (screen === "landing")
    return (
      <Suspense fallback={<Pusto />}>
        <Landing />
      </Suspense>
    );
  if (screen === "login" || !user) {
    return (
      <div className="relative flex h-full flex-col overflow-y-auto">
        <Login />
        {/* W przeglądarce logowanie stoi pod paskiem i nad stopką witryny – jak każda strona
            publiczna. Pasek i stopka dochodzą leniwie, żeby nie obciążać okna aplikacji. */}
        {!isStandalone() && (
          <Suspense fallback={null}>
            <PasekPubliczny />
            <StopkaPubliczna />
          </Suspense>
        )}
      </div>
    );
  }
  return (
    <Suspense fallback={<Zaslona />}>
      <Workspace
        username={user}
        cloudUrl={cloudUrl}
        route={route}
        navigate={navigate}
        onLoggedOut={() => {
          setUser(null);
          navigate("/zaloguj", true);
        }}
      />
    </Suspense>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
