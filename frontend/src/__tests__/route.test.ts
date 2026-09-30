import { describe, expect, it } from "vitest";
import { adresStronyProduktu, parseRoute, przeniesienie, resolveScreen, routePath, safeNext } from "../shell/route";

const ID = "0b8f3c1e-3c52-4d0f-9d61-8c1a2b3c4d5e";

describe("parseRoute", () => {
  it("rozpoznaje trasy aplikacji", () => {
    expect(parseRoute("/czat", "")).toEqual({ view: "chat", conversationId: null });
    expect(parseRoute(`/c/${ID}`, "")).toEqual({ view: "chat", conversationId: ID });
    expect(parseRoute("/m/urzadzenia", "")).toEqual({ view: "module", moduleId: "urzadzenia" });
    expect(parseRoute("/m/deep-research/", "")).toEqual({ view: "module", moduleId: "deep-research" });
    // W pasku „Czat” stoi obok modułów, więc adres /m/czat jest naturalny — ma prowadzić
    // do rozmowy, a nie do planszy „moduł nie jest zainstalowany”.
    for (const nazwa of ["czat", "chat", "rozmowa"]) {
      expect(parseRoute(`/m/${nazwa}`, "")).toEqual({ view: "chat", conversationId: null });
    }
    expect(parseRoute("/zaloguj", "?next=/m/kod")).toEqual({ view: "login" });
    expect(parseRoute("/start", "")).toEqual({ view: "landing" });
  });

  it("tryb osadzony ma pierwszeństwo przed ścieżką", () => {
    expect(parseRoute("/", "?widok=panel")).toEqual({ view: "panel" });
    expect(parseRoute("/", "?source=pwa&widok=panel")).toEqual({ view: "panel" });
    expect(parseRoute("/", "?widok=inny")).toEqual({ view: "landing" });
  });

  it("„/” w przeglądarce to strona produktu, także ze znacznikami kampanii", () => {
    expect(parseRoute("/", "")).toEqual({ view: "landing" });
    expect(parseRoute("/", "?utm_source=facebook")).toEqual({ view: "landing" });
  });

  it("„/” jest wejściem do aplikacji przy starcie, skrótach, udostępnianiu i powrocie z chmury", () => {
    for (const zapytanie of ["?source=pwa", "?source=shortcut", "?share=1", "?tekst=abc", "?next=cloud"]) {
      expect(parseRoute("/", zapytanie)).toEqual({ view: "chat", conversationId: null });
    }
  });

  it("w oknie aplikacji na Androida i komputer „/” otwiera aplikację", () => {
    expect(parseRoute("/", "", true)).toEqual({ view: "chat", conversationId: null });
    expect(parseRoute("/start", "", true)).toEqual({ view: "landing" });
  });

  it("adresy spoza białej listy to trasa notFound, a nie czat", () => {
    expect(parseRoute("/c/nie-uuid", "")).toEqual({ view: "notFound", sciezka: "/c/nie-uuid" });
    expect(parseRoute("/m/../x", "")).toEqual({ view: "notFound", sciezka: "/m/../x" });
    expect(parseRoute("/cokolwiek", "")).toEqual({ view: "notFound", sciezka: "/cokolwiek" });
    expect(parseRoute("/czatt", "")).toEqual({ view: "notFound", sciezka: "/czatt" });
    expect(parseRoute("/m/", "")).toEqual({ view: "notFound", sciezka: "/m/" });
  });

  // Ta sama lista co w `backend/tests/test_znaczniki.py` (biała lista tras aplikacji poza portalem).
  it("biała lista tras aplikacji: każda trasa jest rozpoznana, a nie notFound", () => {
    const ZNANE = ["/", "/start", "/wyprobuj", "/zaloguj", "/czat", `/c/${ID}`, "/m/pliki", "/m/deep-research/", "/share-target"];
    for (const adres of ZNANE) {
      expect(parseRoute(adres, "", true).view, adres).not.toBe("notFound");
    }
    // „/” w przeglądarce to strona produktu, w oknie aplikacji – czat.
    expect(parseRoute("/", "").view).toBe("landing");
    expect(parseRoute("/share-target", "")).toEqual({ view: "chat", conversationId: null });
  });

  it("trasy portalu mają własne trasowanie, nie notFound", () => {
    expect(parseRoute("/portal", "").view).toBe("portal");
    expect(parseRoute("/portal/adres-ktorego-nie-ma", "").view).toBe("portal");
  });

  it("notFound zachowuje adres w routePath i pokazuje logowanie niezalogowanemu jak dotąd", () => {
    expect(routePath(parseRoute("/cokolwiek", ""))).toBe("/cokolwiek");
    expect(resolveScreen(parseRoute("/cokolwiek", ""), false)).toBe("login");
  });

  it("routePath odwraca parseRoute", () => {
    for (const path of ["/czat", `/c/${ID}`, "/m/urzadzenia", "/zaloguj", "/start"]) {
      expect(routePath(parseRoute(path, ""))).toBe(path);
    }
    expect(routePath({ view: "panel" })).toBe("/?widok=panel");
    expect(routePath({ view: "chat", conversationId: null })).toBe("/czat");
  });
});

describe("resolveScreen", () => {
  it("niezalogowany: strona startowa na /, logowanie dla czatu, rozmów, modułów i powrotu do chmury", () => {
    expect(resolveScreen(parseRoute("/", ""), false)).toBe("landing");
    expect(resolveScreen(parseRoute("/czat", ""), false)).toBe("login");
    expect(resolveScreen(parseRoute("/", "?next=cloud"), false)).toBe("login");
    expect(resolveScreen(parseRoute(`/c/${ID}`, ""), false)).toBe("login");
    expect(resolveScreen(parseRoute("/m/kod", ""), false)).toBe("login");
    expect(resolveScreen(parseRoute("/zaloguj", ""), false)).toBe("login");
  });

  it("zalogowany: aplikacja pod /czat; strona produktu pod / i panel dostępne zawsze", () => {
    expect(resolveScreen(parseRoute("/czat", ""), true)).toBe("app");
    expect(resolveScreen(parseRoute("/", ""), true)).toBe("landing");
    expect(resolveScreen(parseRoute("/zaloguj", ""), true)).toBe("app");
    expect(resolveScreen(parseRoute("/start", ""), true)).toBe("landing");
    expect(resolveScreen(parseRoute("/start", ""), false)).toBe("landing");
    expect(resolveScreen(parseRoute("/", "?widok=panel"), false)).toBe("panel");
  });
});

describe("przeniesienie", () => {
  it("stary odsyłacz zaproszenia do Grupy prowadzi do modułu Płatności z tokenem we fragmencie", () => {
    expect(przeniesienie("/portal/grupa", "?zaproszenie=abc")).toBe("/m/platnosci#zaproszenie=abc");
    expect(przeniesienie("/portal/grupa/", "?zaproszenie=abc")).toBe("/m/platnosci#zaproszenie=abc");
    expect(przeniesienie("/portal/grupa", "?zaproszenie=abc&z=poczta")).toBe("/m/platnosci?z=poczta#zaproszenie=abc");
    expect(przeniesienie("/portal/grupa", "")).toBe("/m/platnosci");
  });

  it("aktualne adresy zostają na miejscu", () => {
    for (const adres of ["/", "/portal", "/portal/cennik", "/m/platnosci", "/portal/grupa/x"]) {
      expect(przeniesienie(adres, "?zaproszenie=abc")).toBeNull();
    }
  });
});

describe("safeNext", () => {
  it("przepuszcza tylko ścieżki tej witryny", () => {
    expect(safeNext("/m/urzadzenia")).toBe("/m/urzadzenia");
    expect(safeNext(`/c/${ID}`)).toBe(`/c/${ID}`);
    expect(safeNext("cloud")).toBeNull();
    expect(safeNext("//zly.pl/x")).toBeNull();
    expect(safeNext("https://zly.pl")).toBeNull();
    expect(safeNext("/\\zly.pl")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});

describe("adresStronyProduktu", () => {
  it("w przeglądarce prowadzi na „/”, w oknie aplikacji na „/start”", () => {
    expect(adresStronyProduktu(false)).toBe("/");
    expect(adresStronyProduktu(true)).toBe("/start");
  });

  it("adres z przeglądarki i z okna aplikacji otwiera stronę produktu, nie aplikację", () => {
    expect(parseRoute(adresStronyProduktu(false), "", false).view).toBe("landing");
    expect(parseRoute(adresStronyProduktu(true), "", true).view).toBe("landing");
  });
});
