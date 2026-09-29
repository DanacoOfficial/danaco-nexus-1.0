// S29: pola przed kasą — akceptacja regulaminu z wersją i żądanie rozpoczęcia usługi — za przełącznikiem Z37.

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Plany } from "./Plany";
import { BLAD_ZGOD } from "./ZgodyPrzedKasa";
import { platnosciApi, type CennikInfo, type PlanInfo, type SubskrypcjaInfo, type ZgodyKasy } from "./api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PRO: PlanInfo = {
  kod: "pro",
  nazwa: "Pro",
  opis: "",
  bezplatny: false,
  znacznik: "",
  zawartosc: [],
  kredyty_okresowo: 20_000,
  okres_probny_dni: 0,
  probny: { dni: 0, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
  przestrzen_mb: 2048,
  skrzynki_poczty: 10,
  wersjonowanie: true,
  synchronizacja: true,
  limity: { zadania_rownolegle: 8, plik_mb: 2048, automatyzacje: 20, konta: 1 },
  cena_miesiac_gr: 24_900,
  cena_rok_gr: 0,
  do_kupienia: { miesiac: true, rok: false },
};

const BEZ_PLANU: SubskrypcjaInfo = {
  stan: {
    kod: "plan_bezplatny",
    tytul: "Konto bez wykupionego planu",
    komunikat: "",
    dzialanie: "wybierz_plan",
    etykieta_dzialania: "Wybierz plan",
    ton: "informacja",
  },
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
  limity: PRO.limity,
};

const ZGODY: ZgodyKasy = {
  wymagana: true,
  wersja: "1.3",
  data: "28 września 2026",
  regulamin: "Akceptuję regulamin Danaco Nexus (wersja 1.3 z 28 września 2026).",
  wykonanie: "Chcę, żeby Danaco Nexus zaczął działać od razu, przed upływem 14 dni na odstąpienie od umowy.",
};

function cennik(zmiany: Partial<CennikInfo> = {}): CennikInfo {
  return { waluta: "pln", sprzedaz_aktywna: true, plany: [PRO], subskrypcja: BEZ_PLANU, zgody_kasy: ZGODY, ...zmiany };
}

describe("pola przed kasą", () => {
  it("bez obu pól nie prowadzi do kasy: błąd przy polach i fokus na pierwszym niezaznaczonym", async () => {
    const zakup = vi.spyOn(platnosciApi, "zakup").mockResolvedValue({
      url: "https://checkout.stripe.test/cs",
      tryb: "checkout",
      plan: "pro",
      okres: "miesiac",
    });
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, assign: vi.fn() },
    });
    render(<Plany cennik={cennik()} />);
    const regulamin = screen.getByRole("checkbox", { name: ZGODY.regulamin });
    const wykonanie = screen.getByRole("checkbox", { name: ZGODY.wykonanie });
    expect(screen.getByRole("heading", { name: "Przed płatnością" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Wybierz plan" }));
    expect(screen.getByRole("alert").textContent).toBe(BLAD_ZGOD);
    expect(document.activeElement).toBe(regulamin);
    expect(regulamin.getAttribute("aria-invalid")).toBe("true");
    expect(zakup).not.toHaveBeenCalled();

    fireEvent.click(regulamin);
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wybierz plan" }));
    expect(document.activeElement).toBe(wykonanie);
    expect(zakup).not.toHaveBeenCalled();

    fireEvent.click(wykonanie);
    fireEvent.click(screen.getByRole("button", { name: "Wybierz plan" }));
    await waitFor(() =>
      expect(zakup).toHaveBeenCalledWith("pro", "miesiac", "", {
        akceptacja_regulaminu: true,
        natychmiastowe_wykonanie: true,
      }),
    );
  });

  it("przy wyłączonym wymogu ekran planów jest jak dotąd", async () => {
    const zakup = vi.spyOn(platnosciApi, "zakup").mockRejectedValue(new Error("stop"));
    render(<Plany cennik={cennik({ zgody_kasy: { ...ZGODY, wymagana: false } })} />);
    expect(screen.queryByRole("heading", { name: "Przed płatnością" })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wybierz plan" }));
    await waitFor(() => expect(zakup).toHaveBeenCalledWith("pro", "miesiac", ""));
  });

  it("starszy serwer bez pola zgód — bez pól przed kasą", () => {
    render(<Plany cennik={cennik({ zgody_kasy: undefined })} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
