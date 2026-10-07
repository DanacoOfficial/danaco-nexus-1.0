// Teksty sprzedażowe zgodne z cennikiem serwera: kwoty w pytaniu o cenę (także w danych FAQPage),
// limit pliku po ludzku i brak zdań, które przeczą sobie nawzajem albo stanowi produktu.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CennikPubliczny, PlanInfo } from "../platnosci/api";
import { Cennik, limitPliku, pytaniaZCenami } from "./strony/Cennik";
import { PYTANIA, PYTANIE_O_CENE_PORTALU } from "./tresc";
import { DostawcaNawigacji } from "./ui";
import zrodloTresciProduktu from "../landing/tresc.ts?raw";
import zrodloSekcji from "../landing/sekcje.tsx?raw";
import zrodloTresciPortalu from "./tresc.ts?raw";
import zrodloCennika from "./strony/Cennik.tsx?raw";
import zrodloOferty from "./strony/Oferta.tsx?raw";
import zrodloPaska from "../shell/PasekKontaProbnego.tsx?raw";
import zrodloPlatnosci from "../platnosci/api.ts?raw";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

function plan(dane: Partial<PlanInfo>): PlanInfo {
  return {
    kod: "osobisty",
    nazwa: "Osobisty",
    opis: "Dla jednej osoby.",
    bezplatny: false,
    znacznik: "",
    zawartosc: [],
    kredyty_okresowo: 4000,
    okres_probny_dni: 7,
    probny: { dni: 7, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
    przestrzen_mb: 1024,
    skrzynki_poczty: 1,
    wersjonowanie: false,
    synchronizacja: false,
    limity: { zadania_rownolegle: 4, plik_mb: 2048, automatyzacje: 0, konta: 1 },
    cena_miesiac_gr: 8900,
    cena_rok_gr: 0,
    oplata_za_miejsce: false,
    cena_miejsca_miesiac_gr: 0,
    cena_miejsca_rok_gr: 0,
    miejsca_min: 1,
    do_kupienia: { miesiac: true, rok: false },
    ...dane,
  } as PlanInfo;
}

const CENNIK: CennikPubliczny = {
  waluta: "pln",
  sprzedaz_aktywna: true,
  plany: [
    plan({}),
    plan({ kod: "pro", nazwa: "Pro", cena_miesiac_gr: 24900, okres_probny_dni: 0 }),
    plan({
      kod: "zespol",
      nazwa: "Grupa",
      cena_miesiac_gr: 24900,
      okres_probny_dni: 0,
      oplata_za_miejsce: true,
      cena_miejsca_miesiac_gr: 4900,
      miejsca_min: 2,
    }),
  ],
} as CennikPubliczny;

const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/[  ]/g, " ");

describe("pytanie o cenę w cenniku portalu", () => {
  it("dostaje kwoty z cennika serwera", () => {
    const pytanie = pytaniaZCenami(CENNIK).find((pozycja) => pozycja.pytanie === PYTANIE_O_CENE_PORTALU);
    const odpowiedz = zwykle(pytanie?.odpowiedz);
    expect(odpowiedz).toContain("Osobisty – 89 zł miesięcznie");
    expect(odpowiedz).toContain("Pro – 249 zł miesięcznie");
    expect(odpowiedz).toContain("49 zł za każdego użytkownika (co najmniej 2)");
    expect(odpowiedz).not.toContain("Aktualne ceny wszystkich planów są w cenniku");
  });

  it("bez odpowiedzi serwera odsyła do cennika zamiast podawać kwoty", () => {
    expect(pytaniaZCenami(null)).toBe(PYTANIA);
    expect(pytaniaZCenami({ ...CENNIK, sprzedaz_aktywna: false })).toBe(PYTANIA);
  });

  it("pokazuje kwoty na stronie i w danych FAQPage, a limit pliku w GB", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify(CENNIK), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Cennik />
      </DostawcaNawigacji>,
    );
    await waitFor(() => expect(screen.getAllByText("Ceny końcowe").length).toBe(3));
    const odpowiedz = zwykle(screen.getByText(PYTANIE_O_CENE_PORTALU).closest("details")?.querySelector("p")?.textContent);
    expect(odpowiedz).toContain("89 zł");
    expect(odpowiedz).toContain("249 zł");
    // Dane strukturalne dopisuje efekt po rysowaniu — pod obciążeniem bramki przychodzą chwilę po kwotach.
    await waitFor(() => {
      const dane = [...document.head.querySelectorAll('script[type="application/ld+json"]')]
        .map((skrypt) => zwykle(skrypt.textContent))
        .join("\n");
      expect(dane).toContain("Osobisty – 89 zł miesięcznie");
    });
    expect(zwykle(document.body.textContent)).not.toContain("2048 MB");
    expect(zwykle(document.body.textContent)).toContain("Plik do 2 GB, w granicach miejsca na pliki w planie");
  });

  it("podaje limit pliku i miejsce na pliki w okresie próbnym po ludzku", () => {
    expect(limitPliku(plan({}))).toBe("Plik do 2 GB, w granicach miejsca na pliki w planie (w okresie próbnym 100 MB).");
    expect(limitPliku(plan({ okres_probny_dni: 0 }))).toBe("Plik do 2 GB, w granicach miejsca na pliki w planie.");
  });

  it("pomija limit pliku, gdy cennik go nie podaje, zamiast pisać „NaN GB”", () => {
    const bezLimitu = plan({});
    bezLimitu.limity = { zadania_rownolegle: 4, automatyzacje: 0, konta: 1 };
    expect(limitPliku(bezLimitu)).toBe("");
    expect(limitPliku(plan({ limity: { ...bezLimitu.limity, plik_mb: 1024 } }))).toBe(
      "Plik do 1 GB, w granicach miejsca na pliki w planie (w okresie próbnym 100 MB).",
    );
  });
});

describe("wezwania i znaczniki w cenniku portalu (karta 6.8)", () => {
  async function wyrenderuj(dane: CennikPubliczny) {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify(dane), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Cennik />
      </DostawcaNawigacji>,
    );
    await waitFor(() => expect(screen.getAllByText("Ceny końcowe").length).toBe(3));
  }

  it("każdy plan ma wezwanie opisujące skutek zamiast „Kup w aplikacji”", async () => {
    await wyrenderuj(CENNIK);
    expect(screen.getByRole("link", { name: "Zacznij 7 dni próbnych" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Wybierz plan Pro" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Wybierz plan Grupa" })).toBeTruthy();
    expect(screen.queryByText("Kup w aplikacji")).toBeNull();
  });

  it("nie oznacza „Dostępny” każdego planu, a plan bez sprzedaży dostaje „Wkrótce”", async () => {
    await wyrenderuj(CENNIK);
    expect(screen.queryByText("Dostępny")).toBeNull();
    cleanup();
    const bezPro = {
      ...CENNIK,
      plany: CENNIK.plany.map((p) => (p.kod === "pro" ? { ...p, do_kupienia: { miesiac: false, rok: false } } : p)),
    } as CennikPubliczny;
    await wyrenderuj(bezPro);
    expect(screen.getAllByText("Wkrótce").length).toBe(1);
    expect(screen.getByRole("link", { name: "Powiadom mnie" })).toBeTruthy();
  });

  it("pokazuje przelicznik zakresu z liczbami z cennika serwera", async () => {
    const plany = CENNIK.plany.map((p) => (p.kod === "osobisty" ? p : { ...p, kredyty_okresowo: 20000 }));
    await wyrenderuj({ ...CENNIK, plany, doladowania_gr: [2000, 20000] } as CennikPubliczny);
    const tekst = zwykle(document.body.textContent);
    expect(tekst).toContain("Więcej pracy za każdą złotówkę");
    expect(tekst).toContain("5 razy więcej pracy w każdym miesiącu");
    expect(tekst).toContain("Od +15% do +150% zakresu pracy");
  });
});

describe("krotność zakresu na kartach cennika portalu (karta 6.3)", () => {
  it("Pro i Grupa mówią „5 razy więcej pracy niż w planie Osobistym”, Osobisty nie", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(
        JSON.stringify({
          ...CENNIK,
          plany: CENNIK.plany.map((p) => (p.kod === "osobisty" ? p : { ...p, kredyty_okresowo: 20000 })),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Cennik />
      </DostawcaNawigacji>,
    );
    await waitFor(() => expect(screen.getAllByText("Ceny końcowe").length).toBe(3));
    const razy = screen.getAllByText(/5 razy więcej pracy niż w planie Osobistym/);
    expect(razy.length).toBe(2);
    expect(zwykle(razy[0].textContent)).toContain("4 zadania naraz");
    expect(screen.getAllByText(/Miesięczny zakres pracy/).length).toBe(1);
  });
});

describe("teksty sprzedażowe aplikacji", () => {
  // Zdania z przeglądu powierzchni (raport lejka 03, tabela 4.5): każde przeczyło innemu
  // miejscu albo stanowi produktu. Wracają najczęściej przy kopiowaniu starszych akapitów.
  const ZAKAZANE = [
    "Ceny podamy",
    "Każdy z trzech planów kosztuje",
    "Nie ma drugiej wersji",
    "znikną po wyjściu",
    "zostaną przy Tobie",
    "pełny zakres opisany wyżej",
    "pocztę, której",
    "Moja subskrypcja",
    "mniejszy przydział",
    "co wraca z powrotem",
    "na ile mu pozwolisz",
    "katalogu pobranych",
    "aplikacja się nie otworzy",
  ];
  const ZRODLA: Record<string, string> = {
    "landing/tresc.ts": zrodloTresciProduktu,
    "landing/sekcje.tsx": zrodloSekcji,
    "portal/tresc.ts": zrodloTresciPortalu,
    "portal/strony/Cennik.tsx": zrodloCennika,
    "portal/strony/Oferta.tsx": zrodloOferty,
    "shell/PasekKontaProbnego.tsx": zrodloPaska,
    "platnosci/api.ts": zrodloPlatnosci,
  };

  it.each(Object.keys(ZRODLA))("%s nie zawiera zdań sprzecznych z ofertą", (plik) => {
    const znalezione = ZAKAZANE.filter((zdanie) => ZRODLA[plik].includes(zdanie));
    expect(znalezione).toEqual([]);
  });

  it("nie pokazuje limitu pliku w megabajtach na karcie planu strony produktu", () => {
    expect(zrodloSekcji).not.toMatch(/plik do \{[^}]*plik_mb\} MB/);
  });
});
