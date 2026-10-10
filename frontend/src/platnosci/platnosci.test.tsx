// Moduł „Twój plan” na fasadach Nexus Home: plan i limity, wykorzystanie dostępu, baner braku
// środków i opisy planów z cennika Nexus Home. Zmiana planu i płatności — w panelu konta Home.

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrakKredytow } from "./BrakKredytow";
import { Kredyty } from "./Kredyty";
import { PlatnosciPage, wierszeLimitow } from "./index";
import {
  kwota,
  opisNetto,
  opisPublikacjiStron,
  opisZakresuPracy,
  oszczednoscRoczna,
  platnosciApi,
  wyliczenieKwot,
  zadaniaNaraz,
  type KredytyInfo,
  type SubskrypcjaInfo,
} from "./api";
import { FREE, PREMIUM, PROFESSIONAL, STANDARD } from "./__tests__/cennik-umowy";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const LIMITY_PODSTAWOWE = { zadania_rownolegle: 1, plik_mb: 2048, automatyzacje: 0, konta: 1 };
const LIMITY_PREMIUM = { zadania_rownolegle: 4, plik_mb: 2048, automatyzacje: 0, konta: 1 };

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

  it("liczy korzyść z płatności rocznej na cenach brutto (rok = 11 miesięcy)", () => {
    expect(oszczednoscRoczna(PROFESSIONAL)).toBe(8);
    expect(oszczednoscRoczna(FREE)).toBe(0);
  });

  it("podaje kwotę netto i stawkę VAT obok ceny brutto", () => {
    expect(opisNetto(PREMIUM, "miesiac").replace(/[\u00a0\u202f]/g, " ")).toBe("89 zł netto + 23% VAT");
    expect(opisNetto(STANDARD, "rok").replace(/[\u00a0\u202f]/g, " ")).toBe("93,50 zł netto + 23% VAT");
  });
});

function subskrypcja(zmiany: Partial<SubskrypcjaInfo> = {}): SubskrypcjaInfo {
  return {
    plan: "pro",
    nazwa_planu: "Pro",
    status: "aktywna",
    limity: { ...LIMITY_PREMIUM, przestrzen_mb: 2048, strony: 5 },
    ...zmiany,
  };
}

function dostep(zmiany: Partial<KredytyInfo> = {}): KredytyInfo {
  return { zuzycie: 0.3, stan: "w_porzadku", wyczerpane: false, bez_planu: false, grupa: null, ...zmiany };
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

  it("zakres pracy: asystent i krotność pracy agenta z planu Home", () => {
    expect(opisZakresuPracy(PREMIUM)).toBe("Podstawowy zakres pracy asystenta · 4 zadania naraz");
    expect(opisZakresuPracy(PROFESSIONAL)).toBe("5 razy więcej pracy asystenta niż w podstawowym zakresie · 8 zadań naraz");
    expect(opisZakresuPracy(STANDARD)).toBe("Bez asystenta Nexus");
  });

  it("limity planu jako krótkie wiersze, bez pozycji bez wartości", () => {
    expect(wierszeLimitow(subskrypcja().limity)).toEqual([
      "Zadania: 4 zadania naraz",
      "Plik do 2 GB",
      "Miejsce na pliki: 2 GB",
      "Publikacja do 5 stron naraz",
    ]);
    expect(wierszeLimitow({ ...LIMITY_PODSTAWOWE, przestrzen_mb: 0, strony: -1 })).toEqual([
      "Zadania: jedno zadanie naraz",
      "Plik do 2 GB",
    ]);
    expect(wierszeLimitow({ ...LIMITY_PODSTAWOWE, plik_mb: undefined, przestrzen_mb: 0, strony: -1 })).toEqual([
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

  it("konto bez planu widzi zaproszenie do wyboru planu, nie wyczerpanie", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(
      dostep({ zuzycie: 0, stan: "wyczerpany", wyczerpane: true, bez_planu: true }),
    );
    render(<Kredyty />);
    expect(await screen.findByText(/nie ma jeszcze planu z asystentem/)).toBeTruthy();
    expect(screen.queryByText(/wyczerpał/)).toBeNull();
    expect(screen.getByRole("link", { name: "Wybierz plan" })).toBeTruthy();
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
