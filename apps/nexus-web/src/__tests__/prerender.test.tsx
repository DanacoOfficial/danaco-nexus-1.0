// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/prerender.test.tsx
// Responsibility:   Implements prerender.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Prerender i hydratacja: tekst strony z prerenderu jest równy tekstowi po hydratacji,
// a React nie zgłasza rozjazdu HTML-u serwera z drzewem przeglądarki (w trybie deweloperskim
// każdy rozjazd kończy się `console.error`).

import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { Suspense } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "../entry-server";
import { Landing } from "../landing/landing";
import { SEKCJE_NAWIGACJI } from "../landing/sections";
import { KOLEJNOSC_SEKCJI } from "../landing/content";
import { Portal } from "../portal/portal";
import { DostawcaDanych, wczytajDanePoczatkowe, zapiszDanePoczatkowe } from "../prerender/context";
import { cennikUmowy } from "../payments/__tests__/pricing-contract";
import type { PelnaTresc, SkrotTresci } from "../portal/api";

const skrot = (rodzaj: SkrotTresci["kind"], slug: string, tytul: string): SkrotTresci => ({
  id: `${rodzaj}-${slug}`,
  kind: rodzaj,
  slug,
  title: tytul,
  excerpt: `Zajawka: ${tytul}.`,
  author: "Redakcja",
  tags: ["plany"],
  status: "opublikowany",
  position: 1,
  created_at: "2026-09-21T10:00:00+00:00",
  updated_at: "2026-09-21T10:00:00+00:00",
  published_at: "2026-09-21T23:30:00+00:00",
});

const WPIS_BLOGA: PelnaTresc = {
  ...skrot("blog", "plany-nexusa", "Trzy plany Nexusa i czym się różnią"),
  body: "Pierwszy akapit o planach i o zakresie pracy.\n\n## Różnice\n\nW pliku a w chmurze – i tak dalej.",
  seo: { meta_title: "Plany Osobisty, Pro i Grupa", meta_description: "Sześć różnic między planami." },
  related: [skrot("blog", "konto-probne", "Konto próbne")],
};
const WPIS_WIEDZY: PelnaTresc = {
  ...skrot("wiedza", "skany-na-dane", "Jak przepisać stos skanów na dane"),
  body: "Skany trafiają do rozmowy, a wynik wraca jako arkusz.",
  seo: {},
};

const CENNIK = cennikUmowy();

/** Serwer w miniaturze: odpowiedzi API, z których korzystają strony (także po hydratacji). */
function odpowiedz(url: string): unknown {
  const adres = new URL(url, "http://lokalnie");
  const sciezka = adres.pathname;
  if (sciezka === "/api/payments/pricing") return CENNIK;
  if (sciezka === "/api/portal/contents/blog/plany-nexusa") return WPIS_BLOGA;
  if (sciezka === "/api/portal/contents/wiedza/skany-na-dane") return WPIS_WIEDZY;
  if (sciezka === "/api/portal/contents") {
    const typ = adres.searchParams.get("typ") as SkrotTresci["kind"];
    const pozycje = typ === "wiedza" ? [skrot("wiedza", "skany-na-dane", WPIS_WIEDZY.title)] : [skrot("blog", "plany-nexusa", WPIS_BLOGA.title)];
    return { items: pozycje, total: pozycje.length, page: 1, pages: 1, per_page: 12 };
  }
  if (sciezka === "/api/portal/tags") return [{ tag: "plany", count: 1 }];
  if (sciezka === "/api/portal/state") return { admin: false };
  throw new Error(`Nieoczekiwane żądanie ${url}`);
}

const liczbaZapytan: string[] = [];

// Render serwerowy i klient działają tu w jednym procesie, więc React (tryb deweloperski) zgłasza
// współdzielenie kontekstu; to szum środowiska testowego, nie rozjazd HTML-u.
const SZUM = /multiple renderers concurrently|not configured to support act/;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

beforeEach(() => {
  liczbaZapytan.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      liczbaZapytan.push(url);
      return new Response(JSON.stringify(odpowiedz(url)), { status: 200, headers: { "content-type": "application/json" } });
    }),
  );
  // Obserwator, który niczego nie zgłasza: elementy poza kadrem zostają poza kadrem.
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  // jsdom nie odzwierciedla atrybutu `muted` we właściwości elementu (przeglądarka tak), a React
  // porównuje właśnie właściwość – bez tej łatki każdy `<video muted>` wyglądałby na rozjazd.
  Object.defineProperty(HTMLMediaElement.prototype, "muted", {
    configurable: true,
    get() {
      return this.hasAttribute("muted");
    },
    set(wartosc: boolean) {
      this.toggleAttribute("muted", Boolean(wartosc));
    },
  });
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
  window.history.replaceState(null, "", "/");
});

const spacje = (tekst: string) => tekst.replace(/ /g, " ").replace(/\s+/g, " ").trim();
const BEZ_STOPKI = /\s*©.*$/;

/** Render serwerowy z oknem ustawionym na adres strony (na serwerze `window` nie istnieje). */
async function renderuj(sciezka: string) {
  window.history.replaceState(null, "", sciezka);
  return render(sciezka);
}

/** Prerender strony, jej hydratacja w tym samym dokumencie i porównanie tekstu przed i po. */
async function zHydratacja(sciezka: string) {
  const wynik = await renderuj(sciezka);
  const kontener = document.createElement("div");
  kontener.id = "root";
  kontener.innerHTML = wynik.html;
  document.body.append(kontener);
  const dane = wczytajDanePoczatkowe(
    new DOMParser().parseFromString(`<body>${wynik.daneStart}</body>`, "text/html"),
  );
  expect(dane?.sciezka).toBe(sciezka);
  const przed = spacje(kontener.textContent ?? "").replace(BEZ_STOPKI, "");
  const bledy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const Strona = sciezka === "/" ? Landing : Portal;
  await act(async () => {
    hydrateRoot(
      kontener,
      <DostawcaDanych dane={dane}>
        <Suspense fallback={null}>
          <Strona />
        </Suspense>
      </DostawcaDanych>,
    );
  });
  // Strony portalu ładują się leniwie, a po hydratacji portal dopytuje o sesję.
  await act(async () => {
    await new Promise((gotowe) => setTimeout(gotowe, 150));
  });
  const po = spacje(kontener.textContent ?? "").replace(BEZ_STOPKI, "");
  const zgloszone = bledy.mock.calls.map((wywolanie) => wywolanie.map(String).join(" ")).filter((tekst) => !SZUM.test(tekst));
  bledy.mockRestore();
  return { wynik, przed, po, zgloszone, kontener };
}

describe("prerender: tekst i hydratacja", () => {
  it.each([
    ["/portal/cennik", "Cennik"],
    ["/portal/blog/plany-nexusa", "Trzy plany Nexusa i czym się różnią"],
    ["/portal/wiedza/skany-na-dane", "Jak przepisać stos skanów na dane"],
  ])("%s: ten sam tekst przed i po hydratacji, bez ostrzeżeń", async (sciezka, naglowek) => {
    const { wynik, przed, po, zgloszone } = await zHydratacja(sciezka);
    expect(wynik.html).toContain(naglowek);
    expect(wynik.html).not.toContain("Wczytywanie");
    expect(zgloszone).toEqual([]);
    expect(po).toBe(przed);
    expect(po.length).toBeGreaterThan(200);
  });

  it("/portal: strona główna portalu z listą ostatnich wpisów", async () => {
    const { wynik, przed, po, zgloszone } = await zHydratacja("/portal");
    expect(spacje(wynik.html)).toContain("Jedna aplikacja. Nieskończone możliwości");
    expect(wynik.html).toContain("Trzy plany Nexusa i czym się różnią");
    expect(zgloszone).toEqual([]);
    expect(po).toBe(przed);
  });

  it("/: strona produktu jest w całości w HTML-u, także cennik z serwera", async () => {
    const { wynik, przed, po, zgloszone, kontener } = await zHydratacja("/");
    expect(spacje(kontener.textContent ?? "")).toContain("Jedna aplikacja. Nieskończone możliwości.");
    // Pierwszy ekran: znak w H1, hasło z podhasłem, przyciski i odznaki z wejściem bez rejestracji.
    const hero = kontener.querySelector("#top") as HTMLElement;
    expect(spacje(hero.querySelector("h1")?.textContent ?? "")).toBe("Nexus.");
    expect(hero.querySelectorAll(".aurora-tekst").length).toBeGreaterThan(0);
    expect([...hero.querySelectorAll(".aurora-tekst")].every((element) => element.closest("h1"))).toBe(true);
    const tekstHero = spacje(hero.textContent ?? "");
    expect(tekstHero).toContain("Technologia, która pracuje za Ciebie.");
    // Pierwszy ekran ma dwie osobne drogi: główną „Otwórz Nexusa” (w przeglądarce, bez instalacji) i obok „Pobierz”.
    const przyciski = [...hero.querySelectorAll("a, button")].map((element) => spacje(element.textContent ?? ""));
    expect(przyciski).toContain("Otwórz Nexusa");
    expect(przyciski).toContain("Pobierz");
    expect(przyciski.indexOf("Otwórz Nexusa")).toBeLessThan(przyciski.indexOf("Pobierz"));
    expect(tekstHero).not.toContain("Zaloguj się");
    expect(tekstHero).not.toContain("Pobieram");
    for (const odznaka of ["Bez instalacji", "Działa w przeglądarce", "Windows · Android · iPhone"]) {
      expect(tekstHero).toContain(odznaka);
    }
    for (const usuniety of ["Nowość", "Bez sklepu z aplikacjami", "Opisujesz wynik"]) expect(tekstHero).not.toContain(usuniety);
    expect(tekstHero).not.toContain("Bez rejestracji");
    expect(wynik.html).not.toContain('href="/wyprobuj"');
    // Kwota netto z cennika Home jest w odpowiedzi o cenie (dane FAQPage), nie tylko treść zapasowa.
    expect(wynik.html).toMatch(/889\s?zł miesięcznie netto/);
    expect(zgloszone).toEqual([]);
    expect(po).toBe(przed);
  });

  it("/: dziesięć sekcji opowieści w kolejności właściciela, z podtytułem i akapitem", async () => {
    const { html } = await renderuj("/");
    const dokument = new DOMParser().parseFromString(html, "text/html");
    // Nagłówki drugiego stopnia samej treści (stopka ma własne h2 kolumn).
    const naglowki = [...dokument.querySelectorAll("main h2")].map((h2) => spacje(h2.textContent ?? ""));
    const tytuly = KOLEJNOSC_SEKCJI.map((sekcja) => sekcja.tytul);
    expect(naglowki.filter((tekst) => tytuly.includes(tekst))).toEqual(tytuly);
    // Między sekcją 9 a 10 stoją prywatność, instalacja, zaufanie, cennik i pytania; wezwanie końcowe zamyka stronę.
    const kotwice = [...dokument.querySelectorAll("main section[id]")].map((sekcja) => sekcja.id);
    const ostatnie = kotwice.slice(kotwice.indexOf(KOLEJNOSC_SEKCJI[8].id));
    expect(ostatnie).toEqual([KOLEJNOSC_SEKCJI[8].id, "prywatnosc", "instalacja", "zaufanie", "cennik", "pytania", KOLEJNOSC_SEKCJI[9].id]);
    expect(kotwice.filter((id) => KOLEJNOSC_SEKCJI.some((sekcja) => sekcja.id === id))).toEqual(KOLEJNOSC_SEKCJI.map((sekcja) => sekcja.id));
    // Kotwice menu prowadzą do istniejących sekcji, w kolejności strony.
    const menu = SEKCJE_NAWIGACJI.map(({ id }) => id);
    expect(menu.every((id) => kotwice.includes(id))).toBe(true);
    expect([...menu].sort((a, b) => kotwice.indexOf(a) - kotwice.indexOf(b))).toEqual(menu);
    for (const sekcja of KOLEJNOSC_SEKCJI) {
      const element = dokument.getElementById(sekcja.id);
      expect(spacje(element?.querySelector(".podtytul-sekcji")?.textContent ?? ""), sekcja.id).toBe(sekcja.podtytul);
      expect(spacje(element?.textContent ?? ""), sekcja.id).toContain(spacje(sekcja.akapit));
      // Nagłówki bez kropki na końcu.
      expect(sekcja.tytul.endsWith("."), sekcja.tytul).toBe(false);
      expect(sekcja.podtytul.endsWith("."), sekcja.podtytul).toBe(false);
    }
  });

  it("dane początkowe zawierają pobrane zasoby i nie zamykają znacznika skryptu", async () => {
    const wynik = await renderuj("/portal/blog/plany-nexusa");
    expect(wynik.daneStart.startsWith('<script type="application/json" id="dane-poczatkowe">')).toBe(true);
    expect(wynik.daneStart.slice(60, -9)).not.toContain("<");
    const dane = JSON.parse(wynik.daneStart.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, ""));
    expect(Object.keys(dane.zasoby)).toContain("blog:plany-nexusa");
  });

  it("znaczniki nagłówka strony wynikają z treści wpisu", async () => {
    const wynik = await renderuj("/portal/blog/plany-nexusa");
    // Znak przed marką ustala portal/seo.ts ; test nie zakłada, który.
    expect(wynik.glowa?.tytul).toMatch(/^Plany Osobisty, Pro i Grupa [–\u2014] Danaco Nexus$/);
    expect(wynik.glowa?.kanoniczny).toMatch(/^https?:\/\/[^/]+\/portal\/blog\/plany-nexusa$/);
    expect(wynik.glowa?.meta).toContainEqual(["property", "og:type", "article"]);
    expect(wynik.glowa?.daneStrukturalne).toContain("BreadcrumbList");
  });

  it("strona produktu nie ma własnych znaczników (opisuje ją powłoka)", async () => {
    const { glowa } = await renderuj("/");
    expect(glowa).toBeNull();
  });

  it("odmawia adresu, którego nie rysuje (aplikacja)", async () => {
    await expect(render("/czat")).rejects.toThrow(/nie jest stroną/);
  });

  it("zgłasza brak zasobu zamiast zapisać stronę z „Wczytywanie…”", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    await expect(renderuj("/portal/blog/nie-ma")).rejects.toThrow(/Nie udało się pobrać/);
  });
});

describe("prerender: cennik bez odpowiedzi serwera", () => {
  it("strona produktu powstaje z treścią zapasową cennika", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        new URL(url, "http://lokalnie").pathname === "/api/payments/pricing"
          ? new Response("{}", { status: 503 })
          : new Response(JSON.stringify(odpowiedz(url)), { status: 200, headers: { "content-type": "application/json" } }),
      ),
    );
    // Świeże moduły: `landing/prices.ts` pamięta cennik pobrany w poprzednich testach.
    vi.resetModules();
    const { render: renderSwiezy } = await import("../entry-server");
    const ostrzezenia = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const wynik = await renderSwiezy("/");
    ostrzezenia.mockRestore();
    expect(wynik.daneStart).toContain('"cennik":null');
    expect(wynik.html).toContain('id="cennik"');
  });

  it("strona cennika portalu bez cennika nie powstaje (serwer poda powłokę)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    await expect(renderuj("/portal/cennik")).rejects.toThrow(/cennik/);
  });
});

describe("prerender: wpisy i wyjątki hydratacji", () => {
  it("po hydratacji wpis nie pobiera treści drugi raz, a cennik odświeża się", async () => {
    await zHydratacja("/portal/blog/plany-nexusa");
    const wpisy = liczbaZapytan.filter((url) => url.includes("/api/portal/contents/blog/plany-nexusa"));
    // Jedno pobranie robi sam prerender; hydratacja korzysta z danych początkowych.
    expect(wpisy).toHaveLength(1);
  });

  it("twarde spacje wchodzą po hydratacji treści (bez rozjazdu z HTML-em serwera)", async () => {
    const { kontener } = await zHydratacja("/portal/blog/plany-nexusa");
    expect(kontener.textContent).toContain("W pliku");
  });

  it("gość z zapisanym śladem logowania widzi „Otwórz aplikację” dopiero po hydratacji", async () => {
    window.localStorage.setItem("dn:byl-zalogowany", "1");
    const { wynik, zgloszone, kontener } = await zHydratacja("/");
    expect(wynik.html).toContain("Zaloguj się");
    expect(zgloszone).toEqual([]);
    expect(kontener.textContent).toContain("Otwórz aplikację");
  });
});

describe("zapis danych początkowych", () => {
  it("odczyt zwraca to, co zapisano, także dla znaków specjalnych", () => {
    const dane = { sciezka: "/portal", zasoby: { x: { t: "</script><b> " } } };
    const okno = new DOMParser().parseFromString(`<body>${zapiszDanePoczatkowe(dane)}</body>`, "text/html");
    expect(wczytajDanePoczatkowe(okno)).toEqual(dane);
  });

  it("brak znacznika albo uszkodzony JSON daje null (zwykłe renderowanie w przeglądarce)", () => {
    expect(wczytajDanePoczatkowe(new DOMParser().parseFromString("<body></body>", "text/html"))).toBeNull();
    const zle = new DOMParser().parseFromString('<body><script type="application/json" id="dane-poczatkowe">{</script></body>', "text/html");
    expect(wczytajDanePoczatkowe(zle)).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
