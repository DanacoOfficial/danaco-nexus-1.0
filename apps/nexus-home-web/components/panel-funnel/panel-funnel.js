// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-funnel/panel-funnel.js
// Responsibility:   Implements panel-funnel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatDaty, odmiana } from "../../js/elements.js";

const ADRES = "/api/account/administration/funnel";

const OKRESY = {
  dzien: { nazwa: "Dni", liczby: [7, 14, 30, 90], domyslna: 14 },
  tydzien: { nazwa: "Tygodnie", liczby: [4, 8, 12, 26, 52], domyslna: 12 },
  miesiac: { nazwa: "Miesiące", liczby: [3, 6, 12, 24, 36], domyslna: 12 },
};

const KOLUMNY = [
  ["rejestracja", "Rejestracje"],
  ["aktywacja", "Aktywacje"],
  ["zakup", "Zakupy planów"],
  ["zmiana_planu", "Zmiany planu"],
  ["rezygnacja", "Rezygnacje"],
  ["wycofanie_rezygnacji", "Cofnięte rezygnacje"],
  ["koniec_planu", "Końce planu"],
];

const NAZWY_PRZEJSC = { zakup: "Zakup planu", zmiana_planu: "Zmiana planu", koniec_planu: "Koniec planu" };

const formatDnia = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "UTC" });
const formatMiesiaca = new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" });
const dzien = (tekst) => new Date(`${tekst}T00:00:00Z`);

function etykietaOkresu(okres, od) {
  if (okres === "miesiac") return formatMiesiaca.format(dzien(od));
  return okres === "tydzien" ? `tydzień od ${formatDnia.format(dzien(od))}` : formatDnia.format(dzien(od));
}

function tabela(opis, naglowki, wiersze, ostatniWierszRazem = false) {
  const glowa = el("tr", {}, naglowki.map((tekst, indeks) =>
    el("th", { scope: "col", class: indeks ? "panel-lejek-liczba" : "", tekst })));
  const cialo = wiersze.map((wiersz, indeks) => el("tr",
    { class: ostatniWierszRazem && indeks === wiersze.length - 1 ? "panel-lejek-razem" : "" },
    wiersz.map((komorka, kolumna) => el(kolumna ? "td" : "th",
      { scope: kolumna ? undefined : "row", class: kolumna ? "panel-lejek-liczba" : "", tekst: String(komorka) }))));
  return el("div", { class: "panel-lejek-obudowa", tabindex: "0", role: "region", "aria-label": opis },
    el("table", { class: "panel-lejek-tabela" },
      el("caption", { class: "panel-lejek-opis-tabeli", tekst: opis }),
      el("thead", {}, glowa),
      el("tbody", {}, cialo)));
}

function sekcja(tytul, ...tresc) {
  return el("section", { class: "panel-lejek-sekcja" }, el("h3", { tekst: tytul }), ...tresc);
}

function stanBiezacy(stan) {
  const opis = el("dl", { class: "panel-lejek-stan" },
    ...[
      ["Konta", stan.konta],
      ["Aktywowane (weszły do aplikacji)", stan.aktywowane],
      ["Płatne plany", stan.platne_razem],
      ["Płatne plany z rezygnacją", stan.z_rezygnacja_razem],
    ].map(([nazwa, wartosc]) => el("div", {}, el("dt", { tekst: nazwa }), el("dd", { tekst: String(wartosc) }))));
  const wgPlanu = stan.platne_wg_planu.length
    ? tabela("Płatne plany według planu", ["Plan", "Konta", "Z rezygnacją"],
      stan.platne_wg_planu.map((p) => [p.plan_nazwa, p.liczba, p.z_rezygnacja]))
    : el("p", { class: "tekst-pomocniczy", tekst: "Żadne konto nie ma teraz płatnego planu." });
  return sekcja("Stan bieżący", opis, wgPlanu);
}

function zdarzenia(wynik) {
  const bezZdarzen = KOLUMNY.every(([rodzaj]) => wynik.razem[rodzaj] === 0);
  const poczatek = wynik.dane_od
    ? `Zdarzenia zapisujemy od ${formatDaty.format(new Date(wynik.dane_od))}; wcześniejszych nie ma w zestawieniu.`
    : "Zdarzeń jeszcze nie zapisano.";
  if (bezZdarzen) {
    return sekcja("Zdarzenia w okresach",
      el("p", { class: "stan-listy", tekst: `W wybranym zakresie nie było zdarzeń. ${poczatek}` }));
  }
  const wiersze = wynik.szeregi.map((szereg) =>
    [etykietaOkresu(wynik.okres, szereg.od), ...KOLUMNY.map(([rodzaj]) => szereg[rodzaj])]);
  wiersze.push(["Razem", ...KOLUMNY.map(([rodzaj]) => wynik.razem[rodzaj])]);
  const ile = wynik.szeregi.length;
  const zakres = `${ile} ${odmiana(ile, "okres", "okresy", "okresów")}, czas UTC`;
  return sekcja("Zdarzenia w okresach",
    el("p", { class: "tekst-pomocniczy", tekst: `${zakres}. ${poczatek}` }),
    tabela("Zdarzenia lejka w okresach", ["Okres", ...KOLUMNY.map(([, nazwa]) => nazwa)], wiersze, true));
}

function zakupy(wynik) {
  if (!wynik.zakupy_wg_planu.length) return null;
  return sekcja("Zakupy planów według planu",
    tabela("Zakupy planów według planu i okresu rozliczeniowego", ["Plan", "Rozliczenie", "Zakupy"],
      wynik.zakupy_wg_planu.map((p) => [p.plan_nazwa, p.okres === "rok" ? "roczne" : "miesięczne", p.liczba])));
}

function przejscia(wynik) {
  if (!wynik.przejscia.length) return null;
  return sekcja("Przejścia między planami",
    el("p", { class: "tekst-pomocniczy", tekst: "Zakup to przejście z planu Free, koniec planu — powrót do Free." }),
    tabela("Przejścia między planami", ["Zdarzenie", "Z planu", "Na plan", "Liczba"],
      wynik.przejscia.map((p) => [NAZWY_PRZEJSC[p.rodzaj] || p.rodzaj, p.z_nazwa, p.do_nazwa, p.liczba])));
}

/**
 * Panel „Lejek” administracji Home: rejestracje, aktywacje, zakupy planów, rezygnacje i przejścia między planami
 * w dniach, tygodniach albo miesiącach oraz stan bieżący. Dane: `GET /api/account/administration/funnel`.
 * Zwraca `{ odswiez }`; kontekst: `wylogowano()` (sesja wygasła).
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-funnel");
  // aria-labelledby wymaga roli: korzeń to zwykły div strony, więc panel jest nazwanym regionem.
  korzen.setAttribute("role", "region");
  korzen.setAttribute("aria-labelledby", "lejek-tytul");
  const stan = { okres: "tydzien", liczba: OKRESY.tydzien.domyslna };

  const wyborOkresu = el("select", { id: "lejek-okres", class: "panel-lejek-wybor" },
    Object.entries(OKRESY).map(([klucz, { nazwa }]) =>
      el("option", { value: klucz, selected: klucz === stan.okres, tekst: nazwa })));
  const wyborLiczby = el("select", { id: "lejek-liczba", class: "panel-lejek-wybor" });
  const zawartosc = el("div", { class: "panel-lejek-zawartosc", "aria-live": "polite", "aria-busy": "false" });

  function uzupelnijLiczby() {
    const { liczby, domyslna } = OKRESY[stan.okres];
    stan.liczba = domyslna;
    wyborLiczby.replaceChildren(...liczby.map((liczba) =>
      el("option", { value: String(liczba), selected: liczba === domyslna, tekst: String(liczba) })));
  }

  async function wczytaj() {
    zawartosc.setAttribute("aria-busy", "true");
    zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję zestawienie…" }));
    const wynik = await zadanie("GET", `${ADRES}?okres=${stan.okres}&liczba=${stan.liczba}`);
    zawartosc.setAttribute("aria-busy", "false");
    if (wynik.status === 401) return kontekst.wylogowano();
    if (!wynik.ok) {
      const bezPonowienia = wynik.status === 403 || wynik.status === 404;
      const ponow = bezPonowienia ? null
        : el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie" });
      if (ponow) ponow.addEventListener("click", wczytaj);
      zawartosc.replaceChildren(
        ...[el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }), ponow].filter(Boolean),
      );
      return undefined;
    }
    zawartosc.replaceChildren(
      ...[zdarzenia(wynik.dane), zakupy(wynik.dane), przejscia(wynik.dane), stanBiezacy(wynik.dane.stan)].filter(Boolean),
    );
    return undefined;
  }

  wyborOkresu.addEventListener("change", () => {
    stan.okres = wyborOkresu.value;
    uzupelnijLiczby();
    wczytaj();
  });
  wyborLiczby.addEventListener("change", () => {
    stan.liczba = Number(wyborLiczby.value);
    wczytaj();
  });
  uzupelnijLiczby();

  korzen.replaceChildren(
    el("h2", { id: "lejek-tytul", tekst: "Lejek" }),
    el("p", { class: "tekst-pomocniczy", tekst: "Rejestracje, aktywacje, zakupy planów i rezygnacje w okresach, z danych Nexus Home. Zestawienie nie zawiera adresów ani innych danych kont." }),
    el("div", { class: "panel-lejek-sterowanie" },
      el("div", { class: "pole" }, el("label", { for: "lejek-okres", tekst: "Okres" }), wyborOkresu),
      el("div", { class: "pole" }, el("label", { for: "lejek-liczba", tekst: "Liczba okresów" }), wyborLiczby)),
    zawartosc,
  );
  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
