// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-data-sync/panel-data-sync.js
// Responsibility:   Implements panel-data-sync.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatDaty, odmiana, zablokowany } from "../../js/elements.js";

const ADRES = "/api/account/sync";
const KOD_ZLE_HASLO = "haslo_nieprawidlowe";

const elementy = (liczba) => `${liczba} ${odmiana(liczba, "element", "elementy", "elementów")}`;

export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-data-sync");
  const komunikat = el("p", { class: "panel-dane-sync-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-dane-sync-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "synchronizacja-tytul", tekst: "Synchronizacja Nexus One" }), komunikat, zawartosc);
  korzen.setAttribute("aria-labelledby", "synchronizacja-tytul");

  const pokazKomunikat = (tekst, blad = false) => {
    komunikat.textContent = tekst;
    komunikat.classList.toggle("komunikat--sukces", Boolean(tekst) && !blad);
    komunikat.setAttribute("role", blad ? "alert" : "status");
  };

  function formularzCzyszczenia() {
    const haslo = el("input", { id: "sync-haslo", name: "haslo", type: "password", autocomplete: "current-password", required: true, "aria-describedby": "sync-haslo-blad" });
    const blad = el("p", { class: "blad", id: "sync-haslo-blad", role: "alert" });
    const wyslij = el("button", { class: "przycisk przycisk--usun", type: "submit", tekst: "Wyczyść dane synchronizacji" });
    const formularz = el("form", { class: "panel-dane-sync-czyszczenie formularz formularz--w-karcie", novalidate: true },
      el("p", { class: "tekst-pomocniczy", tekst:
        "Dane konta znikną z serwera synchronizacji, ale zostaną w Twoich przeglądarkach. Przeglądarki wyślą je na serwer " +
        "od nowa przy następnej synchronizacji. Zmiany, których przeglądarka jeszcze nie wysłała, mogą zostać nadpisane." }),
      el("div", { class: "pole" }, el("label", { for: haslo.id, tekst: "Hasło do konta" }), haslo, blad),
      wyslij);
    formularz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      blad.textContent = "";
      if (!haslo.value) {
        blad.textContent = "Wpisz hasło.";
        return;
      }
      await zablokowany(wyslij, async () => {
        const wynik = await zadanie("DELETE", ADRES, { password: haslo.value });
        // 401 z kodem złego hasła zostaje przy formularzu; każde inne 401 to wygasła sesja.
        if (wynik.status === 401 && wynik.dane?.kod !== KOD_ZLE_HASLO) return kontekst.wylogowano();
        if (!wynik.ok) {
          blad.textContent = wynik.komunikat;
          return undefined;
        }
        await wczytaj(false);
        pokazKomunikat("Dane synchronizacji zostały wyczyszczone.");
        return undefined;
      });
    });
    return formularz;
  }

  function widok(dane) {
    const wyczysc = el("button", { class: "przycisk przycisk--drugi", type: "button", tekst: "Wyczyść dane synchronizacji", "aria-expanded": "false" });
    const miejsce = el("div", { class: "panel-dane-sync-miejsce-formularza" });
    wyczysc.addEventListener("click", () => {
      if (miejsce.firstChild) {
        miejsce.replaceChildren();
        wyczysc.setAttribute("aria-expanded", "false");
        return;
      }
      miejsce.append(formularzCzyszczenia());
      wyczysc.setAttribute("aria-expanded", "true");
      miejsce.querySelector("input").focus();
    });
    const przegladarki = dane.przegladarki.length
      ? el("ul", { class: "wiersze" }, dane.przegladarki.map((przegladarka) =>
        el("li", { class: "wiersz" }, el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
          el("strong", { tekst: przegladarka.nazwa }),
          el("span", { tekst: [przegladarka.system, przegladarka.wersja && `wersja ${przegladarka.wersja}`].filter(Boolean).join(", ") }),
          el("span", { tekst: `Ostatnia synchronizacja: ${formatDaty.format(new Date(przegladarka.ostatnio_at))}` })))))
      : el("p", { class: "stan-listy", tekst: "Żadna przeglądarka nie zsynchronizowała jeszcze danych tego konta." });
    const typy = dane.typy.length
      ? el("dl", { class: "dane" }, dane.typy.map((typ) => el("div", {}, el("dt", { tekst: typ.etykieta }), el("dd", { tekst: elementy(typ.elementy) }))))
      : el("p", { class: "stan-listy", tekst: "Na serwerze synchronizacji nie ma danych tego konta." });
    return [
      el("p", { class: "tekst-pomocniczy", tekst: "Nexus One synchronizuje zakładki, ustawienia i inne dane między Twoimi przeglądarkami. Aplikacje zalogowane kontem znajdziesz w sekcji Bezpieczeństwo, w części „Zalogowane aplikacje”." }),
      el("div", { class: "panel-dane-sync-blok" }, el("h3", { tekst: "Dane na serwerze" }), typy),
      el("div", { class: "panel-dane-sync-blok" }, el("h3", { tekst: "Przeglądarki" }), przegladarki),
      el("div", { class: "panel-dane-sync-blok" }, wyczysc, miejsce),
    ];
  }

  async function wczytaj(pokazLadowanie = true) {
    if (pokazLadowanie) zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję dane synchronizacji…" }));
    const wynik = await zadanie("GET", ADRES);
    if (wynik.status === 401) return kontekst.wylogowano();
    if (!wynik.ok) {
      return zawartosc.replaceChildren(
        el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }),
        el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie", onclick: () => wczytaj() }));
    }
    if (wynik.dane.wylaczone) return zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: wynik.dane.komunikat }));
    return zawartosc.replaceChildren(...widok(wynik.dane));
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
