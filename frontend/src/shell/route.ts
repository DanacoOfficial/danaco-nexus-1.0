// Trasy aplikacji: strona startowa, logowanie, czat, moduły i kompaktowy panel (funkcje czyste).

import { PROPORCJA_DOMYSLNA, type IndeksPanelu, type UkladPaneli, type ZawartoscPanelu } from "./panele/model";

/** Zawartość drugiego panelu zapisana w adresie czatu: `?obok=<uuid rozmowy>` albo `?obok=m:<moduł>`. */
export type Obok = { rodzaj: "rozmowa"; id: string } | { rodzaj: "modul"; id: string };

export type Route =
  | { view: "panel" }
  | { view: "login" }
  | { view: "landing" }
  | { view: "portal" }
  | { view: "demo" }
  | { view: "chat"; conversationId: string | null; obok?: Obok }
  | { view: "module"; moduleId: string }
  /** Adres spoza białej listy tras aplikacji – ekran „Nie znaleziono strony”. */
  | { view: "notFound"; sciezka: string };

/** Co faktycznie pokazać dla trasy i stanu logowania. */
export type Screen = "panel" | "landing" | "demo" | "login" | "app";

const CONVERSATION = /^\/c\/([0-9a-f-]{36})\/?$/;
const MODULE = /^\/m\/([a-z0-9][a-z0-9-]{0,39})\/?$/;
const CZAT = new Set(["czat", "chat", "rozmowa"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID_MODULU = /^[a-z0-9][a-z0-9-]{0,39}$/;
const PARAMETR_OBOK = "obok";
const PRZEDROSTEK_MODULU = "m:";

/**
 * Wartość `?obok=` z adresu czatu; nieprawidłowa (zły uuid, zła nazwa modułu, ta sama rozmowa co
 * główna, czat jako „moduł”) jest pomijana. Reguła stoi tylko przy trasach czatu, więc parametr
 * nie otwiera żadnego adresu spoza białej listy.
 */
function obokZAdresu(params: URLSearchParams, glowna: string | null): Obok | undefined {
  const wartosc = params.get(PARAMETR_OBOK);
  if (!wartosc) return undefined;
  if (wartosc.startsWith(PRZEDROSTEK_MODULU)) {
    const id = wartosc.slice(PRZEDROSTEK_MODULU.length);
    return ID_MODULU.test(id) && !CZAT.has(id) ? { rodzaj: "modul", id } : undefined;
  }
  return UUID.test(wartosc) && wartosc !== glowna ? { rodzaj: "rozmowa", id: wartosc } : undefined;
}

function trasaCzatu(conversationId: string | null, params: URLSearchParams): Route {
  const obok = obokZAdresu(params, conversationId);
  return obok ? { view: "chat", conversationId, obok } : { view: "chat", conversationId };
}

/**
 * Biała lista tras aplikacji poza portalem (ta sama co w `backend/nexus/api/znaczniki.py`):
 * `/`, `/start`, `/wyprobuj`, `/zaloguj`, `/czat`, `/c/<uuid>`, `/m/<id>`, `/share-target`
 * (portal ma własną mapę pod `/portal`). Każdy inny adres to trasa `notFound`.
 */
const UDOSTEPNIANIE = "/share-target";

/** Stałe adresy części publicznej; portal odsyła do nich po nazwie. */
export const SCIEZKA = {
  aplikacja: "/zaloguj",
  czat: "/czat",
  stronaProduktu: "/start",
  piaskownica: "/wyprobuj",
  portal: "/portal",
} as const;

/**
 * Parametry, z którymi „/” jest wejściem do aplikacji, a nie stroną: start zainstalowanej
 * aplikacji i skróty (`source`), udostępnianie (`share`, `tekst`) i powrót z chmury (`next`).
 * Inne parametry, np. znaczniki kampanii, zostawiają stronę.
 */
const WEJSCIE_DO_APLIKACJI = ["source", "share", "tekst", "next"];

/**
 * `oknoAplikacji` — strona działa w oknie aplikacji na Androida albo na komputer, które
 * otwierają „/” jako start. W przeglądarce „/” to zawsze strona produktu, także dla
 * zalogowanego: aplikacja stoi pod `SCIEZKA.czat`.
 */
export function parseRoute(pathname: string, search: string, oknoAplikacji = false): Route {
  const params = new URLSearchParams(search);
  const sciezka = pathname.replace(/\/+$/, "") || "/";
  if (params.get("widok") === "panel") return { view: "panel" };
  if (sciezka === SCIEZKA.aplikacja) return { view: "login" };
  if (sciezka === SCIEZKA.stronaProduktu) return { view: "landing" };
  if (sciezka === "/" && !oknoAplikacji && !WEJSCIE_DO_APLIKACJI.some((nazwa) => params.has(nazwa))) {
    return { view: "landing" };
  }
  if (sciezka === SCIEZKA.czat) return trasaCzatu(null, params);
  if (sciezka === SCIEZKA.piaskownica) return { view: "demo" };
  // Portal ma własne trasowanie (src/portal/trasy.ts).
  if (sciezka === SCIEZKA.portal || pathname.startsWith(`${SCIEZKA.portal}/`)) return { view: "portal" };
  const conversation = pathname.match(CONVERSATION);
  if (conversation) return trasaCzatu(conversation[1], params);
  const module = pathname.match(MODULE);
  if (module) {
    // Czat jest w pasku jedną z pozycji i nazywa się tak samo jak moduły, ale w rejestrze
    // modułem nie jest. Bez tego /m/czat kończyło się planszą „moduł nie jest zainstalowany”.
    if (CZAT.has(module[1])) return { view: "chat", conversationId: null };
    return { view: "module", moduleId: module[1] };
  }
  // „/” poza stroną produktu to start aplikacji (okno aplikacji, skróty, udostępnianie, chmura),
  // a „/share-target” odbiera plik udostępniony z innej aplikacji: oba otwierają czat.
  if (sciezka === "/" || sciezka === UDOSTEPNIANIE) return { view: "chat", conversationId: null };
  // Literówka w adresie nie ma wpuszczać do czatu ani na logowanie.
  return { view: "notFound", sciezka: pathname };
}

/**
 * Adres strony produktu dla odnośnika „Strona produktu”: w przeglądarce „/” (adres kanoniczny),
 * w oknie aplikacji „/start” – tam „/” jest startem aplikacji, nie stroną.
 */
export function adresStronyProduktu(oknoAplikacji: boolean): string {
  return oknoAplikacji ? SCIEZKA.stronaProduktu : "/";
}

export function routePath(route: Route): string {
  switch (route.view) {
    case "panel":
      return "/?widok=panel";
    case "login":
      return SCIEZKA.aplikacja;
    case "landing":
      return SCIEZKA.stronaProduktu;
    case "demo":
      return SCIEZKA.piaskownica;
    case "portal":
      return SCIEZKA.portal;
    case "module":
      return `/m/${route.moduleId}`;
    case "chat": {
      const baza = route.conversationId ? `/c/${route.conversationId}` : SCIEZKA.czat;
      if (!route.obok) return baza;
      return `${baza}?${PARAMETR_OBOK}=${route.obok.rodzaj === "modul" ? PRZEDROSTEK_MODULU : ""}${route.obok.id}`;
    }
    case "notFound":
      return route.sciezka;
  }
}

/** Ekran dla trasy. Niezalogowany użytkownik pod adresem aplikacji trafia na logowanie. */
export function resolveScreen(route: Route, loggedIn: boolean): Screen {
  if (route.view === "panel") return "panel";
  if (route.view === "landing") return "landing";
  if (loggedIn) return "app";
  // „Wypróbuj” to wejście do tej samej aplikacji na koncie próbnym, nie osobny pokaz.
  if (route.view === "demo") return "demo";
  return "login";
}

/**
 * Adresy wydane wcześniej, które prowadzą dziś gdzie indziej; zapytanie przechodzi bez zmian.
 * `/portal/grupa?zaproszenie=…` — stary odsyłacz zaproszenia do Grupy: portal takiej strony nie
 * miał (404), a zaproszenie przyjmuje się w module Płatności. Token przechodzi przy tym do
 * fragmentu adresu (`#zaproszenie=…`), tak jak w nowych odsyłaczach — dalej nie trafia do serwera.
 */
const PRZENIESIONE = new Map<string, string>([["/portal/grupa", "/m/platnosci"]]);
const PARAMETR_ZAPROSZENIA = "zaproszenie";

/** Adres docelowy dla adresu przeniesionego albo `null`, gdy adres jest aktualny. */
export function przeniesienie(pathname: string, search: string): string | null {
  const cel = PRZENIESIONE.get(pathname.replace(/\/+$/, "") || "/");
  if (cel === undefined) return null;
  const parametry = new URLSearchParams(search);
  const token = parametry.get(PARAMETR_ZAPROSZENIA);
  if (token === null) return `${cel}${search}`;
  parametry.delete(PARAMETR_ZAPROSZENIA);
  const zapytanie = parametry.toString();
  return `${cel}${zapytanie ? `?${zapytanie}` : ""}#${new URLSearchParams({ [PARAMETR_ZAPROSZENIA]: token })}`;
}

/** Bezpieczny adres powrotu po zalogowaniu (tylko ścieżka w tej witrynie). */
export function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}

// --- Układ paneli okna roboczego a adres ---

function trasaZawartosci(z: ZawartoscPanelu | undefined): Route | null {
  if (z?.rodzaj === "rozmowa") return { view: "chat", conversationId: z.id };
  if (z?.rodzaj === "modul") return { view: "module", moduleId: z.modul };
  return null;
}

/**
 * Panel, który adres opisuje jako główny: pierwszy z rozmową albo modułem (plik, terminal i podgląd
 * strony nie mają adresu). `null`, gdy żaden panel nie ma adresu.
 */
export function indeksGlownegoPanelu(uklad: UkladPaneli): IndeksPanelu | null {
  return ([0, 1] as const).find((i) => trasaZawartosci(uklad.panele[i]) !== null) ?? null;
}

/**
 * Trasa opisująca układ: panel główny jako adres, drugi panel jako `?obok=`. Drugi panel trafia
 * do adresu tylko przy głównej rozmowie i tylko wtedy, gdy jest zapisaną rozmową albo modułem.
 */
export function trasaZUkladu(uklad: UkladPaneli): Route | null {
  const glowny = indeksGlownegoPanelu(uklad);
  if (glowny === null) return null;
  const trasa = trasaZawartosci(uklad.panele[glowny]);
  if (trasa?.view !== "chat") return trasa;
  const inny = uklad.panele[glowny === 0 ? 1 : 0];
  const obok: Obok | undefined =
    inny?.rodzaj === "rozmowa" && inny.id && inny.id !== trasa.conversationId
      ? { rodzaj: "rozmowa", id: inny.id }
      : inny?.rodzaj === "modul"
        ? { rodzaj: "modul", id: inny.modul }
        : undefined;
  return obok ? { ...trasa, obok } : trasa;
}

/** Adres układu; `null`, gdy układ nie ma adresu. */
export function adresZUkladu(uklad: UkladPaneli): string | null {
  const trasa = trasaZUkladu(uklad);
  return trasa ? routePath(trasa) : null;
}

/** Układ opisany adresem czatu albo modułu; `null` dla innych tras. */
export function ukladZTrasy(route: Route): UkladPaneli | null {
  let panele: UkladPaneli["panele"];
  if (route.view === "module") {
    panele = [{ rodzaj: "modul", modul: route.moduleId }];
  } else if (route.view === "chat") {
    const glowny: ZawartoscPanelu = { rodzaj: "rozmowa", id: route.conversationId };
    if (!route.obok) panele = [glowny];
    else {
      const drugi: ZawartoscPanelu =
        route.obok.rodzaj === "modul" ? { rodzaj: "modul", modul: route.obok.id } : { rodzaj: "rozmowa", id: route.obok.id };
      panele = [glowny, drugi];
    }
  } else {
    return null;
  }
  return { panele, proporcja: PROPORCJA_DOMYSLNA, aktywny: 0 };
}
