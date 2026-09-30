// Moduł Płatności oczami członka opłaconej Grupy.
//
// Świeżo przyjęty członek widział „Konto bez wykupionego planu”, „Wybierz plan” i „Plan
// Osobisty”, choć serwer stosował już u niego limity planu Grupa. Testy pilnują, że członek
// widzi, kto opłaca jego plan, nie dostaje żadnego przycisku zakupu, a gdy plan grupy wygaśnie
// albo z grupy wyjdzie — wraca do zwykłego widoku własnego planu.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MojaSubskrypcja } from "./MojaSubskrypcja";
import { PasekPlanu } from "./PasekPlanu";
import { Plany } from "./Plany";
import { StanPlanu } from "./StanPlanu";
import { PlatnosciPage } from "./index";
import {
  grupaApi,
  platnosciApi,
  type CennikInfo,
  type GrupaInfo,
  type KredytyInfo,
  type PlanGrupyInfo,
  type PlanInfo,
  type StanSprzedazy,
  type SubskrypcjaInfo,
} from "./api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const GRUPA: PlanGrupyInfo = {
  nazwa: "Kancelaria",
  zalozyciel: "Szef",
  zalozyciel_email: "szef@example.com",
  plan: "zespol",
  nazwa_planu: "Grupa",
  okres_do: "2026-10-28T00:00:00+00:00",
};

// Treść stanu podaje serwer (`platnosci/stany.py:stan_czlonka_grupy`).
const STAN_CZLONKA: StanSprzedazy = {
  kod: "czlonek_grupy",
  tytul: "Plan Grupa — opłaca założyciel Szef",
  komunikat:
    "Pracujesz w grupie „Kancelaria” na planie Grupa, który opłaca założyciel. Zakres pracy i zadania " +
    "naraz są wspólne dla całej grupy, a 2 GB przestrzeni masz na własnym koncie. Plan jest opłacony " +
    "do 28.10.2026. Własnego planu nie kupujesz, dopóki jesteś w grupie.",
  dzialanie: "brak",
  etykieta_dzialania: "",
  ton: "sukces",
};

const STAN_WLASNY: StanSprzedazy = {
  kod: "plan_bezplatny",
  tytul: "Konto bez wykupionego planu",
  komunikat: "Pracujesz na zakresie przydzielonym do konta.",
  dzialanie: "wybierz_plan",
  etykieta_dzialania: "Wybierz plan",
  ton: "informacja",
};

function plan(kod: string, nazwa: string): PlanInfo {
  return {
    kod,
    nazwa,
    opis: `Plan ${nazwa}.`,
    bezplatny: false,
    znacznik: "",
    zawartosc: [],
    kredyty_okresowo: 20_000,
    okres_probny_dni: kod === "osobisty" ? 7 : 0,
    probny: { dni: 7, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
    przestrzen_mb: 2048,
    skrzynki_poczty: 1,
    wersjonowanie: true,
    synchronizacja: true,
    limity: { zadania_rownolegle: 4, plik_mb: 2048, automatyzacje: 0, konta: 1 },
    cena_miesiac_gr: 4_900,
    cena_rok_gr: 49_000,
    // W sprzedaży: przyciski znikają u członka z powodu grupy, a nie braku ceny.
    do_kupienia: { miesiac: true, rok: true },
  };
}

const PLANY = [plan("osobisty", "Osobisty"), plan("pro", "Pro"), plan("zespol", "Grupa")];

/** Stan subskrypcji członka opłaconej grupy: własny rekord bez planu, limity planu Grupa. */
function subskrypcja(zmiany: Partial<SubskrypcjaInfo> = {}): SubskrypcjaInfo {
  return {
    stan: STAN_CZLONKA,
    grupa: GRUPA,
    faktura_do_zaplaty: null,
    ma_platny_plan: false,
    plan: "osobisty",
    nazwa_planu: "Osobisty",
    status: "brak",
    okres: "",
    okres_od: null,
    okres_do: null,
    anuluj_na_koniec: false,
    ma_konto_stripe: false,
    limity: { zadania_rownolegle: 8, plik_mb: 2048, automatyzacje: 100, konta: 5, przestrzen_mb: 2048 },
    ...zmiany,
  };
}

/** Ten sam członek po wygaśnięciu planu założyciela: zwykły stan konta bez planu. */
const BEZ_PLANU_GRUPY = subskrypcja({
  stan: STAN_WLASNY,
  grupa: null,
  limity: { zadania_rownolegle: 1, plik_mb: 2048, automatyzacje: 0, konta: 1, przestrzen_mb: 100 },
});

function cennik(stan: SubskrypcjaInfo): CennikInfo {
  return { waluta: "pln", sprzedaz_aktywna: true, plany: PLANY, subskrypcja: stan };
}

const DOSTEP_GRUPY: KredytyInfo = {
  zuzycie: 0.3,
  stan: "w_porzadku",
  wyczerpane: false,
  historia: [],
  doladowanie: { minimum_gr: 2_000, maksimum_gr: 20_000, kwoty_szybkie_gr: [2_000, 5_000], sprzedaz: true },
  grupa: GRUPA,
};

const JAKO_CZLONEK: GrupaInfo = {
  id: "g1",
  nazwa: "Kancelaria",
  jestem_zalozycielem: false,
  miejsca: 3,
  czlonkowie: [
    { uzytkownik_id: "1", email: "szef@example.com", nazwa: "Szef", rola: "zalozyciel", to_ja: false },
    { uzytkownik_id: "2", email: "czlonek@example.com", nazwa: "Członek", rola: "czlonek", to_ja: true },
  ],
  zaproszenia: [],
};

/** Przycisk z kwotą przedłużenia dostępu, np. „20 zł” (Intl wstawia spację nierozdzielającą). */
const KWOTA = /^\d+(,00)?[\s  ]zł$/;

describe("widok członka opłaconej grupy", () => {
  it("strona Płatności mówi, kto opłaca plan, i nie proponuje zakupu", async () => {
    vi.spyOn(platnosciApi, "cennik").mockResolvedValue(cennik(subskrypcja()));
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(DOSTEP_GRUPY);
    const faktury = vi.spyOn(platnosciApi, "faktury").mockResolvedValue([]);
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: JAKO_CZLONEK });
    render(<PlatnosciPage />);

    expect(await screen.findByRole("heading", { name: "Plan Grupa — opłaca założyciel Szef" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Plan Grupa" })).toBeTruthy();
    expect(screen.getByText("Opłaca założyciel Szef · grupa „Kancelaria”")).toBeTruthy();
    // Swoje 2 GB i wspólne zadania naraz — liczby z limitów, które stosuje serwer.
    expect(screen.getByText("2 GB")).toBeTruthy();
    expect(screen.getByText("8")).toBeTruthy();
    expect(await screen.findByText(/Wspólny zakres pracy przedłuża założyciel Szef/)).toBeTruthy();

    expect(screen.queryByText("Konto bez wykupionego planu")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Plan Osobisty" })).toBeNull();
    for (const etykieta of ["Wybierz plan", "Zmień plan", "Zarządzaj płatnościami", "Zrezygnuj z planu"]) {
      expect(screen.queryByRole("button", { name: etykieta })).toBeNull();
    }
    expect(screen.queryByRole("button", { name: KWOTA })).toBeNull();
    // Bez własnych rozliczeń nie ma listy faktur z zapowiedzią „pierwszej płatności”.
    expect(screen.queryByRole("heading", { name: "Faktury" })).toBeNull();
    expect(faktury).not.toHaveBeenCalled();

    // Wyjście z grupy zostaje tam, gdzie było: w menu przy własnym koncie w sekcji Grupa.
    fireEvent.click(await screen.findByRole("button", { name: "Działania: czlonek@example.com" }));
    expect(screen.getByRole("menuitem", { name: "Wyjdź z grupy" })).toBeTruthy();
  });

  it("stan planu członka nie ma przycisku zakupu", () => {
    render(
      <StanPlanu stan={STAN_CZLONKA} faktura={null} zajety={false} onWybierzPlan={vi.fn()} onPortal={vi.fn()} />,
    );
    expect(screen.getByRole("heading", { name: "Plan Grupa — opłaca założyciel Szef" })).toBeTruthy();
    expect(screen.getByText(/2 GB przestrzeni masz na własnym koncie/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("cennik jest dla członka tylko do wglądu", () => {
    render(<Plany cennik={cennik(subskrypcja())} />);

    expect(screen.getByRole("heading", { level: 2, name: "Plany i ceny" })).toBeTruthy();
    expect(screen.getByText(/nie kupujesz ani nie zmieniasz własnego\s+planu/)).toBeTruthy();
    for (const etykieta of ["Wybierz plan", "Zmień na ten plan", "Wkrótce", "Plan aktywny"]) {
      expect(screen.queryByRole("button", { name: etykieta })).toBeNull();
    }
    expect(screen.queryByLabelText("Kod rabatowy")).toBeNull();
    // Plan, na którym członek pracuje, to Grupa — a nie Osobisty z jego własnego rekordu.
    const karta = (nazwa: string) => screen.getByRole("heading", { level: 2, name: nazwa }).closest("section");
    expect(within(karta("Grupa") as HTMLElement).getByText("Twój plan")).toBeTruthy();
    expect(within(karta("Osobisty") as HTMLElement).queryByText("Twój plan")).toBeNull();
  });

  it("własny plan opłacany osobno da się wypowiedzieć, ale planu się nie zmienia", async () => {
    vi.spyOn(platnosciApi, "faktury").mockResolvedValue([]);
    render(
      <MojaSubskrypcja
        subskrypcja={subskrypcja({
          plan: "pro",
          nazwa_planu: "Pro",
          status: "aktywna",
          okres: "miesiac",
          ma_platny_plan: true,
          ma_konto_stripe: true,
        })}
        onZmienPlan={vi.fn()}
        onPortal={vi.fn()}
        onOdswiez={vi.fn()}
      />,
    );
    expect(await screen.findByRole("button", { name: "Zrezygnuj z planu Pro" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Zarządzaj płatnościami" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Plan Grupa" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Zmień plan" })).toBeNull();
    // Własne rozliczenia zostają: faktury za własny plan są do pobrania.
    expect(screen.getByRole("heading", { name: "Faktury" })).toBeTruthy();
  });

  it("pasek nad rozmową mówi, kto przedłuża wspólny zakres, i nie prowadzi do zmiany planu", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue({ ...DOSTEP_GRUPY, stan: "wyczerpany", wyczerpane: true });
    const zmien = vi.fn();
    render(<PasekPlanu onZmienPlan={zmien} />);

    expect(
      await screen.findByText("Wspólny zakres pracy grupy w tym okresie się wyczerpał. Wykorzystano 30%. Przedłuża go założyciel Szef."),
    ).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(zmien).not.toHaveBeenCalled();
  });
});

describe("powrót do własnego planu", () => {
  it("po wygaśnięciu planu założyciela członek znów widzi i wybiera własny plan", async () => {
    vi.spyOn(platnosciApi, "cennik").mockResolvedValue(cennik(BEZ_PLANU_GRUPY));
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue({ ...DOSTEP_GRUPY, grupa: null });
    vi.spyOn(platnosciApi, "faktury").mockResolvedValue([]);
    // Konto dalej należy do grupy — tyle że grupa nie ma już opłaconego planu.
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: JAKO_CZLONEK });
    render(<PlatnosciPage />);

    expect(await screen.findByRole("heading", { name: "Konto bez wykupionego planu" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Plan Osobisty" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Zmień plan" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Faktury" })).toBeTruthy();
    expect(screen.queryByText(/opłaca założyciel/i)).toBeNull();
    expect((await screen.findAllByRole("button", { name: KWOTA })).length).toBe(2);

    fireEvent.click(screen.getByRole("button", { name: "Wybierz plan" }));
    expect(screen.getByRole("heading", { level: 2, name: "Wybierz plan" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Wybierz plan" }).length).toBeGreaterThan(0);
  });

  it("wyjście z grupy od razu przywraca widok własnego planu", async () => {
    const cennikApi = vi
      .spyOn(platnosciApi, "cennik")
      .mockResolvedValueOnce(cennik(subskrypcja()))
      .mockResolvedValue(cennik(BEZ_PLANU_GRUPY));
    const kredyty = vi
      .spyOn(platnosciApi, "kredyty")
      .mockResolvedValueOnce(DOSTEP_GRUPY)
      .mockResolvedValue({ ...DOSTEP_GRUPY, grupa: null });
    vi.spyOn(platnosciApi, "faktury").mockResolvedValue([]);
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: JAKO_CZLONEK });
    const wyjscie = vi.spyOn(grupaApi, "usun").mockResolvedValue({ grupa: null });
    render(<PlatnosciPage />);

    await screen.findByRole("heading", { name: "Plan Grupa — opłaca założyciel Szef" });
    fireEvent.click(await screen.findByRole("button", { name: "Działania: czlonek@example.com" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Wyjdź z grupy" }));

    await waitFor(() => expect(wyjscie).toHaveBeenCalledWith("2"));
    expect(await screen.findByRole("heading", { name: "Konto bez wykupionego planu" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Wybierz plan" })).toBeTruthy();
    expect(cennikApi).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(kredyty).toHaveBeenCalledTimes(2));
    expect((await screen.findAllByRole("button", { name: KWOTA })).length).toBe(2);
  });
});
