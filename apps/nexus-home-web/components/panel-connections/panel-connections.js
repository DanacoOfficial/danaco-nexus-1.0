// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-connections/panel-connections.js
// Responsibility:   Implements panel-connections.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatDaty, replaceContent, zablokowany } from "../../js/elements.js";

const ADRES = "/api/account/sso";

const BLEDY = {
  sesja: "Sesja wygasła. Zaloguj się ponownie i spróbuj jeszcze raz.",
  zajete: "To konto zewnętrzne jest już połączone z innym kontem Danaco Nexus.",
  odmowa: "Dostawca nie potwierdził logowania.",
  wygasle: "Logowanie wygasło. Zacznij jeszcze raz.",
  dostawca: "Dostawca logowania nie odpowiedział poprawnie. Spróbuj za chwilę.",
};

/**
 * Sekcja „Konta zewnętrzne” panelu konta: połączenia z Google i Microsoft (lista, połączenie, odłączenie).
 * Zwraca `{ odswiez }`; kontekst: `wylogowano()`. Bez skonfigurowanego dostawcy sekcja pokazuje tylko wyjaśnienie.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-connections");
  korzen.setAttribute("aria-labelledby", "polaczenia-tytul");
  const komunikat = el("p", { class: "panel-polaczenia-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-polaczenia-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "polaczenia-tytul", tekst: "Konta zewnętrzne" }), komunikat, zawartosc);

  const pokaz = (tekst, blad = false) => {
    komunikat.textContent = tekst;
    komunikat.classList.toggle("komunikat--sukces", Boolean(tekst) && !blad);
    komunikat.setAttribute("role", blad ? "alert" : "status");
  };

  const parametry = new URLSearchParams(window.location.search);
  if (parametry.get("sso_blad")) pokaz(BLEDY[parametry.get("sso_blad")] || BLEDY.dostawca, true);

  function wiersz(polaczenie) {
    const odlacz = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Odłącz" });
    odlacz.addEventListener("click", () => zablokowany(odlacz, async () => {
      const wynik = await zadanie("DELETE", `${ADRES}/connections/${encodeURIComponent(polaczenie.id)}`);
      if (wynik.status === 401) return kontekst.wylogowano();
      if (!wynik.ok) return pokaz(wynik.komunikat, true);
      await wczytaj(false);
      return pokaz(`Odłączono konto ${polaczenie.nazwa}.`);
    }));
    const ostatnie = polaczenie.ostatnie_logowanie
      ? `Ostatnie logowanie: ${formatDaty.format(new Date(polaczenie.ostatnie_logowanie))}`
      : "Jeszcze nie użyte do logowania";
    return el("li", { class: "wiersz" },
      el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
        el("strong", { tekst: polaczenie.nazwa }),
        el("span", { tekst: `${polaczenie.email || "adres nieznany"}; połączono ${formatDaty.format(new Date(polaczenie.utworzone))}` }),
        el("span", { tekst: ostatnie })),
      odlacz);
  }

  async function wczytaj(czysc = true) {
    if (czysc && !parametry.get("sso_blad")) pokaz("");
    zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję połączenia…" }));
    const [dostawcy, lista] = await Promise.all([zadanie("GET", ADRES), zadanie("GET", `${ADRES}/connections`)]);
    if (lista.status === 401) return kontekst.wylogowano();
    if (!dostawcy.ok || !lista.ok) {
      const ponow = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie" });
      ponow.addEventListener("click", () => wczytaj());
      zawartosc.replaceChildren(el("p", { class: "komunikat", role: "alert", tekst: (lista.ok ? dostawcy : lista).komunikat }), ponow);
      return undefined;
    }
    const polaczone = new Set(lista.dane.map((wpis) => wpis.dostawca));
    const przyciski = dostawcy.dane.dostawcy
      .filter((dostawca) => !polaczone.has(dostawca.kod))
      .map((dostawca) => el("a", { class: "przycisk przycisk--drugi", href: `${ADRES}/${dostawca.kod}/start?cel=polaczenie`, tekst: `Połącz z kontem ${dostawca.nazwa}` }));
    replaceContent(
      zawartosc,
      el("p", { class: "tekst-pomocniczy", tekst: "Połączone konto Google albo Microsoft pozwala zalogować się bez wpisywania hasła. Jeśli masz włączony drugi składnik, nadal poprosimy o kod." }),
      lista.dane.length
        ? el("ul", { class: "wiersze" }, lista.dane.map(wiersz))
        : el("p", { class: "stan-listy", tekst: dostawcy.dane.dostawcy.length ? "Nie masz połączonych kont zewnętrznych." : "Logowanie kontem zewnętrznym nie jest teraz włączone." }),
      przyciski.length ? el("div", { class: "wiersz-akcji" }, przyciski) : null);
    return undefined;
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
