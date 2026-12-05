// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-log/panel-log.js
// Responsibility:   Implements panel-log.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatDaty } from "../../js/elements.js";

const ADRES = "/api/konto/dziennik";

/**
 * Sekcja „Dziennik bezpieczeństwa” panelu konta: ostatnie zdarzenia na koncie (logowania, zmiany hasła i adresu,
 * sesje, drugi składnik, blokady) z czasem, urządzeniem i adresem IP. Zwraca `{ odswiez }`; kontekst: `wylogowano()`.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-log");
  korzen.setAttribute("aria-labelledby", "dziennik-tytul");
  const zawartosc = el("div", { class: "panel-dziennik-zawartosc" });
  korzen.replaceChildren(
    el("h2", { id: "dziennik-tytul", tekst: "Dziennik bezpieczeństwa" }),
    el("p", { class: "tekst-pomocniczy", tekst: "Ostatnie zdarzenia na koncie. Jeśli coś w nim nie pasuje do Twoich działań, zmień hasło i zakończ pozostałe sesje." }),
    zawartosc,
  );

  function wiersz(wpis) {
    const miejsce = [wpis.urzadzenie, wpis.adres_ip ? `adres IP ${wpis.adres_ip}` : ""].filter(Boolean).join(", ");
    return el("li", { class: "wiersz" },
      el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
        el("strong", { tekst: wpis.opis }),
        el("span", { tekst: `${formatDaty.format(new Date(wpis.czas))}${miejsce ? `, ${miejsce}` : ""}` })));
  }

  async function wczytaj() {
    zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję dziennik…" }));
    const wynik = await zadanie("GET", ADRES);
    if (wynik.status === 401) return kontekst.wylogowano();
    if (!wynik.ok) {
      const ponow = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie" });
      ponow.addEventListener("click", wczytaj);
      zawartosc.replaceChildren(el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }), ponow);
      return undefined;
    }
    zawartosc.replaceChildren(
      wynik.dane.length
        ? el("ul", { class: "wiersze" }, wynik.dane.map(wiersz))
        : el("p", { class: "stan-listy", tekst: "Dziennik jest jeszcze pusty." }));
    return undefined;
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
