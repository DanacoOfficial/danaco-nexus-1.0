// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/route.test.ts
// Responsibility:   Implements route.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from "vitest";
import {
  adresStronyProduktu,
  adresZUkladu,
  indeksGlownegoPanelu,
  parseRoute,
  resolveScreen,
  routePath,
  safeNext,
  trasaZUkladu,
  ukladZTrasy,
} from "../shell/route";
import type { UkladPaneli } from "../shell/panels/model";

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

  // Ta sama lista co w `backend/tests/test_markers.py` (biała lista tras aplikacji poza portalem).
  it("biała lista tras aplikacji: każda trasa jest rozpoznana, a nie notFound", () => {
    const ZNANE = ["/", "/start", "/zaloguj", "/czat", `/c/${ID}`, "/m/pliki", "/m/deep-research/", "/share-target"];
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

describe("safeNext", () => {
  it("przepuszcza tylko ścieżki tej witryny", () => {
    expect(safeNext("/m/urzadzenia")).toBe("/m/urzadzenia");
    expect(safeNext(`/c/${ID}`)).toBe(`/c/${ID}`);
    expect(safeNext("cloud")).toBeNull();
    expect(safeNext("/\t/zly.example")).toBeNull();
    expect(safeNext("/\n/zly.example")).toBeNull();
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

const ID2 = "9a7e6d5c-4b3a-4c2d-8e1f-0a9b8c7d6e5f";

describe("parametr ?obok=", () => {
  it("rozmowa obok przy rozmowie i przy nowym czacie", () => {
    expect(parseRoute(`/c/${ID}`, `?obok=${ID2}`)).toEqual({
      view: "chat",
      conversationId: ID,
      obok: { rodzaj: "rozmowa", id: ID2 },
    });
    expect(parseRoute("/czat", `?obok=${ID2}`)).toEqual({
      view: "chat",
      conversationId: null,
      obok: { rodzaj: "rozmowa", id: ID2 },
    });
  });

  it("moduł obok: m:<id>", () => {
    expect(parseRoute(`/c/${ID}`, "?obok=m:pliki")).toEqual({
      view: "chat",
      conversationId: ID,
      obok: { rodzaj: "modul", id: "pliki" },
    });
  });

  it("nieprawidłowa wartość jest ignorowana, trasa zostaje bez obok", () => {
    const nieprawidlowe = [
      "",
      "abc",
      "nie-uuid",
      `${ID2}x`,
      "m:",
      "m:../x",
      "m:Pliki",
      `m:${"a".repeat(41)}`,
      "m:czat",
      "m:chat",
      "javascript:alert(1)",
      "//obcy.example",
      ID, // ta sama rozmowa co główna
    ];
    for (const wartosc of nieprawidlowe) {
      expect(parseRoute(`/c/${ID}`, `?obok=${encodeURIComponent(wartosc)}`), wartosc).toEqual({
        view: "chat",
        conversationId: ID,
      });
    }
  });

  it("nie poluzowuje białej listy: obok nie zmienia adresów spoza niej", () => {
    expect(parseRoute("/cokolwiek", `?obok=${ID2}`)).toEqual({ view: "notFound", sciezka: "/cokolwiek" });
    expect(parseRoute("/c/nie-uuid", `?obok=${ID2}`)).toEqual({ view: "notFound", sciezka: "/c/nie-uuid" });
    expect(parseRoute("/czatt", "?obok=m:pliki")).toEqual({ view: "notFound", sciezka: "/czatt" });
    expect(parseRoute("/start", `?obok=${ID2}`)).toEqual({ view: "landing" });
    expect(parseRoute("/zaloguj", `?obok=${ID2}`)).toEqual({ view: "login" });
    // Moduł nie przyjmuje obok: parametr dotyczy tras czatu.
    expect(parseRoute("/m/pliki", `?obok=${ID2}`)).toEqual({ view: "module", moduleId: "pliki" });
  });

  it("routePath odwraca parseRoute", () => {
    for (const [sciezka, zapytanie] of [
      ["/czat", `?obok=${ID2}`],
      [`/c/${ID}`, `?obok=${ID2}`],
      [`/c/${ID}`, "?obok=m:kod"],
    ] as const) {
      expect(routePath(parseRoute(sciezka, zapytanie))).toBe(`${sciezka}${zapytanie}`);
    }
  });
});

describe("układ paneli a adres", () => {
  const uklad = (panele: UkladPaneli["panele"], aktywny: 0 | 1 = 0): UkladPaneli => ({ panele, proporcja: 0.5, aktywny });

  it("adres z układu: pierwszy panel z adresem jest główny, drugi to obok", () => {
    expect(adresZUkladu(uklad([{ rodzaj: "rozmowa", id: ID }]))).toBe(`/c/${ID}`);
    expect(adresZUkladu(uklad([{ rodzaj: "rozmowa", id: ID }, { rodzaj: "rozmowa", id: ID2 }]))).toBe(`/c/${ID}?obok=${ID2}`);
    expect(adresZUkladu(uklad([{ rodzaj: "rozmowa", id: ID }, { rodzaj: "modul", modul: "pliki" }]))).toBe(`/c/${ID}?obok=m:pliki`);
    expect(adresZUkladu(uklad([{ rodzaj: "rozmowa", id: null }, { rodzaj: "rozmowa", id: ID2 }]))).toBe(`/czat?obok=${ID2}`);
  });

  it("panel bez adresu (plik, terminal, podgląd, nowa rozmowa obok) nie trafia do adresu", () => {
    expect(adresZUkladu(uklad([{ rodzaj: "rozmowa", id: ID }, { rodzaj: "terminal" }]))).toBe(`/c/${ID}`);
    expect(adresZUkladu(uklad([{ rodzaj: "rozmowa", id: ID }, { rodzaj: "rozmowa", id: null }]))).toBe(`/c/${ID}`);
    expect(adresZUkladu(uklad([{ rodzaj: "terminal" }, { rodzaj: "rozmowa", id: ID }], 1))).toBe(`/c/${ID}`);
    expect(indeksGlownegoPanelu(uklad([{ rodzaj: "terminal" }, { rodzaj: "rozmowa", id: ID }]))).toBe(1);
    expect(trasaZUkladu(uklad([{ rodzaj: "terminal" }, { rodzaj: "preview-www", adres: "/x" }]))).toBeNull();
  });

  it("moduł jako panel główny nie niesie obok", () => {
    expect(adresZUkladu(uklad([{ rodzaj: "modul", modul: "kod" }, { rodzaj: "rozmowa", id: ID }]))).toBe("/m/kod");
  });

  it("dwie takie same rozmowy dają adres bez obok", () => {
    expect(adresZUkladu(uklad([{ rodzaj: "rozmowa", id: ID }, { rodzaj: "rozmowa", id: ID }]))).toBe(`/c/${ID}`);
  });

  it("układ z adresu: jeden albo dwa panele, aktywny lewy", () => {
    expect(ukladZTrasy(parseRoute(`/c/${ID}`, ""))).toEqual(uklad([{ rodzaj: "rozmowa", id: ID }]));
    expect(ukladZTrasy(parseRoute(`/c/${ID}`, `?obok=${ID2}`))).toEqual(
      uklad([{ rodzaj: "rozmowa", id: ID }, { rodzaj: "rozmowa", id: ID2 }]),
    );
    expect(ukladZTrasy(parseRoute("/czat", "?obok=m:pliki"))).toEqual(
      uklad([{ rodzaj: "rozmowa", id: null }, { rodzaj: "modul", modul: "pliki" }]),
    );
    expect(ukladZTrasy(parseRoute("/m/kod", ""))).toEqual(uklad([{ rodzaj: "modul", modul: "kod" }]));
    expect(ukladZTrasy(parseRoute("/start", ""))).toBeNull();
    expect(ukladZTrasy(parseRoute("/cokolwiek", ""))).toBeNull();
  });

  it("adres i układ są wzajemnie odwrotne", () => {
    for (const [sciezka, zapytanie] of [
      [`/c/${ID}`, ""],
      [`/c/${ID}`, `?obok=${ID2}`],
      ["/czat", "?obok=m:pliki"],
      ["/m/kod", ""],
    ] as const) {
      const trasa = parseRoute(sciezka, zapytanie);
      expect(adresZUkladu(ukladZTrasy(trasa)!)).toBe(`${sciezka}${zapytanie}`);
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
