// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/__tests__/content-product.test.tsx
// Responsibility:   Implements content-product.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Treść dla użytkownika: język polski, jedna nazwa na byt, liczby z rejestru i obietnice
// pokrywające się z tym, co produkt robi. Testy pilnują tekstów, których nie widać w typach.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { STRONY_SEO } from "../data/pages-seo";
import { ODSYLACZE_PRAWNE } from "../landing/landing";
import {
  DZIEN,
  FILMY,
  GWARANCJE,
  KARTY,
  KROKI,
  LICZBY,
  NAGRANIA,
  PYTANIA as PYTANIA_PRODUKTU,
  ROZNICE,
  WSTEPY_SEKCJI,
  ZASADY,
} from "../landing/content";
import { WezwanieKoncowe, SekcjaCennik, SekcjaFilmy } from "../landing/sections";
import { LICZBA_PROGRAMOW } from "../data/tools";
import { module as modulChmury } from "../modules/cloud";
import { module as modulStron } from "../modules/pages";
import { nazwaRodzaju } from "../modules/research";
import { FUNKCJONALNOSCI, OFERTA, PYTANIA } from "../portal/content";
import { Funkcje } from "../portal/pages/features";
// Źródło strony produktu jako tekst: hero jest w JSX, więc nie da się go objąć
// przez stałe treści, a to właśnie w nim przeżyła obietnica „pod swoim adresem”.
import zrodloLandingu from "../landing/landing.tsx?raw";

afterEach(() => {
  cleanup();
  document.head.querySelectorAll("[data-portal-seo]").forEach((element) => element.remove());
});

describe("moduł Badania", () => {
  it("nazywa rodzaj badania po polsku", () => {
    expect(nazwaRodzaju("scholar")).toBe("Prace naukowe");
    expect(nazwaRodzaju("deep")).toBe("Sieć");
  });
});

describe("stopka strony produktu", () => {
  it("prowadzi do polityki prywatności, regulaminu i plików cookie w Nexus Home", () => {
    const adresy = ODSYLACZE_PRAWNE.map((pozycja) => pozycja.adres);
    expect(adresy).toEqual([
      "https://danaco-nexus.pl/privacy",
      "https://danaco-nexus.pl/terms",
      "https://danaco-nexus.pl/cookies",
    ]);
    expect(ODSYLACZE_PRAWNE.map((pozycja) => pozycja.etykieta)).toEqual([
      "Polityka prywatności",
      "Regulamin",
      "Pliki cookie",
    ]);
  });
});

describe("liczba programów na stronie produktu", () => {
  const teksty = [
    ...GWARANCJE.map((pozycja) => pozycja.opis),
    ...ROZNICE.map((pozycja) => pozycja.opis),
    ...LICZBY.map((pozycja) => `${pozycja.liczba} ${pozycja.podpis}`),
  ];

  it("podaje „ponad” liczbę programów serwera, zaokrągloną w dół do setek z rejestru", () => {
    expect(LICZBA_PROGRAMOW % 100).toBe(0);
    expect(LICZBY[0]).toEqual({ liczba: `${LICZBA_PROGRAMOW}+`, podpis: "specjalistycznych programów do Twojej dyspozycji" });
    expect(teksty.some((tekst) => tekst.includes(`ponad ${LICZBA_PROGRAMOW} programów`))).toBe(true);
  });

  it("nie wpisuje liczby narzędzi agenta poza katalogiem narzędzi", () => {
    for (const tekst of teksty) expect(tekst).not.toMatch(/\d+\s+narzędzi/);
  });
});

describe("nagłówki strony produktu", () => {
  it("nie powtarza tego samego nagłówka", () => {
    const naglowki = [
      ...KROKI.map((pozycja) => pozycja.tytul),
      ...KARTY.map((pozycja) => pozycja.naglowek),
      ...DZIEN.map((pozycja) => pozycja.tytul),
      ...NAGRANIA.map((pozycja) => pozycja.tytul),
      ...ROZNICE.map((pozycja) => pozycja.tytul),
      ...ZASADY.map((pozycja) => pozycja.tytul),
      ...GWARANCJE.map((pozycja) => pozycja.tytul),
    ];
    expect(new Set(naglowki).size).toBe(naglowki.length);
  });
});

describe("strona Funkcje w portalu", () => {
  it("ma jedną nazwę w tytule i korzyść w nagłówku", () => {
    render(<Funkcje />);
    // Tytuł idzie ze wspólnego pliku z serwerem (data/pages-seo.json) i ma nazwę produktu raz.
    expect(document.title).toBe(STRONY_SEO["/portal/funkcje"].tytul);
    expect(document.title.split("Danaco Nexus")).toHaveLength(2);
    const naglowek = screen.getByRole("heading", { level: 1 }).textContent ?? "";
    // Nagłówek ma mówić, co czytelnik z tego ma — nie powtarzać nazwy zakładki. Samo
    // brzmienie jest sprawą redakcji, więc test pilnuje kształtu, a nie jednego zdania:
    // wcześniej przypięty literał psuł się przy każdej poprawce tekstu.
    expect(naglowek.trim().split(/\s+/).length).toBeGreaterThanOrEqual(3);
    expect(naglowek.trim()).not.toBe("Funkcje");
    expect(document.body.textContent).not.toContain("Funkcjonalnoś");
  });
});

describe("obietnica publikacji strony", () => {
  const teksty = [
    ...OFERTA.flatMap((pozycja) => [pozycja.opis, ...pozycja.zakres]),
    ...FUNKCJONALNOSCI.map((pozycja) => pozycja.opis),
    ...PYTANIA.map((pozycja) => `${pozycja.pytanie} ${pozycja.odpowiedz}`),
    modulStron.description,
    // Strona produktu też to obiecuje, a wcześniej test jej nie obejmował: obietnica
    // „pod swoim adresem” przeżyła w nagłówku hero, choć w portalu była już poprawiona.
    ...KARTY.map((pozycja) => `${pozycja.naglowek} ${pozycja.opis} ${pozycja.narzedzia}`),
    ...ROZNICE.map((pozycja) => pozycja.opis),
    ...KROKI.map((pozycja) => pozycja.opis),
    ...GWARANCJE.map((pozycja) => pozycja.opis),
    ...PYTANIA_PRODUKTU.map((pozycja) => `${pozycja.pytanie} ${pozycja.odpowiedz}`),
    zrodloLandingu,
  ];

  // „Swoim adresem” mówimy też o adresie e-mail przy zakładaniu konta i to jest prawda —
  // zakazana jest wyłącznie obietnica, że **strona** staje pod adresem użytkownika.
  const ADRES_UZYTKOWNIKA = /(własnym|Twoim|swoim) adresem(?!\s+(e-mail|pocztow|poczty))/i;

  it("nie obiecuje publikacji pod adresem użytkownika", () => {
    for (const tekst of teksty) {
      expect(tekst).not.toMatch(ADRES_UZYTKOWNIKA);
    }
  });

  it("podaje postać adresu, pod którym strona staje", () => {
    expect(teksty.filter((tekst) => tekst.includes("/s/nazwa-strony/")).length).toBeGreaterThan(0);
  });
});

describe("cennik na stronie produktu i w portalu", () => {
  // Umowa planów platformy (07.10.2026): bez okresu próbnego i bez wejścia bez konta.
  const PROBNE = /próbn|wypróbuj|bez rejestracji|7 dni/i;

  it("odpowiedzi o cenie i pytania nie obiecują okresu próbnego ani wejścia bez konta", () => {
    const oCenie = PYTANIA_PRODUKTU.filter((pozycja) => pozycja.pytanie.includes("kosztuje"));
    expect(oCenie.length).toBeGreaterThan(0);
    for (const pozycja of [...PYTANIA_PRODUKTU, ...PYTANIA]) {
      expect(pozycja.odpowiedz, pozycja.pytanie).not.toMatch(PROBNE);
      expect(pozycja.odpowiedz, pozycja.pytanie).not.toMatch(/planie Osobistym|Pro i Grup/);
    }
  });

  it("sekcje, które widzi gość, nie mówią o okresie próbnym", () => {
    const { container: cennik, unmount } = render(<SekcjaCennik />);
    expect(cennik.textContent).not.toMatch(PROBNE);
    unmount();
    const { container: wezwanie } = render(<WezwanieKoncowe instaluj={null} />);
    expect(wezwanie.textContent).not.toMatch(PROBNE);
  });
});

describe("uruchomienie opisane w portalu", () => {
  // Klient dostaje cienką instalację z przeglądarki i loguje się kontem portalu
  // (backend/nexus/api/auth.py, `_konto_portalu`). Odesłanie go do polecenia na serwerze
  // kazałoby mu zrobić coś, czego w tym modelu wdrożenia nie ma jak wykonać.
  const uruchomienie = PYTANIA.find((pozycja) => pozycja.pytanie.includes("uruchomienie"));

  it("nie odsyła klienta do polecenia na serwerze ani do konta administratora", () => {
    expect(uruchomienie).toBeTruthy();
    expect(uruchomienie?.odpowiedz).not.toMatch(/nexus-cli|set-password|administrator/i);
  });

  it("mówi, że do aplikacji wpuszcza konto Nexus Home", () => {
    expect(uruchomienie?.odpowiedz).toContain("konto Nexus Home");
    expect(uruchomienie?.odpowiedz).toMatch(/logujesz się do aplikacji/);
  });
});

describe("podpowiedź synchronizacji kalendarza", () => {
  it("wskazuje moduł o nazwie, którą widzi użytkownik", () => {
    // Instrukcja w module Kalendarz odsyła do „moduł Chmura → Synchronizacja”; test pilnuje obu nazw.
    expect(modulChmury.label).toBe("Chmura");
  });
});

describe("sekcja z filmami na stronie produktu", () => {
  it("pokazuje oba filmy z tytułem i zdaniem opisu", () => {
    render(<SekcjaFilmy />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(WSTEPY_SEKCJI.dlaCiebie.tytul);
    FILMY.forEach((film) => {
      expect(screen.getByRole("heading", { level: 3, name: film.tytul })).toBeTruthy();
      expect(screen.getByText(film.opis)).toBeTruthy();
    });
  });

  it("opisuje oba zakresy: życie codzienne i pracę zawodową", () => {
    const opisy = FILMY.map((film) => film.opis.toLowerCase());
    // Odmiana dowolna („życie codzienne”, „pracę zawodową”) – liczy się, że oba zakresy są nazwane.
    expect(opisy.some((opis) => /życi\p{L}* codzienn/u.test(opis))).toBe(true);
    expect(opisy.some((opis) => /prac\p{L}* zawodow/u.test(opis))).toBe(true);
  });

  it("po kliknięciu plakatu otwiera film w powiększeniu", () => {
    render(<SekcjaFilmy />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByLabelText(/Odtwórz film „Nexus w pracy”/));
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toContain("Nexus w pracy");
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
