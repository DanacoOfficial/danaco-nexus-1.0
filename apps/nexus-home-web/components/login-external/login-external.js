// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/login-external/login-external.js
// Responsibility:   Implements login-external.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el } from "../../js/elements.js";

const BLEDY = {
  sesja: "Sesja wygasła. Spróbuj jeszcze raz.",
  wygasle: "Logowanie wygasło. Zacznij jeszcze raz.",
  odmowa: "Dostawca nie potwierdził logowania.",
  dostawca: "Dostawca logowania nie odpowiedział poprawnie. Spróbuj za chwilę.",
  adres: "Dostawca nie potwierdził adresu e-mail, więc nie założymy konta tą drogą.",
  konto_istnieje: "Konto z tym adresem już istnieje. Zaloguj się hasłem, a w panelu konta połącz konto zewnętrzne.",
  brak_konta: "Nie ma jeszcze konta połączonego z tym kontem zewnętrznym. Załóż konto, zaznaczając akceptację regulaminu.",
  rejestracja_zamknieta: "Zakładanie kont jest wstrzymane.",
  adres_wybor: "Konto zaczyna się od wyboru nazwy adresu. Załóż je formularzem, a konto zewnętrzne połącz potem w panelu konta.",
  zablokowane: "Nie możesz teraz zalogować się tym kontem. Napisz do nas przez formularz kontaktowy.",
};

/**
 * Przyciski logowania i zakładania konta kontem Google albo Microsoft. Bez skonfigurowanego dostawcy komponent
 * się nie pokazuje. `kontekst`: `cel` (`logowanie` albo `rejestracja`), `next`, `zgoda()` — czy zaznaczono
 * akceptację regulaminu (tylko przy rejestracji). Komunikat błędu powrotu bierze z parametru `sso_blad`.
 */
export async function zamontuj(korzen, kontekst) {
  const komunikat = el("p", { class: "komunikat", role: "alert" });
  const parametry = new URLSearchParams(window.location.search);
  if (parametry.get("sso_blad")) komunikat.textContent = BLEDY[parametry.get("sso_blad")] || BLEDY.dostawca;
  const wynik = await zadanie("GET", "/api/account/sso");
  const dostawcy = wynik.ok ? wynik.dane.dostawcy : [];
  if (!dostawcy.length) {
    if (komunikat.textContent) {
      korzen.replaceChildren(komunikat);
      korzen.hidden = false;
    }
    return;
  }
  korzen.classList.add("login-external");
  const przyciski = dostawcy.map((dostawca) => {
    const przycisk = el("button", {
      class: "przycisk przycisk--drugi logowanie-zewnetrzne-przycisk",
      type: "button",
      tekst: `${kontekst.cel === "rejestracja" ? "Załóż konto przez" : "Zaloguj się przez"} ${dostawca.nazwa}`,
    });
    przycisk.addEventListener("click", () => {
      if (kontekst.cel === "rejestracja" && !kontekst.zgoda()) {
        komunikat.textContent = "Zaznacz akceptację regulaminu i polityki prywatności.";
        return;
      }
      const zapytanie = new URLSearchParams({ cel: kontekst.cel, next: kontekst.next || "" });
      if (kontekst.cel === "rejestracja") zapytanie.set("zgoda", "true");
      window.location.assign(`/api/account/sso/${dostawca.kod}/start?${zapytanie}`);
    });
    return przycisk;
  });
  korzen.replaceChildren(
    el("p", { class: "logowanie-zewnetrzne-podzial", tekst: "albo" }),
    el("div", { class: "logowanie-zewnetrzne-przyciski" }, przyciski),
    komunikat);
  korzen.hidden = false;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
