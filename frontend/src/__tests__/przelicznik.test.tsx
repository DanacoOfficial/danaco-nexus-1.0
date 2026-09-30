// Przelicznik planów i oferta z cennika serwera (karty 6.3 i 6.8): każdy plan i przedłużenie dostępu
// ma odpowiednik liczbowy zgodny z księgą rozliczeń, a kwoty na stronach zmieniają się wraz z cennikiem.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  krotnoscZakresu,
  najnizszaCenaMiesieczna,
  opisUdzialu,
  stosunekCen,
  obietnicaPrzelicznika,
  udzialPrzedluzenia,
  wierszePrzelicznika,
  zdanieOCenachPlanow,
  zdanieOPlanieWiekszym,
  ZAKRES_ZA_ZLOTOWKE,
} from "../landing/przelicznik";
import { wezwanieDoPlanu } from "../landing/wezwania";
import type { CennikPubliczny, PlanInfo } from "../platnosci/api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetModules();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

const zwykle = (tekst: string | null | undefined) => (tekst ?? "").replace(/[  ]/g, " ");

function plan(dane: Partial<PlanInfo>): PlanInfo {
  return {
    kod: "osobisty",
    nazwa: "Osobisty",
    opis: "",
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

function cennik(kwoty: { osobisty: number; pro: number; grupa: number; miejsce: number } = { osobisty: 8900, pro: 24900, grupa: 24900, miejsce: 4900 }): CennikPubliczny {
  return {
    waluta: "pln",
    sprzedaz_aktywna: true,
    doladowania_gr: [2000, 5000, 10000, 15000, 20000],
    plany: [
      plan({ cena_miesiac_gr: kwoty.osobisty }),
      plan({ kod: "pro", nazwa: "Pro", cena_miesiac_gr: kwoty.pro, kredyty_okresowo: 20000, okres_probny_dni: 0 }),
      plan({
        kod: "zespol",
        nazwa: "Grupa",
        cena_miesiac_gr: kwoty.grupa,
        kredyty_okresowo: 20000,
        okres_probny_dni: 0,
        oplata_za_miejsce: true,
        cena_miejsca_miesiac_gr: kwoty.miejsce,
        miejsca_min: 2,
      }),
    ],
  } as CennikPubliczny;
}

describe("przelicznik zakresu pracy z cennika serwera", () => {
  const dane = cennik();
  const osobisty = dane.plany[0];
  const pro = dane.plany[1];

  it("Pro daje 5 razy więcej pracy niż Osobisty (20 000 wobec 4 000)", () => {
    expect(krotnoscZakresu(pro, osobisty)).toBe(5);
    expect(krotnoscZakresu(osobisty, osobisty)).toBeNull();
  });

  it("cena Pro jest 2,8 raza wyższa niż Osobistego", () => {
    expect(stosunekCen(pro, osobisty)).toBeCloseTo(2.8, 1);
    expect(zdanieOPlanieWiekszym(dane)).toBe("Plan Pro daje 5 razy więcej pracy w miesiącu za cenę wyższą 2,8 raza.");
  });

  it("przedłużenie za 20 zł to 15%, a za 200 zł 150% miesięcznego zakresu Osobistego", () => {
    expect(udzialPrzedluzenia(2000, osobisty)).toBeCloseTo(0.15, 5);
    expect(udzialPrzedluzenia(5000, osobisty)).toBeCloseTo(0.375, 5);
    expect(udzialPrzedluzenia(20000, osobisty)).toBeCloseTo(1.5, 5);
    expect(opisUdzialu(0.15)).toBe("15%");
    expect(opisUdzialu(1.5)).toBe("150%");
  });

  it("każdy plan i przedłużenie dostępu ma wiersz z odpowiednikiem liczbowym", () => {
    const wiersze = wierszePrzelicznika(dane);
    expect(wiersze.map((wiersz) => wiersz.klucz)).toEqual(["osobisty", "pro", "zespol", "przedluzenie"]);
    for (const wiersz of wiersze) expect(wiersz.zakres, wiersz.klucz).toMatch(/\d|miesiąc/);
    const tekst = zwykle(JSON.stringify(wiersze));
    expect(tekst).toContain("89 zł miesięcznie");
    expect(tekst).toContain("249 zł miesięcznie");
    expect(tekst).toContain("5 razy więcej pracy w każdym miesiącu");
    expect(tekst).toContain("5 razy więcej pracy, wspólnej dla całej grupy");
    expect(tekst).toContain("20–200 zł jednorazowo");
    expect(tekst).toContain("Od +15% do +150% zakresu pracy");
  });

  it("obietnica nad przelicznikiem bierze krotność z cennika i nie opisuje miary", () => {
    const zdanie = zwykle(obietnicaPrzelicznika(dane));
    expect(zdanie).toContain("5 razy więcej w każdym miesiącu");
    expect(zdanie).not.toMatch(/kredyt|miara|miarą|zakres pracy planu/i);
    expect(obietnicaPrzelicznika(null)).toBe("");
  });

  it("bez cennika albo bez planu Osobistego nie ma przelicznika ani zdań", () => {
    expect(wierszePrzelicznika(null)).toEqual([]);
    expect(wierszePrzelicznika({ ...dane, plany: [pro] })).toEqual([]);
    expect(zdanieOPlanieWiekszym(null)).toBe("");
    expect(zdanieOCenachPlanow({ ...dane, sprzedaz_aktywna: false })).toBe("");
    expect(najnizszaCenaMiesieczna({ ...dane, sprzedaz_aktywna: false })).toBeNull();
  });

  it("nie wypuszcza słowa „kredyt” do klienta", () => {
    const wszystko = zwykle(JSON.stringify([wierszePrzelicznika(dane), zdanieOPlanieWiekszym(dane), zdanieOCenachPlanow(dane)]));
    expect(wszystko).not.toMatch(/kredyt/i);
  });

  it("zmiana cennika zmienia liczby w zdaniach", () => {
    const inny = cennik({ osobisty: 9900, pro: 29900, grupa: 29900, miejsce: 5900 });
    expect(zwykle(zdanieOCenachPlanow(inny))).toContain("Osobisty kosztuje 99 zł");
    expect(zwykle(zdanieOPlanieWiekszym(inny))).toContain("wyższą 3 razy");
    expect(najnizszaCenaMiesieczna(inny)).toBe(9900);
  });

  it("zdanie o cenach podaje kwoty planów i koszt najmniejszej grupy", () => {
    expect(zwykle(zdanieOCenachPlanow(dane))).toBe(
      "Osobisty kosztuje 89 zł, Pro 249 zł, a Grupa 249 zł za plan i 49 zł za każdą osobę (co najmniej 2) – najmniejsza grupa płaci 347 zł miesięcznie.",
    );
  });
});

describe("przelicznik zgodny z księgą rozliczeń (backend)", () => {
  // Frontend nie ma dostępu do przydziałów w kodzie, więc test czyta źródła serwera: mnożnik
  // przedłużenia i przydziały planów muszą być takie, jak zakłada tekst strony.
  async function zrodlo(sciezka: string): Promise<string> {
    const modul = "node:fs";
    const fs = (await import(/* @vite-ignore */ modul)) as { readFileSync: (s: string, k: "utf-8") => string };
    return fs.readFileSync(sciezka, "utf-8");
  }

  it("mnożnik przedłużenia to 30 jednostek za złotówkę", async () => {
    const kredyty = await zrodlo("../backend/nexus/platnosci/kredyty.py");
    expect(kredyty).toMatch(new RegExp(`^KREDYTY_ZA_ZLOTOWKE = ${ZAKRES_ZA_ZLOTOWKE}$`, "m"));
  });

  it("kwoty przedłużenia to 20, 50, 100, 150 i 200 zł", async () => {
    const kredyty = await zrodlo("../backend/nexus/platnosci/kredyty.py");
    expect(kredyty).toContain("KWOTY_DOLADOWANIA_GR: tuple[int, ...] = (2_000, 5_000, 10_000, 15_000, 20_000)");
  });

  it("przydziały planów: Osobisty 4 000, Pro i Grupa po 20 000 (krotność 5)", async () => {
    const plany = await zrodlo("../backend/nexus/platnosci/plany.py");
    const przydzialy = [...plany.matchAll(/kredyty_okresowo=([\d_]+)/g)].map((m) => Number(m[1].replace(/_/g, "")));
    expect(przydzialy.slice(0, 3)).toEqual([4000, 20000, 20000]);
    expect(przydzialy[1] / przydzialy[0]).toBe(5);
  });

  it("karta planu Pro na stronie produktu mówi „5 razy”, zgodnie z przydziałami", async () => {
    const { PLANY } = await import("../landing/tresc");
    const pro = PLANY.find((p) => p.kod === "pro");
    expect(pro?.zawartosc.join(" ")).toContain("5 razy więcej pracy w miesiącu niż w planie Osobistym");
  });
});

describe("wezwania do działania na kartach planów", () => {
  it("plan z okresem próbnym otwiera próbę, pozostałe – wybór planu", () => {
    expect(wezwanieDoPlanu("Osobisty", 7)).toBe("Zacznij 7 dni próbnych");
    expect(wezwanieDoPlanu("Osobisty", 1)).toBe("Zacznij dzień próbny");
    expect(wezwanieDoPlanu("Pro", 0)).toBe("Wybierz plan Pro");
    expect(wezwanieDoPlanu("Grupa", 0)).toBe("Wybierz plan Grupa");
  });

  it("karta zapasowa strony produktu ma te same wezwania", async () => {
    const { PLANY } = await import("../landing/tresc");
    expect(PLANY.map((p) => p.przycisk)).toEqual(["Zacznij 7 dni próbnych", "Wybierz plan Pro", "Wybierz plan Grupa"]);
  });
});

function podstawCennik(dane: CennikPubliczny | null) {
  vi.stubGlobal("fetch", async () =>
    dane
      ? new Response(JSON.stringify(dane), { status: 200, headers: { "Content-Type": "application/json" } })
      : new Response("{}", { status: 503 }),
  );
}

describe("sekcja cennika na stronie produktu", () => {
  it("pokazuje wezwania z cennika serwera, przelicznik i nagłówek reklamowy", async () => {
    podstawCennik(cennik());
    const { SekcjaCennik } = await import("../landing/sekcje");
    const { container } = render(<SekcjaCennik />);
    await waitFor(() => expect(screen.getByRole("link", { name: /Zacznij 7 dni próbnych/ })).toBeTruthy());
    expect(screen.getByRole("link", { name: /Wybierz plan Pro/ })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Wybierz plan Grupa/ }).length).toBeGreaterThan(0);
    const tekst = zwykle(container.textContent);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Płacisz za pracę, którą Nexus wykona za Ciebie");
    expect(tekst).toContain("Plan Pro daje 5 razy więcej pracy w miesiącu za cenę wyższą 2,8 raza.");
    expect(tekst).toContain("Więcej pracy za każdą złotówkę");
    expect(tekst).toContain("zrobisz 5 razy więcej w każdym miesiącu");
    expect(tekst).toContain("Od +15% do +150% zakresu pracy");
    // Tekst, który zmienia ta karta, jest bez pauzy „—” (reszta strony: karta 6.7).
    expect(screen.getByText(/Zanim zapłacisz/).textContent).not.toContain("—");
    expect(container.querySelector("section[aria-labelledby]")?.textContent).not.toContain("—");
  });

  it("po zmianie cennika serwera zmieniają się kwoty i krotności", async () => {
    podstawCennik(cennik({ osobisty: 9900, pro: 29900, grupa: 29900, miejsce: 5900 }));
    const { SekcjaCennik } = await import("../landing/sekcje");
    const { container } = render(<SekcjaCennik />);
    await waitFor(() => expect(zwykle(container.textContent)).toContain("99 zł"));
    const tekst = zwykle(container.textContent);
    expect(tekst).toContain("299 zł");
    expect(tekst).toContain("wyższą 3 razy");
    expect(tekst).not.toContain("89 zł");
    expect(tekst).not.toContain("249 zł");
  });

  it("bez odpowiedzi serwera nie wymyśla liczb", async () => {
    podstawCennik(null);
    const { SekcjaCennik } = await import("../landing/sekcje");
    const { container } = render(<SekcjaCennik />);
    await waitFor(() => expect(screen.getAllByRole("link", { name: /Zacznij 7 dni próbnych/ }).length).toBeGreaterThan(0));
    const tekst = zwykle(container.textContent);
    expect(tekst).not.toContain("Więcej pracy za każdą złotówkę");
    expect(tekst).not.toMatch(/\b(89|249|49) zł/);
    expect(tekst).not.toContain("razy więcej pracy w miesiącu za cenę");
  });
});

describe("oferta w portalu", () => {
  async function wyrenderujOferte() {
    const { Oferta } = await import("../portal/strony/Oferta");
    const { DostawcaNawigacji } = await import("../portal/ui");
    return render(
      <DostawcaNawigacji nawiguj={() => {}}>
        <Oferta />
      </DostawcaNawigacji>,
    );
  }

  it("H1 nie obiecuje, że Nexus przejmuje pracę w całości", async () => {
    podstawCennik(null);
    await wyrenderujOferte();
    const h1 = screen.getByRole("heading", { level: 1 }).textContent ?? "";
    expect(h1).not.toMatch(/przejmuje|w całości/);
    expect(h1).toContain("Osiem prac");
  });

  it("sekcja o cenie ma kwoty z cennika serwera, w tym koszt najmniejszej grupy", async () => {
    podstawCennik(cennik());
    await wyrenderujOferte();
    await waitFor(() => expect(zwykle(document.body.textContent)).toContain("Od 89 zł miesięcznie"));
    const tekst = zwykle(document.body.textContent);
    expect(tekst).toContain("Osobisty kosztuje 89 zł, Pro 249 zł, a Grupa 249 zł za plan i 49 zł za każdą osobę (co najmniej 2)");
    expect(tekst).toContain("najmniejsza grupa płaci 347 zł miesięcznie");
    expect(tekst).toContain("Plan Pro daje 5 razy więcej pracy");
  });

  it("zmiana kwot serwera zmienia tekst oferty", async () => {
    podstawCennik(cennik({ osobisty: 9900, pro: 29900, grupa: 29900, miejsce: 5900 }));
    await wyrenderujOferte();
    await waitFor(() => expect(zwykle(document.body.textContent)).toContain("Od 99 zł miesięcznie"));
    const tekst = zwykle(document.body.textContent);
    expect(tekst).toContain("najmniejsza grupa płaci 417 zł miesięcznie");
    expect(tekst).not.toContain("347 zł");
  });

  it("bez cennika oferta nie podaje kwot na sztywno", async () => {
    podstawCennik(null);
    await wyrenderujOferte();
    await waitFor(() => expect(document.body.textContent).toContain("Aktualne kwoty wszystkich planów są w cenniku."));
    expect(zwykle(document.body.textContent)).not.toMatch(/\b(89|249|49|347) zł/);
  });
});
