// Trasy aplikacji: strona startowa, logowanie, czat, moduły i kompaktowy panel (funkcje czyste).

export type Route =
  | { view: "panel" }
  | { view: "login" }
  | { view: "landing" }
  | { view: "portal" }
  | { view: "demo" }
  | { view: "chat"; conversationId: string | null }
  | { view: "module"; moduleId: string }
  /** Adres spoza białej listy tras aplikacji – ekran „Nie znaleziono strony”. */
  | { view: "notFound"; sciezka: string };

/** Co faktycznie pokazać dla trasy i stanu logowania. */
export type Screen = "panel" | "landing" | "demo" | "login" | "app";

const CONVERSATION = /^\/c\/([0-9a-f-]{36})\/?$/;
const MODULE = /^\/m\/([a-z0-9][a-z0-9-]{0,39})\/?$/;
const CZAT = new Set(["czat", "chat", "rozmowa"]);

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
  if (sciezka === SCIEZKA.czat) return { view: "chat", conversationId: null };
  if (sciezka === SCIEZKA.piaskownica) return { view: "demo" };
  // Portal ma własne trasowanie (src/portal/trasy.ts).
  if (sciezka === SCIEZKA.portal || pathname.startsWith(`${SCIEZKA.portal}/`)) return { view: "portal" };
  const conversation = pathname.match(CONVERSATION);
  if (conversation) return { view: "chat", conversationId: conversation[1] };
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
    case "chat":
      return route.conversationId ? `/c/${route.conversationId}` : SCIEZKA.czat;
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
