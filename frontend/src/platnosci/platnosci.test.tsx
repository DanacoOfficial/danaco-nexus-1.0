// Moduł „Twój plan” na fasadach Nexus Home: plan i limity, wykorzystanie dostępu, baner braku
// środków i opisy planów dla strony produktu. Zmiana planu i płatności — w panelu konta Home.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrakKredytow } from "./BrakKredytow";
import { Kredyty } from "./Kredyty";
import { PlatnosciPage, wierszeLimitow } from "./index";
import {
  kwota,
  opisOkresuProbnego,
  opisPublikacjiStron,
  opisZakresuPracy,
  oszczednoscRoczna,
  platnosciApi,
  wyliczenieKwot,
  zadaniaNaraz,
  type KredytyInfo,
  type PlanInfo,
  type SubskrypcjaInfo,
} from "./api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Wszystkie trzy plany są płatne; najniższy zaczyna się okresem próbnym z podaniem karty.
const PLAN_OSOBISTY: PlanInfo = {
  kod: "osobisty",
  nazwa: "Osobisty",
  opis: "Dla jednej osoby.",
  bezplatny: false,
  znacznik: "7 dni próbnych",
  zawartosc: ["Rozmowa z Nexusem, także głosowa"],
  kredyty_okresowo: 2000,
  okres_probny_dni: 7,
  przestrzen_mb: 1024,
  skrzynki_poczty: 1,
  wersjonowanie: false,
  synchronizacja: true,
  probny: { dni: 7, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
  limity: { zadania_rownolegle: 1, plik_mb: 2048, automatyzacje: 0, konta: 1 },
  cena_miesiac_gr: 0,
  cena_rok_gr: 0,
  do_kupienia: { miesiac: false, rok: false },
};

const PLAN_PRO: PlanInfo = {
  kod: "pro",
  nazwa: "Pro",
  opis: "Dla codziennej pracy.",
  bezplatny: false,
  znacznik: "",
  zawartosc: ["Wszystko z planu Osobistego"],
  kredyty_okresowo: 20000,
  okres_probny_dni: 0,
  przestrzen_mb: 1024,
  skrzynki_poczty: 1,
  wersjonowanie: false,
  synchronizacja: true,
  probny: { dni: 0, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
  limity: { zadania_rownolegle: 4, plik_mb: 2048, automatyzacje: 20, konta: 1 },
  cena_miesiac_gr: 4900,
  cena_rok_gr: 49000,
  do_kupienia: { miesiac: true, rok: true },
};

const PLAN_ZESPOL: PlanInfo = {
  kod: "zespol",
  nazwa: "Zespół",
  opis: "Dla najcięższej pracy.",
  bezplatny: false,
  znacznik: "",
  zawartosc: ["Wszystko z planu Pro"],
  kredyty_okresowo: 60000,
  okres_probny_dni: 0,
  przestrzen_mb: 1024,
  skrzynki_poczty: 1,
  wersjonowanie: false,
  synchronizacja: true,
  probny: { dni: 0, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
  limity: { zadania_rownolegle: 8, plik_mb: 2048, automatyzacje: 100, konta: 5 },
  cena_miesiac_gr: 9900,
  cena_rok_gr: 99000,
  do_kupienia: { miesiac: true, rok: true },
};

describe("pomocnicze funkcje sprzedaży", () => {
  it("opisuje publikację stron w planie tylko przy włączonym limicie", () => {
    expect(opisPublikacjiStron(undefined)).toBe("");
    expect(opisPublikacjiStron(-1)).toBe("");
    expect(opisPublikacjiStron(0)).toBe("Strony WWW bez publikacji — szkic z podglądem");
    expect(opisPublikacjiStron(1)).toBe("Publikacja do 1 strony naraz");
    expect(opisPublikacjiStron(5)).toBe("Publikacja do 5 stron naraz");
  });

  it("zapisuje kwoty w złotych bez zbędnej końcówki", () => {
    // Intl rozdziela liczbę i walutę spacją nierozdzielającą – porównujemy po jej zamianie.
    const zwykle = (wartosc: number) => kwota(wartosc).replace(/ /g, " ");
    expect(zwykle(4900)).toBe("49 zł");
    expect(zwykle(4999)).toBe("49,99 zł");
  });

  it("wylicza kwoty doładowania jednym zdaniem", () => {
    const zwykle = (wartosc: string) => wartosc.replace(/[\u00a0\u202f]/g, " ");
    expect(zwykle(wyliczenieKwot([2000, 5000, 10_000, 15_000, 20_000]))).toBe("20, 50, 100, 150 albo 200 zł");
    expect(zwykle(wyliczenieKwot([2000]))).toBe("20 zł");
    expect(wyliczenieKwot([])).toBe("");
  });

  it("liczy korzyść z płatności rocznej", () => {
    expect(oszczednoscRoczna(PLAN_PRO)).toBe(17);
    expect(oszczednoscRoczna(PLAN_OSOBISTY)).toBe(0);
  });

  it("opisuje okres próbny tylko tam, gdzie go jest", () => {
    expect(opisOkresuProbnego(PLAN_OSOBISTY)).toMatch(/Pierwsze 7 dni bez opłaty/);
    expect(opisOkresuProbnego(PLAN_OSOBISTY)).toMatch(/przechodzi w płatny/);
    expect(opisOkresuProbnego(PLAN_PRO)).toBe("");
  });

  it("podaje zakres okresu próbnego, a nie samą liczbę dni", () => {
    // Karta planu obiecuje 1 GB, pocztę i synchronizację, a serwer przez te 7 dni daje
    // 100 MB i nic poza tym. Zdanie o okresie próbnym musi powiedzieć to wprost —
    // inaczej użytkownik pozna różnicę dopiero odmową przyjęcia pliku.
    // Ile pracy — słowami: liczby kredytów nie pokazujemy nigdzie w produkcie.
    const zdanie = opisOkresuProbnego(PLAN_OSOBISTY);
    expect(zdanie).toMatch(/kilka pierwszych zadań/);
    expect(zdanie).not.toMatch(/kredyt/i);
    expect(zdanie).toMatch(/100 MB/);
    expect(zdanie).not.toMatch(/1 GB/);
    expect(zdanie).toMatch(/bez poczty, synchronizacji i wersji plików/);
  });

  it("pomija zastrzeżenie, gdy okres próbny obejmuje pełen zakres planu", () => {
    const pelny: PlanInfo = {
      ...PLAN_OSOBISTY,
      probny: { dni: 7, przestrzen_mb: 1024, kredyty: 2000, skrzynki: 1, wersjonowanie: 1, synchronizacja: 1 },
    };
    const zdanie = opisOkresuProbnego(pelny);
    expect(zdanie).toMatch(/1 GB miejsca/);
    expect(zdanie).not.toMatch(/, bez /);
  });
});

function subskrypcja(zmiany: Partial<SubskrypcjaInfo> = {}): SubskrypcjaInfo {
  return {
    plan: "pro",
    nazwa_planu: "Pro",
    status: "aktywna",
    probny: false,
    limity: { ...PLAN_PRO.limity, przestrzen_mb: 2048, strony: 5 },
    ...zmiany,
  };
}

function dostep(zmiany: Partial<KredytyInfo> = {}): KredytyInfo {
  return { zuzycie: 0.3, stan: "w_porzadku", wyczerpane: false, start_dostepny: false, grupa: null, ...zmiany };
}

function adresOdsylacza(nazwa: string): string | null {
  return screen.getByRole("link", { name: nazwa }).getAttribute("href");
}

describe("opisy planów", () => {
  it("odmienia liczbę zadań naraz po polsku", () => {
    // Pro i Grupa dają osiem zadań naraz: „8 zadania” byłoby błędem na karcie planu.
    expect(zadaniaNaraz(1)).toBe("jedno zadanie naraz");
    expect(zadaniaNaraz(4)).toBe("4 zadania naraz");
    expect(zadaniaNaraz(8)).toBe("8 zadań naraz");
    expect(zadaniaNaraz(12)).toBe("12 zadań naraz");
    expect(zadaniaNaraz(22)).toBe("22 zadania naraz");
  });

  it("zakres pracy: krotność względem planu Osobistego, Grupa ze wspólnym zakresem", () => {
    const osobisty: PlanInfo = { ...PLAN_OSOBISTY, kredyty_okresowo: 4000, limity: { ...PLAN_OSOBISTY.limity, zadania_rownolegle: 4 } };
    const pro: PlanInfo = { ...PLAN_PRO, kredyty_okresowo: 20000, limity: { ...PLAN_PRO.limity, zadania_rownolegle: 8 } };
    const grupa: PlanInfo = { ...PLAN_ZESPOL, kod: "grupa", nazwa: "Grupa", kredyty_okresowo: 20000, oplata_za_miejsce: true };
    expect(opisZakresuPracy(osobisty, osobisty)).toBe("Miesięczny zakres pracy · 4 zadania naraz");
    expect(opisZakresuPracy(pro, osobisty)).toBe("5 razy więcej pracy niż w planie Osobistym · 8 zadań naraz");
    expect(opisZakresuPracy({ ...grupa, limity: pro.limity }, osobisty)).toBe(
      "5 razy więcej pracy niż w planie Osobistym, wspólnej dla całej grupy · 8 zadań naraz",
    );
  });

  it("limity planu jako krótkie wiersze, bez pozycji bez wartości", () => {
    expect(wierszeLimitow(subskrypcja().limity)).toEqual([
      "Zadania: 4 zadania naraz",
      "Plik do 2 GB",
      "Miejsce na pliki: 2 GB",
      "Publikacja do 5 stron naraz",
    ]);
    expect(wierszeLimitow({ ...PLAN_OSOBISTY.limity, przestrzen_mb: 0, strony: -1 })).toEqual([
      "Zadania: jedno zadanie naraz",
      "Plik do 2 GB",
    ]);
    expect(wierszeLimitow({ ...PLAN_OSOBISTY.limity, plik_mb: undefined, przestrzen_mb: 0, strony: -1 })).toEqual([
      "Zadania: jedno zadanie naraz",
    ]);
  });
});

describe("moduł Twój plan", () => {
  it("pokazuje plan z Nexus Home i prowadzi do panelu konta, bez zakupu w Nexusie", async () => {
    vi.spyOn(platnosciApi, "subskrypcja").mockResolvedValue(subskrypcja());
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep());
    const { container } = render(<PlatnosciPage />);
    expect(await screen.findByRole("heading", { level: 2, name: "Pro" })).toBeTruthy();
    expect(screen.getByText("Aktywna")).toBeTruthy();
    expect(screen.getByText("Zadania: 4 zadania naraz")).toBeTruthy();
    expect(adresOdsylacza("Zmień plan")).toBe("/api/auth/home/konto#plan");
    expect(adresOdsylacza("Zarządzaj kontem")).toBe("/api/auth/home/konto");
    expect(screen.getByRole("link", { name: "Zmień plan" }).getAttribute("target")).toBe("_blank");
    await screen.findByRole("meter", { name: "Wykorzystanie dostępu" });
    expect(container.textContent).not.toMatch(/Stripe|faktur|kod rabatowy|kredyt/i);
    expect(container.querySelectorAll("h1").length).toBe(1);
  });

  it("okres próbny mówi o węższym zakresie", async () => {
    vi.spyOn(platnosciApi, "subskrypcja").mockResolvedValue(subskrypcja({ status: "probna", probny: true }));
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep());
    render(<PlatnosciPage />);
    expect(await screen.findByText("Okres próbny – zakres węższy niż w opłaconym planie")).toBeTruthy();
  });

  it("błąd odczytu planu pokazuje komunikat, a wykorzystanie działa dalej", async () => {
    const { ApiError } = await import("../api");
    vi.spyOn(platnosciApi, "subskrypcja").mockRejectedValue(new ApiError(503, "Konta Nexus Home są chwilowo niedostępne."));
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep());
    render(<PlatnosciPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("chwilowo niedostępne");
    expect(await screen.findByRole("meter", { name: "Wykorzystanie dostępu" })).toBeTruthy();
  });
});

describe("wykorzystanie dostępu", () => {
  it("nie pokazuje żadnych liczb kredytów — tylko pasek i odsyłacz do dokupienia w Home", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep({ zuzycie: 0.42 }));
    const { container } = render(<Kredyty />);
    const pasek = await screen.findByRole("meter", { name: "Wykorzystanie dostępu" });
    expect(pasek.getAttribute("aria-valuenow")).toBe("42");
    expect(container.textContent).not.toMatch(/\d/);
    expect(adresOdsylacza("Dokup dostęp")).toBe("/api/auth/home/konto#plan");
    expect(screen.getByRole("link", { name: "Dokup dostęp" }).className).toContain("border-line-strong");
  });

  it("przy kończącym się dostępie „Dokup dostęp” jest przyciskiem głównym", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep({ zuzycie: 0.95, stan: "konczy_sie" }));
    render(<Kredyty />);
    const odsylacz = await screen.findByRole("link", { name: "Dokup dostęp" });
    expect(odsylacz.className).toContain("bg-accent-fill");
  });

  it("świeże konto widzi zaproszenie do pierwszego zadania, nie wyczerpanie", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep({ zuzycie: 1, stan: "w_porzadku", start_dostepny: true }));
    render(<Kredyty />);
    expect(await screen.findByText(/Zacznij od pierwszego zadania/)).toBeTruthy();
    expect(screen.queryByText(/wyczerpał/)).toBeNull();
  });

  it("po zużyciu przydziału mówi o wyczerpaniu", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep({ zuzycie: 1, stan: "wyczerpany", wyczerpane: true }));
    render(<Kredyty />);
    expect((await screen.findByRole("status")).textContent).toContain("Dostęp w tym okresie się wyczerpał.");
  });

  it("członek grupy nie dokupuje dostępu sam — robi to założyciel", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(dostep({ stan: "konczy_sie", grupa: { czlonek: true } }));
    render(<Kredyty />);
    expect(await screen.findByText("Wspólny zakres pracy grupy przedłuża jej założyciel.")).toBeTruthy();
    expect(screen.getByText("Wspólny dostęp grupy w tym okresie dobiega końca.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Dokup dostęp" })).toBeNull();
  });
});

describe("baner braku środków", () => {
  it("podaje powód odmowy i prowadzi do planu w panelu konta Nexus Home w nowej karcie", () => {
    const zamknij = vi.fn();
    render(<BrakKredytow komunikat="Dostęp w tym okresie się wyczerpał." onZamknij={zamknij} />);
    expect(screen.getByRole("alert").textContent).toContain("Dostęp w tym okresie się wyczerpał.");
    for (const nazwa of ["Dokup dostęp", "Zmień plan"]) {
      const odsylacz = screen.getByRole("link", { name: nazwa });
      expect(odsylacz.getAttribute("href")).toBe("/api/auth/home/konto#plan");
      expect(odsylacz.getAttribute("target")).toBe("_blank");
      expect(odsylacz.getAttribute("rel")).toContain("noopener");
    }
    screen.getByRole("button", { name: "Zamknij" }).click();
    expect(zamknij).toHaveBeenCalledOnce();
  });

  it("bez obsługi zamknięcia nie stawia przycisku „Zamknij”", async () => {
    render(<BrakKredytow komunikat="Za mało środków na to zadanie." />);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Zamknij" })).toBeNull());
  });
});
