// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/nav-rail.test.tsx
// Responsibility:   Implements nav-rail.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  BottomBar,
  CHAT_ENTRY,
  NavRail,
  VOICE_ENTRY,
  dopasujDoWysokosci,
  grupyNawigacji,
  navEntries,
  podzialPaska,
  type NavEntry,
} from "../shell/module-nav";
import { MODULES } from "../modules/registry";

afterEach(cleanup);

function ikona() {
  return <svg />;
}

const DUZO: NavEntry[] = Array.from({ length: 18 }, (_, numer) => ({
  id: `modul-${numer}`,
  label: `Moduł ${numer}`,
  description: `Opis ${numer}`,
  icon: ikona,
}));

describe("pasek modułów", () => {
  it("pokazuje wszystkie pozycje, także gdy jest ich więcej niż mieści ekran", () => {
    render(<NavRail entries={DUZO} activeId="modul-0" onSelect={() => undefined} />);
    for (const pozycja of DUZO) {
      expect(screen.getByRole("button", { name: pozycja.label })).toBeTruthy();
    }
  });

  it("lista modułów jest przewijalna, a nie przycięta", () => {
    const { container } = render(<NavRail entries={DUZO} activeId="modul-0" onSelect={() => undefined} />);
    const lista = container.querySelector("nav div.overflow-y-auto");
    expect(lista).toBeTruthy();
    expect(lista?.className).toContain("min-h-0");
    expect(lista?.className).toContain("flex-1");
  });

  it("zaznacza aktywny moduł atrybutem aria-current", () => {
    render(<NavRail entries={DUZO} activeId="modul-7" onSelect={() => undefined} />);
    expect(screen.getByRole("button", { name: "Moduł 7" }).getAttribute("aria-current")).toBe("page");
  });

  it("wykaz pozycji zaczyna się czatem i głosem, a dalej idą moduły rejestru", () => {
    const pozycje = navEntries(MODULES);
    expect(pozycje[0].id).toBe(CHAT_ENTRY.id);
    expect(pozycje[1].id).toBe(VOICE_ENTRY.id);
    expect(pozycje.length).toBe(MODULES.length + 2);
    // Moduł „Narzędzia" musi być na liście — to on pokazuje pełny zakres agenta.
    expect(pozycje.some((pozycja) => pozycja.id === "mozliwosci")).toBe(true);
  });
});

describe("etykiety modułów", () => {
  it("mieszczą się w pasku 88 px — najwyżej 11 znaków", () => {
    // Dłuższa etykieta jest ucinana wielokropkiem i moduł przestaje być rozpoznawalny
    // („Narzę…”, „Kalen…”). Pasek ma 88 px, etykieta stoi pod ikoną i ma do dyspozycji
    // około 76 px — przy kroju interfejsu w 11 px mieści się jedenaście znaków.
    for (const modul of MODULES) {
      expect(modul.label.length, `etykieta „${modul.label}” jest za długa`).toBeLessThanOrEqual(11);
    }
    for (const pozycja of [CHAT_ENTRY, VOICE_ENTRY]) {
      expect(pozycja.label.length).toBeLessThanOrEqual(11);
    }
  });

  it("każdy moduł trafia do którejś grupy paska", () => {
    // Grupa „Pozostałe” jest siatką bezpieczeństwa, nie miejscem docelowym: nowy moduł
    // ma dostać swoje miejsce w wykazie, a nie lądować na końcu bez związku z resztą.
    const wszystkie = navEntries(MODULES);
    const grupy = grupyNawigacji(wszystkie);
    const zgrupowane = grupy.flatMap((grupa) => grupa.pozycje);
    expect(zgrupowane.length).toBe(wszystkie.length);
    expect(grupy.map((grupa) => grupa.tytul)).not.toContain("Pozostałe");
  });
});

// --- arkusz „Więcej” na telefonie ---------------------------------------------------------
//
// Arkusz był siatką osiemnastu jednakowych kafli: zasłaniał trzy czwarte ekranu, a każda
// pozycja wyglądała tak samo ważna i nie mówiła nic poza nazwą. Teraz każda forma ma swoje
// zadanie — wyszukiwarka, szybki wybór, zgrupowana lista z opisami, osobny pasek obsługi
// konta na dole. Testy pilnują, że te formy są i że się nie zlewają z powrotem w jedną.

describe("arkusz modułów na telefonie", () => {
  const WPISY: NavEntry[] = [
    CHAT_ENTRY,
    VOICE_ENTRY,
    ...["pliki", "cloud", "wiedza", "poczta", "kalendarz", "obrazy", "kod", "ustawienia", "platnosci"].map(
      (id) => ({ id, label: id, description: `Opis modułu ${id}`, icon: ikona }),
    ),
  ];

  function otworz() {
    render(<BottomBar entries={WPISY} activeId="chat" onSelect={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: /Więcej/ }));
    return screen.getByRole("dialog", { name: "Wszystkie moduły" });
  }

  it("działania okna podane przez powłokę stoją w sekcji „Okno” i zamykają arkusz", () => {
    const naTerminal = vi.fn();
    render(
      <BottomBar
        entries={WPISY}
        activeId="chat"
        onSelect={() => undefined}
        akcjeOkna={[{ id: "terminal", label: "Terminal", description: "Powłoka w drugim panelu okna", icon: ikona, onSelect: naTerminal }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Więcej/ }));
    const arkusz = screen.getByRole("dialog", { name: "Wszystkie moduły" });
    expect(arkusz.textContent).toContain("Okno");
    fireEvent.click(screen.getByRole("button", { name: /Terminal/ }));
    expect(naTerminal).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "Wszystkie moduły" })).toBeNull();
  });

  it("ma wyszukiwarkę, bo przy kilkunastu modułach szybciej się wpisuje niż szuka wzrokiem", () => {
    otworz();
    expect(screen.getByRole("searchbox", { name: "Szukaj modułu" })).toBeTruthy();
  });

  it("zawęża listę do wpisanego słowa, także bez polskich znaków", () => {
    otworz();
    fireEvent.change(screen.getByRole("searchbox", { name: "Szukaj modułu" }), {
      target: { value: "poczt" },
    });
    expect(screen.getByRole("button", { name: /poczta/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^obrazy/ })).toBeNull();
  });

  it("pokazuje opis przy każdej pozycji, a nie samą nazwę", () => {
    otworz();
    expect(screen.getByText("Opis modułu kod")).toBeTruthy();
  });

  it("dzieli pozycje na grupy zamiast sypać wszystkim naraz", () => {
    const arkusz = otworz();
    const naglowki = [...arkusz.querySelectorAll("div.uppercase")].map((el) => el.textContent);
    expect(naglowki).toContain("Rozmowa");
    expect(naglowki).toContain("Biuro");
  });

  it("obsługę konta trzyma osobno, pod kreską — to nie są narzędzia do pracy", () => {
    const arkusz = otworz();
    const stopka = arkusz.querySelector("div.border-t");
    expect(stopka?.textContent).toContain("ustawienia");
    expect(stopka?.textContent).toContain("platnosci");
  });

  it("nie zjada całego ekranu i przewija się w środku", () => {
    const arkusz = otworz();
    expect(arkusz.className).toContain("max-h-[78dvh]");
    expect(arkusz.querySelector("div.overflow-y-auto")).toBeTruthy();
  });

  it("zostaje otwarty, gdy kursor wejdzie w pole wyszukiwania", () => {
    // Dolny pasek chowa się na czas pisania. Dopóki chowanie obejmowało cały komponent,
    // ustawienie kursora w polu wyszukiwania arkusza zamykało arkusz w tej samej chwili,
    // w której się otwierał.
    otworz();
    const pole = screen.getByRole("searchbox", { name: "Szukaj modułu" });
    fireEvent.focusIn(pole);
    expect(screen.getByRole("dialog", { name: "Wszystkie moduły" })).toBeTruthy();
  });

  it("gdy nic nie pasuje, mówi to wprost zamiast pokazywać pustkę", () => {
    otworz();
    fireEvent.change(screen.getByRole("searchbox", { name: "Szukaj modułu" }), {
      target: { value: "nieistniejace" },
    });
    expect(screen.getByText("Nic takiego tu nie ma.")).toBeTruthy();
  });
});


describe("nadmiar paska komputera", () => {
  it("rzadsze moduły schodzą pod „Więcej”, a codzienne zostają w pasku", () => {
    const { pasek, wiecej } = podzialPaska(navEntries(MODULES));
    const wPasku = pasek.map((pozycja) => pozycja.id);
    const podWiecej = wiecej.map((pozycja) => pozycja.id);
    expect(wPasku).toContain("chat");
    expect(wPasku).toContain("pliki");
    expect(wPasku).toContain("kod");
    expect(podWiecej).toContain("ustawienia");
    expect(podWiecej).toContain("platnosci");
    // Żadna pozycja nie może wypaść z obu list.
    expect(pasek.length + wiecej.length).toBe(navEntries(MODULES).length);
  });

  it("pasek rysuje przycisk „Więcej” zamiast ukrywać pozycje poza widokiem", () => {
    render(<NavRail entries={navEntries(MODULES)} activeId="chat" onSelect={() => undefined} />);
    expect(screen.getByText("Więcej")).toBeTruthy();
    // Moduł spod „Więcej” nie stoi w pasku jako osobna pozycja.
    expect(screen.queryByRole("button", { name: /^Twój plan$/ })).toBeNull();
  });

  it("gdy pracujemy w module spod „Więcej”, przycisk pokazuje jego nazwę", () => {
    render(<NavRail entries={navEntries(MODULES)} activeId="ustawienia" onSelect={() => undefined} />);
    expect(screen.getByText("Ustawienia")).toBeTruthy();
    expect(screen.queryByText("Więcej")).toBeNull();
  });
});


// --- dopasowanie paska do wysokości okna (11.2) -----------------------------------------------

describe("pasek modułów dopasowany do wysokości okna", () => {
  const wszystkie = navEntries(MODULES);
  const { pasek } = podzialPaska(wszystkie);
  const ids = (lista: NavEntry[]) => lista.map((pozycja) => pozycja.id);

  it("bez miar pokazuje wszystkie pozycje", () => {
    expect(dopasujDoWysokosci(pasek, "chat", null)).toEqual({ pasek, nadmiar: [] });
  });

  it("przy dużej wysokości nic nie schodzi do „Więcej”", () => {
    const wynik = dopasujDoWysokosci(pasek, "chat", { dostepna: 1200, wiersz: 50 });
    expect(wynik.nadmiar).toEqual([]);
  });

  it("przy niskim oknie nadmiar schodzi do „Więcej”, a pasek i nadmiar razem dają wszystkie pozycje", () => {
    const wynik = dopasujDoWysokosci(pasek, "chat", { dostepna: 380, wiersz: 50 });
    expect(wynik.nadmiar.length).toBeGreaterThan(0);
    expect(ids([...wynik.pasek, ...wynik.nadmiar]).sort()).toEqual(ids(pasek).sort());
    // Czat i głos nigdy nie schodzą, a schodzą pozycje z końca paska.
    expect(ids(wynik.pasek).slice(0, 2)).toEqual(["chat", "glos"]);
    expect(ids(wynik.nadmiar)).not.toContain("chat");
  });

  it("aktywny moduł zostaje w pasku, także gdy stoi na końcu i normalnie by się nie zmieścił", () => {
    const ostatni = pasek[pasek.length - 1]!.id;
    const bez = dopasujDoWysokosci(pasek, "chat", { dostepna: 380, wiersz: 50 });
    expect(ids(bez.nadmiar)).toContain(ostatni);
    const z = dopasujDoWysokosci(pasek, ostatni, { dostepna: 380, wiersz: 50 });
    expect(ids(z.pasek)).toContain(ostatni);
  });

  it("gęstszy wiersz mieści więcej pozycji przy tej samej wysokości", () => {
    const zwykly = dopasujDoWysokosci(pasek, "chat", { dostepna: 380, wiersz: 50 });
    const gesty = dopasujDoWysokosci(pasek, "chat", { dostepna: 380, wiersz: 37 });
    expect(gesty.pasek.length).toBeGreaterThan(zwykly.pasek.length);
  });

  it("nawet przy bardzo małej wysokości czat i głos zostają w pasku", () => {
    const wynik = dopasujDoWysokosci(pasek, "chat", { dostepna: 10, wiersz: 50 });
    expect(ids(wynik.pasek)).toEqual(["chat", "glos"]);
  });

  describe("w pasku na ekranie", () => {
    afterEach(() => vi.restoreAllMocks());

    function zmierzone(dostepna: number, wiersz: number, wysokoscOkna: number) {
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(dostepna);
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(wiersz);
      vi.stubGlobal("innerHeight", wysokoscOkna);
    }

    it("pozycja, która się nie mieści, jest w menu „Więcej”, a nie ginie pod krawędzią", () => {
      zmierzone(380, 50, 720);
      render(<NavRail entries={wszystkie} activeId="chat" onSelect={() => undefined} />);
      const pasekDom = screen.getByRole("navigation", { name: "Moduły" });
      const wPasku = [...pasekDom.querySelectorAll("[role=group] button")].map((b) => b.textContent);
      expect(wPasku[0]).toBe("Czat");
      const ostatni = pasek[pasek.length - 1]!;
      expect(wPasku).not.toContain(ostatni.label);
      fireEvent.click(screen.getByRole("button", { name: /Więcej/ }));
      const menu = screen.getByRole("menu");
      expect(menu.textContent).toContain(ostatni.label);
    });

    it("poniżej 800 px wysokości wiersze są gęstsze", () => {
      zmierzone(900, 37, 720);
      render(<NavRail entries={wszystkie} activeId="chat" onSelect={() => undefined} />);
      expect(screen.getByRole("button", { name: "Czat" }).className).toContain("py-0.5");
    });

    it("od 800 px wysokości wiersze są zwykłe", () => {
      zmierzone(900, 50, 900);
      render(<NavRail entries={wszystkie} activeId="chat" onSelect={() => undefined} />);
      expect(screen.getByRole("button", { name: "Czat" }).className).toContain("py-1");
      expect(screen.getByRole("button", { name: "Czat" }).className).not.toContain("py-0.5");
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
