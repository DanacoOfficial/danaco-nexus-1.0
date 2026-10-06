import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrakKredytow } from "./BrakKredytow";
import { odbierzWidokPlanu, OtwieraniePlanu, widokZAdresu, zadajWidokPlanu } from "./brakSrodkow";
import { Kredyty } from "./Kredyty";
import { MojaSubskrypcja } from "./MojaSubskrypcja";
import { Plany } from "./Plany";
import { StanPlanu } from "./StanPlanu";
import { odczytajPowrot, Potwierdzenie } from "./index";
import {
  kwota,
  opisOkresu,
  opisOkresuProbnego,
  opisPublikacjiStron,
  oszczednoscRoczna,
  planBiezacy,
  platnosciApi,
  wyliczenieKwot,
  zadaniaNaraz,
  type CennikInfo,
  type FakturaInfo,
  type KredytyInfo,
  type KuponInfo,
  type PlanInfo,
  type StanSprzedazy,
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

const KUPON_LATO: KuponInfo = {
  kod: "LATO2026",
  rabat_procent: 20,
  rabat_gr: 0,
  waluta: "pln",
  opis: "Lato 2026",
  wygasa_at: null,
};

const STAN_BEZPLATNY: StanSprzedazy = {
  kod: "plan_bezplatny",
  tytul: "Plan Osobisty",
  komunikat: "Pracujesz na planie bez opłat.",
  dzialanie: "wybierz_plan",
  etykieta_dzialania: "Wybierz plan",
  ton: "informacja",
};

function subskrypcja(zmiany: Partial<SubskrypcjaInfo> = {}): SubskrypcjaInfo {
  return {
    stan: STAN_BEZPLATNY,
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
    limity: PLAN_OSOBISTY.limity,
    ...zmiany,
  };
}

function cennik(zmiany: Partial<CennikInfo> = {}): CennikInfo {
  return {
    waluta: "pln",
    sprzedaz_aktywna: true,
    plany: [PLAN_OSOBISTY, PLAN_PRO],
    subskrypcja: subskrypcja(),
    ...zmiany,
  };
}

const FAKTURA_OTWARTA: FakturaInfo = {
  id: "f1",
  numer: "NEXUS-2026-0001",
  kwota_gr: 4900,
  waluta: "pln",
  status: "open",
  pdf_url: "",
  strona_url: "https://stripe.test/faktury/in_1",
  wystawiona_at: "2026-02-16T00:00:00+00:00",
  oplacona_at: null,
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

  it("nazywa okres rozliczeniowy", () => {
    expect(opisOkresu("rok")).toBe("rozliczenie roczne");
    expect(opisOkresu("")).toBe("");
  });

  it("rozpoznaje plan bieżący wraz z okresem", () => {
    const platny = subskrypcja({ plan: "pro", okres: "miesiac", ma_platny_plan: true });
    expect(planBiezacy(PLAN_PRO, platny, "miesiac")).toBe(true);
    expect(planBiezacy(PLAN_PRO, platny, "rok")).toBe(false);
    expect(planBiezacy(PLAN_OSOBISTY, subskrypcja(), "miesiac")).toBe(true);
  });

  it("czyta wynik powrotu ze Stripe", () => {
    expect(odczytajPowrot("?zakup=udany&sesja=cs_1")).toEqual({ wynik: "udany", sesja: "cs_1" });
    expect(odczytajPowrot("?zakup=anulowany").wynik).toBe("anulowany");
    expect(odczytajPowrot("?powrot=rozliczenia").wynik).toBe("rozliczenia");
    expect(odczytajPowrot("").wynik).toBe("");
  });
});

describe("widok stanu sprzedaży", () => {
  it("prowadzi do cennika, gdy konto jest na planie bezpłatnym", async () => {
    const wybierz = vi.fn();
    render(
      <StanPlanu
        stan={STAN_BEZPLATNY}
        faktura={null}
        zajety={false}
        onWybierzPlan={wybierz}
        onPortal={vi.fn()}
      />,
    );
    expect(screen.getByText("Plan Osobisty")).toBeTruthy();
    screen.getByRole("button", { name: "Wybierz plan" }).click();
    await waitFor(() => expect(wybierz).toHaveBeenCalled());
  });

  it("przy odrzuconej płatności prowadzi do zapłaty faktury", () => {
    render(
      <StanPlanu
        stan={{
          kod: "platnosc_odrzucona",
          tytul: "Płatność została odrzucona",
          komunikat: "Popraw dane karty albo zapłać fakturę.",
          dzialanie: "zaplac_fakture",
          etykieta_dzialania: "Zapłać fakturę",
          ton: "blad",
        }}
        faktura={FAKTURA_OTWARTA}
        zajety={false}
        onWybierzPlan={vi.fn()}
        onPortal={vi.fn()}
      />,
    );
    const odsylacz = screen.getByRole("link", { name: /Zapłać fakturę/ });
    expect(odsylacz.getAttribute("href")).toBe(FAKTURA_OTWARTA.strona_url);
  });
});

describe("ekran planów", () => {
  it("mówi wprost, że sprzedaż nie jest włączona i nie stawia planu jako dostępnego", () => {
    // Serwer przy wyłączonej sprzedaży zwraca do_kupienia=false dla każdego planu płatnego.
    const wstrzymany: PlanInfo = { ...PLAN_PRO, do_kupienia: { miesiac: false, rok: false } };
    render(
      <Plany cennik={cennik({ sprzedaz_aktywna: false, plany: [PLAN_OSOBISTY, wstrzymany] })} />,
    );
    expect(screen.getByText("Sprzedaż nie jest jeszcze włączona")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Wkrótce" }).hasAttribute("disabled")).toBe(true);
  });

  it("opisuje plan niedostępny w sprzedaży", () => {
    const wstrzymany: PlanInfo = { ...PLAN_PRO, do_kupienia: { miesiac: false, rok: false } };
    render(<Plany cennik={cennik({ plany: [wstrzymany] })} />);
    expect(screen.getByRole("button", { name: "Wkrótce" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/Damy znać, gdy ruszy/)).toBeTruthy();
  });

  it("przy opłaconym planie proponuje zmianę planu", () => {
    const platna = subskrypcja({ plan: "pro", okres: "miesiac", ma_platny_plan: true, status: "aktywna" });
    render(<Plany cennik={cennik({ subskrypcja: platna })} />);
    expect(screen.getByRole("button", { name: "Plan aktywny" }).hasAttribute("disabled")).toBe(true);
  });

  it("przy zmianie planu wysyła sprawdzony kod rabatowy", async () => {
    const przejscie = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, assign: przejscie },
    });
    vi.spyOn(platnosciApi, "kupon").mockResolvedValue(KUPON_LATO);
    const zakup = vi.spyOn(platnosciApi, "zakup").mockResolvedValue({
      url: "https://billing.stripe.test/bps_1",
      tryb: "portal",
      plan: "zespol",
      okres: "miesiac",
    });
    const platna = subskrypcja({ plan: "pro", okres: "miesiac", ma_platny_plan: true, status: "aktywna" });
    render(<Plany cennik={cennik({ plany: [PLAN_PRO, PLAN_ZESPOL], subskrypcja: platna })} />);
    fireEvent.click(screen.getByRole("button", { name: "Mam kod rabatowy" }));
    fireEvent.change(screen.getByLabelText("Kod rabatowy"), { target: { value: "LATO2026" } });
    screen.getByRole("button", { name: "Sprawdź" }).click();
    await waitFor(() => expect(screen.getByText(/Kod LATO2026 działa/)).toBeTruthy());
    screen.getByRole("button", { name: "Zmień na ten plan" }).click();
    await waitFor(() => expect(zakup).toHaveBeenCalledWith("zespol", "miesiac", "LATO2026"));
    // Potwierdzenie rysuje się po odpowiedzi zakupu — pod obciążeniem chwilę po samym wywołaniu.
    expect(await screen.findByText(/Zmianę na plan Zespół \(rozliczenie miesięczne\)/)).toBeTruthy();
    expect(przejscie).toHaveBeenCalledWith("https://billing.stripe.test/bps_1");
  });
});

describe("ekran planów: przełącznik okresu, kod rabatowy, plik, potwierdzenie", () => {
  it("bez cen rocznych nie pokazuje przełącznika, z ceną roczną — wraca", () => {
    const tylkoMiesiecznie: PlanInfo = { ...PLAN_PRO, cena_rok_gr: 0, do_kupienia: { miesiac: true, rok: false } };
    const { unmount } = render(<Plany cennik={cennik({ plany: [PLAN_OSOBISTY, tylkoMiesiecznie] })} />);
    expect(screen.queryByRole("group", { name: "Okres rozliczeniowy" })).toBeNull();
    unmount();

    render(<Plany cennik={cennik({ plany: [PLAN_PRO, PLAN_ZESPOL] })} />);
    expect(screen.getByRole("group", { name: "Okres rozliczeniowy" })).toBeTruthy();
  });

  it("w widoku rocznym plan bez oferty rocznej nie obiecuje ceny ani „Wkrótce”", () => {
    const tylkoMiesiecznie: PlanInfo = { ...PLAN_ZESPOL, cena_rok_gr: 0, do_kupienia: { miesiac: true, rok: false } };
    render(<Plany cennik={cennik({ plany: [PLAN_PRO, tylkoMiesiecznie] })} />);
    fireEvent.click(screen.getByRole("button", { name: "Rocznie" }));
    expect(screen.queryByText("Cena przy starcie")).toBeNull();
    expect(screen.queryByRole("button", { name: "Wkrótce" })).toBeNull();
    expect(screen.getByText("Ten plan rozliczamy tylko miesięcznie.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tylko miesięcznie" }).hasAttribute("disabled")).toBe(true);
  });

  it("pole kodu jest zwinięte bez kliknięcia, a kod z adresu kampanii je wypełnia", () => {
    const { unmount } = render(<Plany cennik={cennik({ plany: [PLAN_PRO] })} />);
    expect(screen.queryByLabelText("Kod rabatowy")).toBeNull();
    expect(screen.queryByPlaceholderText(/LATO2026/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mam kod rabatowy" }));
    expect((screen.getByLabelText("Kod rabatowy") as HTMLInputElement).value).toBe("");
    unmount();

    // Adres kampanii: /m/platnosci?kod=… (jak w teście zakupu — `location` podstawiony wprost).
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, search: "?kod=JESIEN10" },
    });
    render(<Plany cennik={cennik({ plany: [PLAN_PRO] })} />);
    expect((screen.getByLabelText("Kod rabatowy") as HTMLInputElement).value).toBe("JESIEN10");
  });

  it("podaje rozmiar pliku tak, jak mówi o nim człowiek", () => {
    render(<Plany cennik={cennik({ plany: [PLAN_PRO] })} />);
    expect(screen.getByText("Plik do 2 GB")).toBeTruthy();
    expect(screen.queryByText(/2048 MB/)).toBeNull();
  });

  it("po zakupie w okresie próbnym podaje datę końca, kwotę i drogę do rezygnacji", () => {
    const osobistyZCena: PlanInfo = { ...PLAN_OSOBISTY, cena_miesiac_gr: 8900, do_kupienia: { miesiac: true, rok: false } };
    const probna = subskrypcja({
      status: "probna",
      plan: "osobisty",
      nazwa_planu: "Osobisty",
      okres: "miesiac",
      okres_do: "2026-10-05T10:00:00+00:00",
      ma_platny_plan: true,
    });
    render(<Potwierdzenie cennik={cennik({ plany: [osobistyZCena], subskrypcja: probna })} />);
    const tekst = screen.getByText(/Okres próbny planu Osobisty trwa do/).textContent ?? "";
    expect(tekst).toContain("5 października 2026");
    expect(tekst).toMatch(/pobierzemy 89\s*zł/);
    expect(tekst).toContain("„Twój plan”");
    expect(tekst).toContain("„Zrezygnuj z planu”");
  });
});

describe("moja subskrypcja", () => {
  it("pozwala zrezygnować z opłaconego planu i wskazuje skutek", async () => {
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
    await waitFor(() => expect(screen.getByRole("button", { name: "Zrezygnuj z planu" })).toBeTruthy());
    expect(screen.getByText(/Plan działa do końca opłaconego okresu/)).toBeTruthy();
  });

  it("wskazuje zapłatę zaległej faktury", async () => {
    vi.spyOn(platnosciApi, "faktury").mockResolvedValue([FAKTURA_OTWARTA]);
    render(
      <MojaSubskrypcja
        subskrypcja={subskrypcja({ ma_platny_plan: true, ma_konto_stripe: true, status: "zalegla" })}
        onZmienPlan={vi.fn()}
        onPortal={vi.fn()}
        onOdswiez={vi.fn()}
      />,
    );
    await waitFor(() => expect(screen.getByRole("link", { name: /Zapłać fakturę/ })).toBeTruthy());
  });

  it("po zakupie pobiera faktury prosto ze Stripe", async () => {
    const pobranie = vi.spyOn(platnosciApi, "faktury").mockResolvedValue([]);
    render(
      <MojaSubskrypcja
        subskrypcja={subskrypcja({ ma_platny_plan: true, ma_konto_stripe: true })}
        poZakupie
        onZmienPlan={vi.fn()}
        onPortal={vi.fn()}
        onOdswiez={vi.fn()}
      />,
    );
    await waitFor(() => expect(pobranie).toHaveBeenCalledWith(true));
  });
});

const DOLADOWANIE = {
  minimum_gr: 2000,
  maksimum_gr: 20_000,
  kwoty_szybkie_gr: [2000, 5000, 10_000, 15_000, 20_000],
  sprzedaz: true,
};

const DOSTEP: KredytyInfo = {
  zuzycie: 0.94,
  stan: "konczy_sie",
  wyczerpane: false,
  historia: [{ powod: "przebieg", opis: "", kiedy: "2026-09-20T10:00:00Z" }],
  doladowanie: DOLADOWANIE,
};

describe("ekran planów: kredyty i okres próbny", () => {
  it("opisuje zakres pracy słowami, bez liczby kredytów", () => {
    // Kredyt jest jednostką rozliczeniową między nami a dostawcą modelu. Kupujący
    // porównuje plany po tym, ile nimi zrobi, a nie po liczbie, której nigdzie indziej
    // w produkcie nie zobaczy.
    const { container } = render(<Plany cennik={cennik({ plany: [PLAN_PRO] })} />);
    expect(container.textContent).not.toMatch(/kredyt/i);
    expect(screen.getByText(/zadania naraz|zadanie naraz/)).toBeTruthy();
  });

  it("karty Pro i Grupy pokazują krotność względem planu Osobistego, Grupa ze wspólnym zakresem", () => {
    const osobisty: PlanInfo = { ...PLAN_OSOBISTY, kredyty_okresowo: 4000, limity: { ...PLAN_OSOBISTY.limity, zadania_rownolegle: 4 } };
    const pro: PlanInfo = { ...PLAN_PRO, kredyty_okresowo: 20000, limity: { ...PLAN_PRO.limity, zadania_rownolegle: 8 } };
    const grupa: PlanInfo = { ...PLAN_ZESPOL, kod: "grupa", nazwa: "Grupa", kredyty_okresowo: 20000, oplata_za_miejsce: true };
    render(<Plany cennik={cennik({ plany: [osobisty, pro, grupa] })} />);
    expect(screen.getByText("Miesięczny zakres pracy · 4 zadania naraz")).toBeTruthy();
    expect(screen.getByText("5 razy więcej pracy niż w planie Osobistym · 8 zadań naraz")).toBeTruthy();
    expect(
      screen.getByText("5 razy więcej pracy niż w planie Osobistym, wspólnej dla całej grupy · 8 zadań naraz"),
    ).toBeTruthy();
  });

  it("odmienia liczbę zadań naraz po polsku", () => {
    // Pro i Grupa dają osiem zadań naraz: „8 zadania” byłoby błędem na karcie planu.
    expect(zadaniaNaraz(1)).toBe("jedno zadanie naraz");
    expect(zadaniaNaraz(4)).toBe("4 zadania naraz");
    expect(zadaniaNaraz(8)).toBe("8 zadań naraz");
    expect(zadaniaNaraz(12)).toBe("12 zadań naraz");
    expect(zadaniaNaraz(22)).toBe("22 zadania naraz");
  });

  it("przy planie z okresem próbnym mówi o nim obok przycisku zakupu", () => {
    const probny: PlanInfo = { ...PLAN_OSOBISTY, do_kupienia: { miesiac: true, rok: true }, cena_miesiac_gr: 2900 };
    render(<Plany cennik={cennik({ plany: [probny], subskrypcja: subskrypcja({ plan: "pro" }) })} />);
    expect(screen.getByText(/Pierwsze 7 dni bez opłaty/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Wybierz plan" })).toBeTruthy();
  });

  it("po wykorzystanym okresie próbnym nie obiecuje dni bez opłaty", () => {
    const probny: PlanInfo = { ...PLAN_OSOBISTY, do_kupienia: { miesiac: true, rok: true }, cena_miesiac_gr: 2900 };
    const konto = subskrypcja({ plan: "pro", probny_wykorzystany: true });
    render(<Plany cennik={cennik({ plany: [probny], subskrypcja: konto })} />);
    expect(screen.getByText(/Okres próbny został już wykorzystany/)).toBeTruthy();
    expect(screen.queryByText(/Pierwsze 7 dni bez opłaty/)).toBeNull();
  });
});

describe("wykorzystanie dostępu", () => {
  it("nie pokazuje żadnych liczb kredytów — tylko pasek", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(DOSTEP);
    const { container } = render(<Kredyty />);
    await screen.findByText("Wykorzystanie");
    // Pasek niesie stan dla czytnika ekranu, ale na ekranie nie ma sald ani sztuk.
    expect(screen.getByRole("meter", { name: "Wykorzystanie dostępu" })).toBeTruthy();
    expect(container.textContent).not.toMatch(/kredyt/i);
    // Saldo kredytów byłoby liczbą czterocyfrową; kwoty w złotych (10, 20, 150) zostają.
    expect(container.textContent).not.toMatch(/\d{4,}/);
  });

  it("pozwala przedłużyć dostęp kwotą z szybkiego wyboru", async () => {
    const przejscie = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, assign: przejscie },
    });
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(DOSTEP);
    const zakup = vi
      .spyOn(platnosciApi, "doladowanie")
      .mockResolvedValue({ url: "https://checkout.stripe.test/cs_2", tryb: "checkout" });
    render(<Kredyty />);
    // Formatowanie waluty wstawia spację nierozdzielającą, stąd wzorzec zamiast tekstu.
    (await screen.findByRole("button", { name: /^50[\s\u00a0\u202f]zł$/ })).click();
    await waitFor(() => expect(zakup).toHaveBeenCalledWith(5000));
    expect(przejscie).toHaveBeenCalledWith("https://checkout.stripe.test/cs_2");
  });

  it("przedłużenie tylko kwotami z cennika — bez pola własnej kwoty", async () => {
    // Cennik z 28.09.2026: 20, 50, 100, 150 albo 200 zł; własnej kwoty nie ma.
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue(DOSTEP);
    render(<Kredyty />);
    await screen.findByText(/Wybierz kwotę/);
    expect(screen.queryByLabelText("Kwota przedłużenia w złotych")).toBeNull();
    for (const zl of ["20", "50", "100", "150", "200"]) {
      expect(screen.getByRole("button", { name: new RegExp(`^${zl}(,00)?\\s*zł$`) })).toBeTruthy();
    }
  });

  it("świeże konto widzi zaproszenie do pierwszego zadania, nie wyczerpanie", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue({
      ...DOSTEP,
      stan: "w_porzadku",
      zuzycie: 0,
      start_dostepny: true,
    });
    const { container } = render(<Kredyty />);
    expect(await screen.findByText(/Zacznij od pierwszego zadania/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/wyczerpał/);
  });

  it("po zużyciu przydziału mówi o wyczerpaniu", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue({
      ...DOSTEP,
      stan: "wyczerpany",
      wyczerpane: true,
      zuzycie: 1,
      start_dostepny: false,
    });
    render(<Kredyty />);
    expect(await screen.findByText(/Dostęp w tym okresie się wyczerpał/)).toBeTruthy();
    expect(screen.queryByText(/Zacznij od pierwszego zadania/)).toBeNull();
  });

  it("bez uruchomionej sprzedaży mówi wprost, że przedłużenie będzie możliwe później", async () => {
    vi.spyOn(platnosciApi, "kredyty").mockResolvedValue({
      ...DOSTEP,
      doladowanie: { ...DOLADOWANIE, sprzedaz: false },
    });
    render(<Kredyty />);
    expect(await screen.findByText(/Przedłużenie dostępu będzie możliwe/)).toBeTruthy();
  });
});

describe("baner braku środków", () => {
  it("podaje powód odmowy i prowadzi do dokupienia dostępu albo zmiany planu", () => {
    const otworz = vi.fn();
    const zamknij = vi.fn();
    render(
      <OtwieraniePlanu.Provider value={otworz}>
        <BrakKredytow komunikat="Środki na koncie nie wystarczą na to zadanie." onZamknij={zamknij} />
      </OtwieraniePlanu.Provider>,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/nie wystarczą na to zadanie/);
    expect(screen.getByRole("alert").textContent).not.toMatch(/wyczerpał/);
    fireEvent.click(screen.getByRole("button", { name: "Dokup dostęp" }));
    expect(otworz).toHaveBeenLastCalledWith("subskrypcja");
    fireEvent.click(screen.getByRole("button", { name: "Zmień plan" }));
    expect(otworz).toHaveBeenLastCalledWith("plany");
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    expect(zamknij).toHaveBeenCalled();
  });

  it("poza oknem roboczym otwiera moduł planu w nowej karcie", () => {
    const okno = vi.spyOn(window, "open").mockReturnValue(null);
    render(<BrakKredytow komunikat="Środki na tym koncie się wyczerpały." />);
    fireEvent.click(screen.getByRole("button", { name: "Zmień plan" }));
    expect(okno).toHaveBeenCalledWith("/m/platnosci?widok=plany", "_blank", "noopener");
    expect(screen.queryByRole("button", { name: "Zamknij" })).toBeNull();
  });
});

describe("zakładka modułu planu zlecona z banera", () => {
  it("odczytuje zakładkę z adresu i zleconą przed otwarciem modułu tylko raz", () => {
    expect(widokZAdresu("?widok=plany")).toBe("plany");
    expect(widokZAdresu("?widok=cokolwiek")).toBeNull();
    zadajWidokPlanu("plany");
    expect(odbierzWidokPlanu()).toBe("plany");
    expect(odbierzWidokPlanu()).toBeNull();
  });
});

describe("nagłówki strony płatności", () => {
  // Pomiar na wydaniu 21.09.2026: `/m/platnosci` miał **zero** widocznych `h1` — tytuł
  // strony stał tylko w gałęzi wczytywania i błędu, a gotowa strona zaczynała się od `h2`.
  // Cennik z kolei miał własny `h1`, więc po przejściu na zakładkę „Plany i ceny” byłyby
  // dwa. Test pilnuje, żeby cennik pozostał sekcją, a nie drugą stroną.
  it("cennik jest sekcją drugiego stopnia, a nie osobną stroną", () => {
    const { container } = render(<Plany cennik={cennik({ plany: [PLAN_PRO] })} />);
    expect(container.querySelectorAll("h1").length).toBe(0);
    expect(screen.getByRole("heading", { level: 2, name: "Wybierz plan" })).toBeTruthy();
  });
});
