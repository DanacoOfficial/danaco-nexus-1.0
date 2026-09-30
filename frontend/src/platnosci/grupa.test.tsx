// Panel grupy: co widzi założyciel, co widzi członek i czego nikt nie zrobi przypadkiem.
//
// Plan „Grupa” dawało się kupić, ale nie dawało się nikogo do grupy dodać. Testy pilnują
// tego, co w tym panelu kosztuje pieniądze albo odbiera komuś dostęp: kto może zapraszać,
// kto kogo usuwa i czy rzeczy nieodwracalne nie stoją na wierzchu jako zwykłe przyciski.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { Grupa } from "./Grupa";
import { PlatnosciPage } from "./index";
import { grupaApi, platnosciApi, type CennikInfo, type GrupaInfo, type PodgladZaproszenia } from "./api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SZEF = {
  uzytkownik_id: "1",
  email: "szef@example.com",
  nazwa: "Szef",
  rola: "zalozyciel" as const,
  to_ja: true,
};
const PRACOWNIK = {
  uzytkownik_id: "2",
  email: "pracownik@example.com",
  nazwa: "Pracownik",
  rola: "czlonek" as const,
  to_ja: false,
};

function grupa(nadpisz: Partial<GrupaInfo> = {}): GrupaInfo {
  return {
    id: "g1",
    nazwa: "Kancelaria",
    jestem_zalozycielem: true,
    miejsca: 5,
    czlonkowie: [SZEF, PRACOWNIK],
    zaproszenia: [],
    ...nadpisz,
  };
}

describe("panel grupy", () => {
  it("rozwiązanie grupy pyta w oknie aplikacji, nie w oknie przeglądarki", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: grupa() });
    const rozwiaz = vi.spyOn(grupaApi, "rozwiaz").mockResolvedValue({ grupa: null });
    const okno = vi.spyOn(window, "confirm");
    render(<Grupa />);

    fireEvent.click(await screen.findByRole("button", { name: "Rozwiąż grupę" }));
    const pytanie = await screen.findByRole("dialog", { name: "Rozwiązać grupę?" });
    expect(pytanie.textContent).toContain("Każdy wróci do rozliczania się na własnym koncie.");
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(rozwiaz).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Rozwiąż grupę" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Rozwiąż grupę" }));
    await waitFor(() => expect(rozwiaz).toHaveBeenCalledTimes(1));
    expect(okno).not.toHaveBeenCalled();
  });

  it("bez grupy tłumaczy, na czym polega plan, i pozwala ją założyć", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: null, miejsca: 5 });
    const zaloz = vi.spyOn(grupaApi, "zaloz").mockResolvedValue({ grupa: grupa() });
    render(<Grupa />);
    await screen.findByText(/kupuje ją\s+założyciel/);
    fireEvent.change(screen.getByLabelText("Nazwa grupy"), { target: { value: "Kancelaria" } });
    fireEvent.click(screen.getByRole("button", { name: "Załóż grupę" }));
    await waitFor(() => expect(zaloz).toHaveBeenCalledWith("Kancelaria"));
  });

  it("założycielowi mówi wprost, że to z jego puli schodzi praca całej grupy", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: grupa() });
    render(<Grupa />);
    expect(await screen.findByText(/z Twojej puli dostępu/)).toBeTruthy();
    expect(screen.getByText(/2 z 5 miejsc/)).toBeTruthy();
  });

  it("członkowi nie pokazuje zapraszania ani rozwiązania grupy", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({
      grupa: grupa({ jestem_zalozycielem: false, czlonkowie: [{ ...SZEF, to_ja: false }, { ...PRACOWNIK, to_ja: true }] }),
    });
    render(<Grupa />);
    await screen.findByText(/wspólnej puli założyciela/);
    expect(screen.queryByRole("button", { name: "Zaproś" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rozwiąż grupę" })).toBeNull();
  });

  it("usunięcie i przekazanie roli stoją pod trzema kropkami, a nie na wierzchu", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: grupa() });
    render(<Grupa />);
    await screen.findByText("Kancelaria");
    expect(screen.queryByRole("menuitem", { name: "Usuń z grupy" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Działania: pracownik@example.com" }));
    expect(screen.getByRole("menuitem", { name: "Usuń z grupy" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Przekaż rolę założyciela" })).toBeTruthy();
  });

  it("założyciel nie ma przy sobie żadnych działań — najpierw musi przekazać rolę", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: grupa() });
    render(<Grupa />);
    await screen.findByText("Kancelaria");
    expect(screen.queryByRole("button", { name: "Działania: szef@example.com" })).toBeNull();
  });

  it("zaproszenie oddaje odsyłacz do przekazania, bo poczta bywa nieskonfigurowana", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: grupa() });
    vi.spyOn(grupaApi, "zapros").mockResolvedValue({
      grupa: grupa({ zaproszenia: [{ email: "nowy@example.com", wygasa: "2026-10-04T00:00:00Z" }] }),
      odsylacz: "/m/platnosci?zaproszenie=abc",
    });
    render(<Grupa />);
    await screen.findByText("Kancelaria");
    fireEvent.change(screen.getByLabelText("Adres osoby zapraszanej"), {
      target: { value: "nowy@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zaproś" }));
    expect(await screen.findByText(/\/m\/platnosci\?zaproszenie=abc/)).toBeTruthy();
  });

  it("przy komplecie miejsc nie da się zaprosić kolejnej osoby", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({
      grupa: grupa({ miejsca: 2 }),
    });
    render(<Grupa />);
    await screen.findByText(/komplet/);
    expect(screen.getByRole("button", { name: "Zaproś" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("zaproszenie z odsyłacza", () => {
  // Odsyłacz prowadził do strony portalu, której nie było, a przyjęcia nikt nie wołał.
  // Teraz sekcja Grupa czyta token z adresu, pokazuje kartę i po przyjęciu zdejmuje token.
  const PODGLAD: PodgladZaproszenia = {
    grupa: "Kancelaria",
    zalozyciel: "Szef",
    zalozyciel_email: "szef@example.com",
    email: "pracownik@example.com",
    wygasa: "2026-10-12T10:00:00+00:00",
  };
  const JAKO_CZLONEK = grupa({
    jestem_zalozycielem: false,
    czlonkowie: [{ ...SZEF, to_ja: false }, { ...PRACOWNIK, to_ja: true }],
  });

  beforeEach(() => {
    window.history.replaceState(null, "", "/m/platnosci?zaproszenie=abc&zrodlo=poczta");
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("bez tokenu w adresie nie ma karty i nikt nie pyta o zaproszenie", async () => {
    window.history.replaceState(null, "", "/m/platnosci");
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: null, miejsca: 5 });
    const podglad = vi.spyOn(grupaApi, "podglad");
    render(<Grupa />);
    await screen.findByRole("button", { name: "Załóż grupę" });
    expect(screen.queryByText("Zaproszenie do grupy")).toBeNull();
    expect(podglad).not.toHaveBeenCalled();
  });

  it("pokazuje kartę zamiast zakładania grupy, przyjmuje zaproszenie i zdejmuje token z adresu", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: null, miejsca: 5 });
    const podglad = vi.spyOn(grupaApi, "podglad").mockResolvedValue({ zaproszenie: PODGLAD });
    const przyjmij = vi.spyOn(grupaApi, "przyjmij").mockResolvedValue({ grupa: JAKO_CZLONEK });
    const poPrzyjeciu = vi.fn();
    render(<Grupa onPrzyjecie={poPrzyjeciu} />);

    expect(await screen.findByText(/Szef \(szef@example\.com\) zaprasza Cię do grupy „Kancelaria”/)).toBeTruthy();
    expect(podglad).toHaveBeenCalledWith("abc");
    expect(screen.queryByRole("button", { name: "Załóż grupę" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Przyjmij zaproszenie" }));

    await waitFor(() => expect(przyjmij).toHaveBeenCalledWith("abc"));
    expect((await screen.findByRole("status")).textContent).toBe(
      "Zaproszenie przyjęte — jesteś w grupie „Kancelaria”.",
    );
    // Stan grupy z odpowiedzi serwera: widok członka, bez karty zaproszenia.
    expect(screen.getByText(/wspólnej puli założyciela/)).toBeTruthy();
    expect(screen.queryByText("Zaproszenie do grupy")).toBeNull();
    expect(window.location.pathname + window.location.search).toBe("/m/platnosci?zrodlo=poczta");
    expect(poPrzyjeciu).toHaveBeenCalledTimes(1);
  });

  it("odmowę przyjęcia pokazuje słowami serwera i zostawia token w adresie", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: null, miejsca: 5 });
    vi.spyOn(grupaApi, "podglad").mockResolvedValue({ zaproszenie: PODGLAD });
    vi.spyOn(grupaApi, "przyjmij").mockRejectedValue(
      new ApiError(400, "Wszystkie miejsca w grupie są już zajęte — poproś założyciela o zwolnienie albo dokupienie miejsca."),
    );
    const poPrzyjeciu = vi.fn();
    render(<Grupa onPrzyjecie={poPrzyjeciu} />);

    fireEvent.click(await screen.findByRole("button", { name: "Przyjmij zaproszenie" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Wszystkie miejsca w grupie są już zajęte — poproś założyciela o zwolnienie albo dokupienie miejsca.",
    );
    expect(window.location.search).toContain("zaproszenie=abc");
    expect(poPrzyjeciu).not.toHaveBeenCalled();
  });

  it.each([
    "Zaproszenie wystawiono na inny adres e-mail.",
    "Zaproszenie straciło ważność — poproś o nowe.",
    "To zaproszenie zostało już wykorzystane.",
  ])("odmowa z podglądu: „%s” bez przycisku przyjęcia", async (powod) => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: null, miejsca: 5 });
    vi.spyOn(grupaApi, "podglad").mockRejectedValue(new ApiError(400, powod));
    const przyjmij = vi.spyOn(grupaApi, "przyjmij");
    render(<Grupa />);

    expect((await screen.findByRole("alert")).textContent).toBe(powod);
    expect(screen.queryByRole("button", { name: "Przyjmij zaproszenie" })).toBeNull();
    expect(przyjmij).not.toHaveBeenCalled();
    expect(screen.queryByText(/Kancelaria/)).toBeNull();

    // Zamknięcie zdejmuje token i przywraca zwykły widok sekcji.
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    expect(await screen.findByRole("button", { name: "Załóż grupę" })).toBeTruthy();
    expect(window.location.search).toBe("?zrodlo=poczta");
  });

  it("po przyjęciu strona Płatności wczytuje od nowa pasek dostępu i limity planu", async () => {
    // Członek pracuje od tej chwili na puli założyciela i z limitami jego planu — stare liczby
    // obok „jesteś w grupie” wyglądałyby na błąd.
    const cennik = vi.spyOn(platnosciApi, "cennik").mockResolvedValue({
      waluta: "pln",
      sprzedaz_aktywna: true,
      plany: [],
      subskrypcja: {
        stan: { kod: "plan", tytul: "Plan Osobisty", komunikat: "", dzialanie: "brak", etykieta_dzialania: "", ton: "informacja" },
        faktura_do_zaplaty: null,
        ma_platny_plan: false,
        plan: "osobisty",
        nazwa_planu: "Osobisty",
        status: "aktywna",
        okres: "miesiac",
        okres_od: null,
        okres_do: null,
        anuluj_na_koniec: false,
        ma_konto_stripe: false,
        limity: { zadania_rownolegle: 1, plik_mb: 100, automatyzacje: 0, konta: 1 },
      },
    } satisfies CennikInfo);
    const kredyty = vi.spyOn(platnosciApi, "kredyty").mockResolvedValue({
      zuzycie: 0.2,
      stan: "w_porzadku",
      wyczerpane: false,
      historia: [],
      doladowanie: { minimum_gr: 2_000, maksimum_gr: 20_000, kwoty_szybkie_gr: [], sprzedaz: false },
    });
    vi.spyOn(platnosciApi, "faktury").mockResolvedValue([]);
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: null, miejsca: 5 });
    vi.spyOn(grupaApi, "podglad").mockResolvedValue({ zaproszenie: PODGLAD });
    vi.spyOn(grupaApi, "przyjmij").mockResolvedValue({ grupa: JAKO_CZLONEK });
    render(<PlatnosciPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Przyjmij zaproszenie" }));

    await screen.findByRole("status");
    await waitFor(() => expect(cennik).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(kredyty).toHaveBeenCalledTimes(2));
  });

  it("konto już w grupie widzi odmowę nad własną grupą", async () => {
    vi.spyOn(grupaApi, "moja").mockResolvedValue({ grupa: grupa() });
    vi.spyOn(grupaApi, "podglad").mockRejectedValue(
      new ApiError(400, "To konto już należy do grupy — najpierw z niej wyjdź."),
    );
    render(<Grupa />);

    expect((await screen.findByRole("alert")).textContent).toContain("najpierw z niej wyjdź");
    expect(screen.getByRole("heading", { name: "Kancelaria" })).toBeTruthy();
  });
});

describe("cena planu grupowego", () => {
  it("pokazuje opłatę za plan i osobno za każdą osobę", async () => {
    // Cennik z 28.09.2026: Grupa = opłata za plan (jak Pro) + 49 zł za osobę, co najmniej dwie.
    // Sama kwota planu czytałaby się jak cały rachunek grupy.
    const { Plany } = await import("./Plany");
    const { PLAN_ZA_UZYTKOWNIKA } = await import("./api");
    const plan = {
      kod: PLAN_ZA_UZYTKOWNIKA,
      nazwa: "Grupa",
      opis: "Dla rodziny albo małego zespołu.",
      bezplatny: false,
      znacznik: "",
      zawartosc: [],
      limity: { plik_mb: 2048 },
      cena_miesiac_gr: 24_900,
      cena_rok_gr: 0,
      oplata_za_miejsce: true,
      cena_miejsca_miesiac_gr: 4_900,
      cena_miejsca_rok_gr: 0,
      miejsca_min: 2,
      do_kupienia: { miesiac: true, rok: false },
      okres_probny_dni: 0,
    } as unknown as Parameters<typeof Plany>[0]["cennik"]["plany"][number];
    const cennik = {
      waluta: "pln",
      plany: [plan],
      sprzedaz: { aktywna: true, komunikat: "" } as unknown,
      subskrypcja: { stan: "brak", plan: "", okres: "", faktura_do_zaplaty: null } as unknown,
    } as unknown as Parameters<typeof Plany>[0]["cennik"];
    render(<Plany cennik={cennik} />);
    expect(screen.getByText(/249,00\s*zł|249\s*zł/)).toBeTruthy();
    expect(screen.getByText(/\+ 49(,00)?\s*zł za osobę \(min\. 2\)/)).toBeTruthy();
  });
});
