// Regresje cennika (plan lejka S15): krotność zakresu Pro, odmiana „zadań naraz” i przestrzeń
// Grupy „2 GB dla każdej osoby”. Zdania cennika są pisane na stałe, a liczby idą z serwera —
// test składa jedno z drugim na danych jak w katalogu planów (backend/nexus/platnosci/plany.py;
// ten sam związek na prawdziwym katalogu sprawdza backend/tests/test_regresja_lejka.py).

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Cennik } from "../../portal/strony/Cennik";
import { opisZakresuPracy, platnosciApi, zadaniaNaraz, type PlanInfo } from "../api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const KROTNOSCI: Record<string, number> = {
  dwukrotnie: 2,
  trzykrotnie: 3,
  czterokrotnie: 4,
  pięciokrotnie: 5,
  sześciokrotnie: 6,
  dziesięciokrotnie: 10,
};

function plan(kod: string, nazwa: string, kredyty: number, zadania: number, przestrzenMb: number): PlanInfo {
  return {
    kod,
    nazwa,
    opis: `Plan ${nazwa}.`,
    bezplatny: false,
    znacznik: "",
    zawartosc: [],
    kredyty_okresowo: kredyty,
    okres_probny_dni: kod === "osobisty" ? 7 : 0,
    probny: { dni: 7, przestrzen_mb: 100, kredyty: 300, skrzynki: 0, wersjonowanie: 0, synchronizacja: 0 },
    przestrzen_mb: przestrzenMb,
    skrzynki_poczty: kod === "osobisty" ? 1 : 10,
    wersjonowanie: kod !== "osobisty",
    synchronizacja: kod !== "osobisty",
    limity: { zadania_rownolegle: zadania, plik_mb: 2048, automatyzacje: 20, konta: 1 },
    cena_miesiac_gr: 4900,
    cena_rok_gr: 0,
    oplata_za_miejsce: kod === "zespol",
    do_kupienia: { miesiac: true, rok: false },
  };
}

// Wartości z katalogu planów: Osobisty 4000 i 4 zadania, Pro i Grupa 20 000 i 8 zadań, 2 GB na osobę.
const OSOBISTY = plan("osobisty", "Osobisty", 4000, 4, 1024);
const PRO = plan("pro", "Pro", 20000, 8, 2048);
const GRUPA = plan("zespol", "Grupa", 20000, 8, 2048);

async function wyrenderujCennik(): Promise<string> {
  vi.spyOn(platnosciApi, "cennikPubliczny").mockResolvedValue({
    waluta: "PLN",
    sprzedaz_aktywna: true,
    plany: [OSOBISTY, PRO, GRUPA],
  });
  render(createElement(Cennik));
  await waitFor(() => expect(screen.getAllByText(/Grupa/).length).toBeGreaterThan(0));
  return (document.body.textContent || "").replace(/\s+/g, " ");
}

describe("regresje cennika", () => {
  it("krotność zakresu Pro w cenniku zgadza się z przydziałami planów", async () => {
    const tekst = await wyrenderujCennik();
    const slowo = /Zakres pracy rośnie (\S+krotnie)/.exec(tekst)?.[1] ?? "";
    expect(KROTNOSCI[slowo]).toBe(PRO.kredyty_okresowo / OSOBISTY.kredyty_okresowo);
  });

  it("osiem zadań naraz — bez formy „8 zadania” na kartach i w opisach", async () => {
    const tekst = await wyrenderujCennik();
    expect(tekst).toContain("osiem zadań naraz");
    expect(tekst).toContain(zadaniaNaraz(8));
    expect(tekst).not.toMatch(/\b(8|osiem|Osiem) zadania\b/);
    expect(opisZakresuPracy(PRO)).toContain("8 zadań naraz");
    expect(opisZakresuPracy(OSOBISTY)).toContain("4 zadania naraz");
  });

  it("opis zakresu pracy: obietnica bez słowa „kredyt”, krotność tylko względem planu Osobistego", () => {
    expect(opisZakresuPracy(OSOBISTY)).toBe("Miesięczny zakres pracy · 4 zadania naraz");
    expect(opisZakresuPracy(OSOBISTY, OSOBISTY)).toBe("Miesięczny zakres pracy · 4 zadania naraz");
    expect(opisZakresuPracy(PRO)).toBe("Więcej pracy w miesiącu · 8 zadań naraz");
    expect(opisZakresuPracy(PRO, OSOBISTY)).toBe("5 razy więcej pracy niż w planie Osobistym · 8 zadań naraz");
    expect(opisZakresuPracy(GRUPA, OSOBISTY)).toBe(
      "5 razy więcej pracy niż w planie Osobistym, wspólnej dla całej grupy · 8 zadań naraz",
    );
    expect(opisZakresuPracy(GRUPA)).toBe("Więcej pracy w miesiącu, wspólnej dla całej grupy · 8 zadań naraz");
    const niecalkowita = { ...PRO, kredyty_okresowo: 10_000 };
    expect(opisZakresuPracy(niecalkowita, OSOBISTY)).toBe("Więcej pracy w miesiącu · 8 zadań naraz");
    for (const tekst of [opisZakresuPracy(PRO, OSOBISTY), opisZakresuPracy(OSOBISTY)]) {
      expect(tekst).not.toMatch(/kredyt/i);
    }
  });

  it("w Grupie każda osoba ma własne miejsce na pliki, nie wspólne", async () => {
    const tekst = await wyrenderujCennik();
    expect(tekst).toContain(`każda osoba ma własne ${GRUPA.przestrzen_mb / 1024} GB na pliki`);
    expect(tekst).not.toMatch(/\d+ GB (wspólnej|dla całej grupy)/);
  });
});
