import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseRoute, routePath } from "../shell/route";
import { czyPortal, parsujTrase, rodzajTresci, sciezka } from "./trasy";
import { okruszki, tytulZMarka, usePozycjonowanie, witryna } from "./seo";
import { liczbaSlow, TYTUL_SEO_BLOGA, TYTUL_SEO_DOKUMENTACJI, TYTUL_SEO_WIEDZY, WSTEP_BLOGA, WSTEP_DOKUMENTACJI, WSTEP_WIEDZY } from "./strony/wstepy";
import { STRONY_AUTOROW, Wpis } from "./strony/Wpis";
import { portalApi } from "./api";
import { dataPolska, komunikat, brakSesji } from "./api";
import { ApiError } from "../api";
import { adresStronyProduktu } from "./Portal";
import { Rozwijany } from "./strony/Rozwijany";
import { DostawcaNawigacji, Odsylacz, Okruszki, Pole } from "./ui";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

describe("trasy portalu", () => {
  it("rozpoznaje strony stałe", () => {
    expect(parsujTrase("/portal")).toEqual({ strona: "glowna", slug: null, parametr: "" });
    expect(parsujTrase("/portal/").strona).toBe("glowna");
    expect(parsujTrase("/portal/oferta").strona).toBe("oferta");
    expect(parsujTrase("/portal/cennik").strona).toBe("cennik");
    expect(parsujTrase("/portal/panel").strona).toBe("panel");
    expect(parsujTrase("/portal/admin").strona).toBe("admin");
  });

  it("rozpoznaje pozycje treści", () => {
    expect(parsujTrase("/portal/blog/pierwsze-kroki")).toEqual({
      strona: "blog",
      slug: "pierwsze-kroki",
      parametr: "",
    });
    expect(parsujTrase("/portal/wiedza/ocr-dokumentow").strona).toBe("wiedza");
    expect(parsujTrase("/portal/dokumentacja/instalacja").slug).toBe("instalacja");
    expect(parsujTrase("/portal/s/regulamin")).toEqual({ strona: "strona", slug: "regulamin", parametr: "" });
  });

  it("odrzuca błędne i zbyt głębokie adresy", () => {
    expect(parsujTrase("/portal/blog/Zły Adres").strona).toBe("nieznana");
    expect(parsujTrase("/portal/blog/a/b").strona).toBe("nieznana");
    expect(parsujTrase("/portal/nie-ma").strona).toBe("nieznana");
    expect(parsujTrase("/portal/s").strona).toBe("nieznana");
  });

  it("czyta zapytanie wyszukiwania i token odzyskiwania", () => {
    expect(parsujTrase("/portal/szukaj", "?q=pompy").parametr).toBe("pompy");
    expect(parsujTrase("/portal/konto", "?token=abc123").parametr).toBe("abc123");
  });

  it("buduje adresy i rozpoznaje przynależność do portalu", () => {
    expect(sciezka("glowna")).toBe("/portal");
    expect(sciezka("blog")).toBe("/portal/blog");
    expect(sciezka("blog", "wpis")).toBe("/portal/blog/wpis");
    expect(sciezka("strona", "regulamin")).toBe("/portal/s/regulamin");
    expect(czyPortal("/portal")).toBe(true);
    expect(czyPortal("/portalowy")).toBe(false);
    expect(czyPortal("/m/kod")).toBe(false);
  });

  it("wiąże stronę z rodzajem treści w API", () => {
    expect(rodzajTresci("blog")).toBe("blog");
    expect(rodzajTresci("dokumentacja")).toBe("dokumentacja");
    expect(rodzajTresci("cennik")).toBeNull();
  });
});

describe("trasowanie aplikacji", () => {
  it("kieruje adresy /portal do portalu, nie do czatu", () => {
    expect(parseRoute("/portal", "")).toEqual({ view: "portal" });
    expect(parseRoute("/portal/blog/wpis", "")).toEqual({ view: "portal" });
    expect(routePath({ view: "portal" })).toBe("/portal");
  });

  it("nie zmienia pozostałych tras aplikacji", () => {
    expect(parseRoute("/", "")).toEqual({ view: "landing" });
    expect(parseRoute("/m/kod", "")).toEqual({ view: "module", moduleId: "kod" });
    expect(parseRoute("/start", "")).toEqual({ view: "landing" });
    // Adres spoza białej listy tras aplikacji to trasa notFound (4.11), nie czat.
    expect(parseRoute("/portalowy", "")).toEqual({ view: "notFound", sciezka: "/portalowy" });
  });
});

describe("dane strukturalne", () => {
  it("buduje okruszki z bezwzględnymi adresami", () => {
    const dane = okruszki([
      { nazwa: "Portal", sciezka: "/portal" },
      { nazwa: "Blog", sciezka: "/portal/blog" },
    ]) as { itemListElement: { position: number; item: string }[] };
    expect(dane.itemListElement[1].position).toBe(2);
    expect(dane.itemListElement[1].item).toContain("/portal/blog");
  });

  it("opisuje stronę główną portalu przez odwołania do bytów witryny, bez drugiej organizacji", () => {
    const dane = witryna();
    expect(dane).toHaveLength(1);
    expect(dane[0]["@type"]).toBe("WebPage");
    expect(dane[0].publisher).toEqual({ "@id": "http://localhost:3000/#organizacja" });
    expect(dane[0].isPartOf).toEqual({ "@id": "http://localhost:3000/#witryna" });
  });
});

function StronaProbna() {
  usePozycjonowanie({
    tytul: "Cennik",
    opis: "Plany korzystania z narzędzia.",
    sciezka: "/portal/cennik",
    dane: { "@context": "https://schema.org", "@type": "WebPage" },
  });
  return <h1>Cennik</h1>;
}

describe("metadane strony", () => {
  it("ustawia tytuł, opis, Open Graph, kanoniczny i dane strukturalne", () => {
    const { unmount } = render(<StronaProbna />);
    expect(document.title).toBe("Cennik – Danaco Nexus");
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      "Plany korzystania z narzędzia.",
    );
    expect(document.head.querySelector('meta[property="og:title"]')).not.toBeNull();
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toContain(
      "/portal/cennik",
    );
    expect(document.head.querySelector('script[type="application/ld+json"]')).not.toBeNull();
    unmount();
    expect(document.head.querySelector("[data-portal-seo]")).toBeNull();
  });
});

describe("elementy interfejsu", () => {
  it("odsyłacz portalu nawiguje bez przeładowania strony", async () => {
    const nawiguj = vi.fn();
    render(
      <DostawcaNawigacji nawiguj={nawiguj}>
        <Odsylacz adres="/portal/blog">Blog</Odsylacz>
      </DostawcaNawigacji>,
    );
    const odsylacz = screen.getByRole("link", { name: "Blog" });
    expect(odsylacz.getAttribute("href")).toBe("/portal/blog");
    odsylacz.click();
    await waitFor(() => expect(nawiguj).toHaveBeenCalledWith("/portal/blog"));
  });

  it("pole formularza ma etykietę powiązaną z kontrolką i komunikat błędu", () => {
    render(<Pole etykieta="Adres e-mail" wartosc="" naZmiane={() => {}} blad="Podaj adres." wymagane />);
    const kontrolka = screen.getByRole("textbox", { name: /Adres e-mail/ });
    expect(kontrolka.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Podaj adres.")).toBeTruthy();
  });

  it("okruszki oznaczają bieżącą stronę", () => {
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Okruszki
          pozycje={[
            { nazwa: "Portal", sciezka: "/portal" },
            { nazwa: "Blog", sciezka: "/portal/blog" },
          ]}
        />
      </DostawcaNawigacji>,
    );
    expect(screen.getByText("Blog").getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Portal" })).toBeTruthy();
  });
});

describe("powłoka portalu", () => {
  it("pokazuje nawigację, obszar treści i odsyłacz pomijający nawigację", async () => {
    vi.stubGlobal("fetch", async (adres: string) => {
      const dane = adres.includes("/konto/ja")
        ? { detail: "Wymagane logowanie." }
        : adres.includes("/stan")
          ? { registration_open: true, admin: false }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 };
      return new Response(JSON.stringify(dane), {
        status: adres.includes("/konto/ja") ? 401 : 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const { Portal } = await import("./Portal");
    render(<Portal />);
    expect(screen.getByRole("link", { name: "Przejdź do treści" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Nawigacja portalu" })).toBeTruthy();
    expect(screen.getByRole("main")).toBeTruthy();
    // Filtr typografii wiąże półpauzę z poprzednim słowem twardą spacją, więc `\s` zamiast zwykłej spacji.
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: /^Pismo, arkusz, plakat\s–\s+Nexus robi to za Ciebie$/ })).toBeTruthy(),
    );
  });

  it("trzyma pasek w jednym wierszu: krótka nawigacja i zawsze dostępne menu", async () => {
    vi.stubGlobal("fetch", async (adres: string) => {
      const dane = adres.includes("/konto/ja")
        ? { detail: "Wymagane logowanie." }
        : adres.includes("/stan")
          ? { registration_open: true, admin: false }
          : { items: [], total: 0, page: 1, pages: 1, per_page: 10 };
      return new Response(JSON.stringify(dane), {
        status: adres.includes("/konto/ja") ? 401 : 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const { Portal } = await import("./Portal");
    render(<Portal />);
    // Pasmo treści daje na nazwy 650 px; pięć pozycji zajmuje 482 px, dziewięć zajmowało 874 px
    // i spychało akcje do drugiego wiersza. Reszta mapy portalu jest pod „Menu”.
    const pasek = within(screen.getByRole("navigation", { name: "Nawigacja portalu" }));
    const nazwy = pasek.getAllByRole("link").map((odsylacz) => odsylacz.textContent);
    expect(nazwy).toEqual(["Oferta", "Funkcje", "Zastosowania", "Narzędzia agenta", "Cennik"]);
    const przyciskMenu = screen.getByRole("button", { name: "Menu" });
    expect(przyciskMenu.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(przyciskMenu);
    const menu = within(screen.getByRole("navigation", { name: "Menu portalu" }));
    for (const nazwa of ["Dokumentacja", "Blog", "Centrum wiedzy", "Kontakt"]) {
      expect(menu.getByRole("link", { name: nazwa })).toBeTruthy();
    }
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Menu" }).getAttribute("aria-expanded")).toBe("false");
  });
});

describe("puste sekcje portalu", () => {
  // Pusta sekcja radziła wcześniej „zajrzyj do dokumentacji”, a dokumentacja bywa pusta
  // tak samo — rada prowadziła donikąd. Test pilnuje, że zostają wyjścia, które działają
  // niezależnie od tego, czy redakcja zdążyła cokolwiek opublikować.
  it("blog bez wpisów podaje dwa działające wyjścia", async () => {
    vi.stubGlobal("fetch", async (adres: string) =>
      new Response(JSON.stringify(adres.includes("znaczniki") ? [] : { items: [], total: 0, page: 1, pages: 1, per_page: 9 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const { ListaWpisow } = await import("./strony/ListaWpisow");
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <ListaWpisow strona="blog" rodzaj="blog" tytul="Blog" opis="Materiały o pracy z Danaco Nexus." />
      </DostawcaNawigacji>,
    );
    await waitFor(() => expect(screen.getByText("Ta sekcja czeka na pierwsze materiały.")).toBeTruthy());
    expect(screen.getByRole("link", { name: "wypróbuj Nexusa bez rejestracji" }).getAttribute("href")).toBe("/wyprobuj");
    expect(screen.getByRole("link", { name: "napisz, czego potrzebujesz" }).getAttribute("href")).toBe("/portal/kontakt");
    expect(screen.queryByText(/Zajrzyj do dokumentacji/)).toBeNull();
  });

  it("dokumentacja bez spisu nie każe wybierać zagadnienia ze spisu", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify({ items: [], total: 0, page: 1, pages: 1, per_page: 50 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const { Dokumentacja } = await import("./strony/Dokumentacja");
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Dokumentacja slug={null} />
      </DostawcaNawigacji>,
    );
    await waitFor(() => expect(screen.getByText(/Spis dokumentacji jeszcze powstaje/)).toBeTruthy());
    expect(screen.queryByText(/Wybierz zagadnienie ze spisu obok/)).toBeNull();
    expect(screen.getByRole("link", { name: "wypróbuj Nexusa bez rejestracji" })).toBeTruthy();
  });
});

describe("pomocnicze funkcje API", () => {
  it("rozpoznaje brak sesji i przepisuje komunikat błędu", () => {
    expect(brakSesji(new ApiError(401, "Wymagane logowanie."))).toBe(true);
    expect(brakSesji(new ApiError(500, "Błąd"))).toBe(false);
    expect(komunikat(new ApiError(422, "Adres zajęty."))).toBe("Adres zajęty.");
    expect(komunikat(null, "Zapasowy")).toBe("Zapasowy");
  });

  it("formatuje datę po polsku", () => {
    expect(dataPolska("2026-09-20T10:00:00+00:00")).toContain("2026");
    expect(dataPolska(null)).toBe("");
    expect(dataPolska("nie-data")).toBe("");
  });
});

describe("odnośnik „Strona produktu”", () => {
  it("w przeglądarce prowadzi na „/”, w oknie aplikacji na „/start”", () => {
    expect(adresStronyProduktu("Mozilla/5.0 (X11; Linux x86_64) Chrome/130")).toBe("/");
    expect(adresStronyProduktu("Mozilla/5.0 (Linux; Android 14) NexusAndroid/1.4")).toBe("/start");
    expect(adresStronyProduktu("Mozilla/5.0 Electron/33.0 NexusDesktop")).toBe("/start");
    expect(adresStronyProduktu(null)).toBe("/");
  });
});

describe("Rozwijany", () => {
  const podstaw = (szeroki: boolean) =>
    vi.stubGlobal("matchMedia", (zapytanie: string) => ({
      matches: szeroki,
      media: zapytanie,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));

  it("na wąskim ekranie startuje zwinięty i rozwija się po kliknięciu nagłówka", async () => {
    podstaw(false);
    const { container } = render(
      <Rozwijany etykieta="Znaczniki" otwartyDomyslnie={false}>
        <p>treść</p>
      </Rozwijany>,
    );
    const szczegoly = container.querySelector("details") as HTMLDetailsElement;
    expect(screen.getByText("Znaczniki").tagName).toBe("SUMMARY");
    expect(szczegoly.open).toBe(false);
    szczegoly.open = true;
    fireEvent(szczegoly, new Event("toggle"));
    await waitFor(() => expect(szczegoly.open).toBe(true));
  });

  it("na szerokim ekranie jest rozwinięty na stałe", async () => {
    podstaw(true);
    const { container } = render(
      <Rozwijany etykieta="Spis treści" otwartyDomyslnie={false}>
        <p>treść</p>
      </Rozwijany>,
    );
    const szczegoly = container.querySelector("details") as HTMLDetailsElement;
    await waitFor(() => expect(szczegoly.open).toBe(true));
  });
});

describe("tytuły i wstępy portalu (karta 6.9)", () => {
  it("dopisuje markę tylko tam, gdzie tytuł jej nie niesie i nie jest długi z „Nexus”", () => {
    expect(tytulZMarka("Cennik")).toBe("Cennik – Danaco Nexus");
    expect(tytulZMarka("Jak działa Danaco Nexus: serwer, agent i pliki")).toBe("Jak działa Danaco Nexus: serwer, agent i pliki");
    const dlugi = "Prywatność w Nexusie: gdzie leżą Twoje pliki i dane";
    expect(dlugi.length).toBeGreaterThan(50);
    expect(tytulZMarka(dlugi)).toBe(dlugi);
    expect(tytulZMarka("Nexus na telefonie")).toBe("Nexus na telefonie – Danaco Nexus");
  });

  it("wstępy list mają 80–120 słów", () => {
    for (const wstep of [WSTEP_BLOGA, WSTEP_WIEDZY, WSTEP_DOKUMENTACJI]) {
      expect(liczbaSlow(wstep)).toBeGreaterThanOrEqual(80);
      expect(liczbaSlow(wstep)).toBeLessThanOrEqual(120);
    }
  });

  it("tytuły list i materiałów po dodaniu marki mają 30–60 znaków", () => {
    for (const tytul of [TYTUL_SEO_BLOGA, TYTUL_SEO_WIEDZY, TYTUL_SEO_DOKUMENTACJI]) {
      const pelny = tytulZMarka(tytul);
      expect(pelny.length).toBeGreaterThanOrEqual(30);
      expect(pelny.length).toBeLessThanOrEqual(60);
    }
  });

  it("autor z podpisu wpisu ma stronę pod adresem z kontraktu", () => {
    expect(STRONY_AUTOROW["Dariusz Naharnowicz"]).toBe("/portal/s/autor");
  });
});

describe("Wpis", () => {
  const pozycja = (autor: string) => ({
    id: "1",
    kind: "blog",
    slug: "wpis",
    title: "Tytuł wpisu",
    excerpt: "",
    author: autor,
    tags: [],
    published_at: "2026-09-29T10:00:00Z",
    updated_at: "2026-09-29T10:00:00Z",
    body: "Treść.",
    seo: {},
    related: [],
  });

  it("podpis autora prowadzi na stronę autora, a na stronie statycznej okruszki nie dublują „Portal”", async () => {
    vi.spyOn(portalApi, "szczegoly").mockResolvedValue(pozycja("Dariusz Naharnowicz") as never);
    const { container, unmount } = render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Wpis strona="strona" rodzaj="strona" slug="wpis" nazwaSekcji="Portal" />
      </DostawcaNawigacji>,
    );
    const autor = await screen.findByRole("link", { name: "Dariusz Naharnowicz" });
    expect(autor.getAttribute("href")).toBe("/portal/s/autor");
    expect(within(container.querySelector("nav") as HTMLElement).getAllByRole("link")).toHaveLength(1);
    unmount();
  });

  it("autor bez własnej strony zostaje zwykłym tekstem", async () => {
    vi.spyOn(portalApi, "szczegoly").mockResolvedValue(pozycja("Ktoś Inny") as never);
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Wpis strona="blog" rodzaj="blog" slug="wpis" nazwaSekcji="Blog" />
      </DostawcaNawigacji>,
    );
    await screen.findByText(/Ktoś Inny/);
    expect(screen.queryByRole("link", { name: "Ktoś Inny" })).toBeNull();
  });
});
