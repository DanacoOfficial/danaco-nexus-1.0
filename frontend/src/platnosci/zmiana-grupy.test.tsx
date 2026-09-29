// S52: zmiana planu Pro ↔ Grupa w aplikacji — podgląd kosztu i potwierdzenie (za przełącznikiem serwera).

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Plany } from "./Plany";
import { opisPodgladu, osobyWroca } from "./ZmianaPlanuGrupy";
import {
  platnosciApi,
  type CennikInfo,
  type PlanInfo,
  type PodgladZmiany,
  type SubskrypcjaInfo,
} from "./api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ZAKRES_PROBNY = { dni: 0, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 };

function plan(kod: string, nazwa: string, zmiany: Partial<PlanInfo> = {}): PlanInfo {
  return {
    kod,
    nazwa,
    opis: "",
    bezplatny: false,
    znacznik: "",
    zawartosc: [],
    kredyty_okresowo: 20_000,
    okres_probny_dni: 0,
    probny: ZAKRES_PROBNY,
    przestrzen_mb: 2048,
    skrzynki_poczty: 10,
    wersjonowanie: true,
    synchronizacja: true,
    limity: { zadania_rownolegle: 8, plik_mb: 2048, automatyzacje: 20, konta: 1 },
    cena_miesiac_gr: 24_900,
    cena_rok_gr: 0,
    do_kupienia: { miesiac: true, rok: false },
    ...zmiany,
  };
}

const PRO = plan("pro", "Pro");
const GRUPA = plan("zespol", "Grupa", { oplata_za_miejsce: true, cena_miejsca_miesiac_gr: 4_900, miejsca_min: 2 });

function subskrypcja(zmiany: Partial<SubskrypcjaInfo> = {}): SubskrypcjaInfo {
  return {
    stan: {
      kod: "plan_aktywny",
      tytul: "Plan Pro jest aktywny",
      komunikat: "",
      dzialanie: "portal",
      etykieta_dzialania: "Zarządzaj planem",
      ton: "sukces",
    },
    faktura_do_zaplaty: null,
    ma_platny_plan: true,
    plan: "pro",
    nazwa_planu: "Pro",
    status: "aktywna",
    okres: "miesiac",
    okres_od: null,
    okres_do: "2026-10-17T00:00:00+00:00",
    anuluj_na_koniec: false,
    ma_konto_stripe: true,
    limity: PRO.limity,
    ...zmiany,
  };
}

function cennik(zmiany: Partial<CennikInfo> = {}): CennikInfo {
  return {
    waluta: "pln",
    sprzedaz_aktywna: true,
    plany: [PRO, GRUPA],
    subskrypcja: subskrypcja(),
    zmiana_grupy: true,
    ...zmiany,
  };
}

const PODGLAD: PodgladZmiany = {
  plan: "zespol",
  nazwa_planu: "Grupa",
  okres: "miesiac",
  miejsca: 2,
  znacznik: 1_790_000_000,
  kwota_zmiany_gr: 4_900,
  kwota_odnowienia_gr: 34_700,
  kwota_faktury_gr: 39_600,
  waluta: "pln",
  // Południe UTC: data wychodzi taka sama w każdej strefie czasowej środowiska testów.
  data_rozliczenia: "2026-10-17T12:00:00+00:00",
  odlaczeni_czlonkowie: 0,
};

const tekst = (napis: string) => napis.replace(/[  ]/g, " ");

function przyciskKarty(nazwa: string): HTMLElement {
  const karta = screen.getByRole("heading", { level: 2, name: nazwa }).closest("section");
  if (!karta) throw new Error(`brak karty planu ${nazwa}`);
  return within(karta).getByRole("button", { name: "Zmień na ten plan" });
}

describe("zmiana planu z Grupą w aplikacji", () => {
  it("przy włączonej zmianie Pro → Grupa otwiera podgląd kosztu zamiast kasy i potwierdza z tym samym znacznikiem", async () => {
    const zakup = vi.spyOn(platnosciApi, "zakup");
    const podglad = vi.spyOn(platnosciApi, "podgladZmiany").mockResolvedValue(PODGLAD);
    const zmiana = vi
      .spyOn(platnosciApi, "zmianaPlanu")
      .mockResolvedValue({ plan: "zespol", nazwa_planu: "Grupa", okres: "miesiac", miejsca: 2, odlaczeni_czlonkowie: 0 });
    const poZmianie = vi.fn();
    render(<Plany cennik={cennik()} onZmieniono={poZmianie} />);

    fireEvent.click(przyciskKarty("Grupa"));
    expect(screen.getByRole("heading", { name: "Zmiana na plan Grupa" })).toBeTruthy();
    expect(zakup).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Liczba osób w grupie") as HTMLInputElement).value).toBe("2");

    fireEvent.click(screen.getByRole("button", { name: "Sprawdź koszt zmiany" }));
    await waitFor(() => expect(podglad).toHaveBeenCalledWith("zespol", "miesiac", 2));
    expect(tekst((await screen.findByText(/dopłacisz/)).textContent ?? "")).toBe(
      "Za pozostałe dni tego okresu dopłacisz 49 zł. Doliczymy to do najbliższej faktury z 17 października 2026.",
    );
    expect(tekst(screen.getByText(/będzie kosztować/).textContent ?? "")).toBe(
      "Od 17 października 2026 plan Grupa będzie kosztować 347 zł miesięcznie.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Potwierdź zmianę planu" }));
    await waitFor(() => expect(zmiana).toHaveBeenCalledWith("zespol", "miesiac", 2, 1_790_000_000));
    expect(await screen.findByText("Zmiana przyjęta")).toBeTruthy();
    expect(poZmianie).toHaveBeenCalledOnce();
  });

  it("zmiana liczby osób wymaga nowego podglądu", async () => {
    const podglad = vi.spyOn(platnosciApi, "podgladZmiany").mockResolvedValue(PODGLAD);
    render(<Plany cennik={cennik()} />);
    fireEvent.click(przyciskKarty("Grupa"));
    fireEvent.click(screen.getByRole("button", { name: "Sprawdź koszt zmiany" }));
    await screen.findByRole("button", { name: "Potwierdź zmianę planu" });
    fireEvent.change(screen.getByLabelText("Liczba osób w grupie"), { target: { value: "4" } });
    expect(screen.queryByRole("button", { name: "Potwierdź zmianę planu" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sprawdź koszt zmiany" }));
    await waitFor(() => expect(podglad).toHaveBeenLastCalledWith("zespol", "miesiac", 4));
  });

  it("bez przełącznika serwera zostaje dotychczasowa droga przez kasę", async () => {
    const zakup = vi.spyOn(platnosciApi, "zakup").mockRejectedValue(new Error("odmowa"));
    const podglad = vi.spyOn(platnosciApi, "podgladZmiany");
    render(<Plany cennik={cennik({ zmiana_grupy: false })} />);
    fireEvent.click(przyciskKarty("Grupa"));
    await waitFor(() => expect(zakup).toHaveBeenCalledWith("zespol", "miesiac", ""));
    expect(podglad).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Zmiana na plan Grupa" })).toBeNull();
  });

  it("z Grupy na Pro: zwrot na poczet faktury i zapowiedź rozwiązania grupy", () => {
    const zdania = opisPodgladu({
      ...PODGLAD,
      plan: "pro",
      nazwa_planu: "Pro",
      miejsca: 1,
      kwota_zmiany_gr: -2_850,
      kwota_odnowienia_gr: 24_900,
      odlaczeni_czlonkowie: 3,
    }).map(tekst);
    expect(zdania).toEqual([
      "Za niewykorzystane dni obecnego planu odliczymy 28,50 zł od najbliższej faktury z 17 października 2026.",
      "Od 17 października 2026 plan Pro będzie kosztować 249 zł miesięcznie.",
      "Grupa zostanie rozwiązana: 3 osoby wrócą do własnych planów.",
    ]);
  });

  it("odmienia liczbę osób po polsku", () => {
    expect(osobyWroca(1)).toBe("1 osoba wróci");
    expect(osobyWroca(2)).toBe("2 osoby wrócą");
    expect(osobyWroca(5)).toBe("5 osób wróci");
    expect(osobyWroca(12)).toBe("12 osób wróci");
    expect(osobyWroca(22)).toBe("22 osoby wrócą");
  });
});
