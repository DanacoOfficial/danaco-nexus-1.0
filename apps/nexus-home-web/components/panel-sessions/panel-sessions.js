// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-sessions/panel-sessions.js
// Responsibility:   Implements panel-sessions.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatDaty, odmiana, zablokowany } from "../../js/elements.js";

const ADRES = "/api/account/sessions";

/**
 * Sekcja „Zalogowane przeglądarki” panelu konta: lista sesji w przeglądarkach (urządzenie, adres IP, aktywność),
 * zakończenie jednej sesji i wszystkich poza bieżącą. Zwraca `{ odswiez }`; kontekst: `wylogowano()`.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-sessions");
  korzen.setAttribute("aria-labelledby", "sesje-tytul");
  const komunikat = el("p", { class: "panel-sesje-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-sesje-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "sesje-tytul", tekst: "Zalogowane przeglądarki" }), komunikat, zawartosc);

  const pokaz = (tekst, blad = false) => {
    komunikat.textContent = tekst;
    komunikat.classList.toggle("komunikat--sukces", Boolean(tekst) && !blad);
    komunikat.setAttribute("role", blad ? "alert" : "status");
  };

  function wiersz(sesja) {
    const opis = el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
      el("strong", { tekst: sesja.biezaca ? `${sesja.urzadzenie} (ta przeglądarka)` : sesja.urzadzenie }),
      el("span", { tekst: `Adres IP: ${sesja.adres_ip || "nieznany"}` }),
      el("span", { tekst: `Zalogowano ${formatDaty.format(new Date(sesja.utworzona))}; ostatnia aktywność ${formatDaty.format(new Date(sesja.ostatnia_aktywnosc))}` }));
    if (sesja.biezaca) return el("li", { class: "wiersz" }, opis);
    const zakoncz = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Zakończ sesję" });
    zakoncz.addEventListener("click", () => zablokowany(zakoncz, async () => {
      const wynik = await zadanie("DELETE", `${ADRES}/${encodeURIComponent(sesja.id)}`);
      if (wynik.status === 401) return kontekst.wylogowano();
      if (!wynik.ok) return pokaz(wynik.komunikat, true);
      await wczytaj(false);
      return pokaz("Sesja została zakończona. Aplikacje zalogowane z tej przeglądarki też zostały wylogowane.");
    }));
    return el("li", { class: "wiersz" }, opis, zakoncz);
  }

  async function wczytaj(czysc = true) {
    if (czysc) pokaz("");
    zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję sesje…" }));
    const wynik = await zadanie("GET", ADRES);
    if (wynik.status === 401) return kontekst.wylogowano();
    if (!wynik.ok) {
      const ponow = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie" });
      ponow.addEventListener("click", () => wczytaj());
      zawartosc.replaceChildren(el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }), ponow);
      return undefined;
    }
    const inne = wynik.dane.filter((sesja) => !sesja.biezaca).length;
    const wszystkie = el("button", { class: "przycisk przycisk--drugi", type: "button", tekst: "Zakończ pozostałe sesje" });
    wszystkie.addEventListener("click", () => zablokowany(wszystkie, async () => {
      const koniec = await zadanie("DELETE", `${ADRES}/others`);
      if (koniec.status === 401) return kontekst.wylogowano();
      if (!koniec.ok) return pokaz(koniec.komunikat, true);
      await wczytaj(false);
      return pokaz(`Zakończono ${koniec.dane.zakonczone} ${odmiana(koniec.dane.zakonczone, "sesję", "sesje", "sesji")}.`);
    }));
    zawartosc.replaceChildren(
      el("ul", { class: "wiersze" }, wynik.dane.map(wiersz)),
      inne
        ? wszystkie
        : el("p", { class: "stan-listy", tekst: "Nie ma innych zalogowanych przeglądarek." }));
    return undefined;
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
