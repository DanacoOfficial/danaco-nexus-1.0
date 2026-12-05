// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/page.js
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zamontujCennik } from "./pricing.js";
import { podlaczPokazywanieHasla } from "./form.js";
import { formularzLogowania, formularzRejestracji } from "./account-forms.js";
import { pokazStanKonta, podlaczMenu } from "./menu-session.js";
import { uzupelnijKarty } from "./product-card.js";

(() => {
  const ustawMenu = podlaczMenu();

  const okno = document.getElementById("logowanie");
  document.querySelectorAll("[data-otworz-logowanie]").forEach((el) => el.addEventListener("click", (e) => {
    e.preventDefault();
    ustawMenu(false);
    if (!okno.open) okno.showModal();
    okno.querySelector("input").focus();
  }));
  okno.querySelectorAll("[data-zamknij]").forEach((el) => el.addEventListener("click", () => okno.close()));
  okno.addEventListener("click", (e) => { if (e.target === okno) okno.close(); });

  podlaczPokazywanieHasla();
  formularzLogowania(okno.querySelector("form"));
  formularzRejestracji(document.getElementById("rejestracja"));

  let zalogowany = false;
  const odnosnikPlanu = (plan) => {
    const odnosnik = document.createElement("a");
    odnosnik.className = "przycisk przycisk--drugi przycisk--maly";
    if (!zalogowany) {
      odnosnik.href = "#konto";
      odnosnik.textContent = "Załóż konto";
    } else if (plan.bezplatny) {
      odnosnik.href = "/account";
      odnosnik.textContent = "Twoje konto";
    } else {
      odnosnik.href = "/account/plans";
      odnosnik.textContent = "Wybierz plan";
    }
    odnosnik.setAttribute("aria-label", `${odnosnik.textContent}: ${plan.nazwa}`);
    return odnosnik;
  };
  const cennik = zamontujCennik(document.querySelector("[data-cennik]"), {
    akcja: odnosnikPlanu,
    poWczytaniu: uzupelnijKarty,
  });

  pokazStanKonta().then((jestZalogowany) => {
    if (!jestZalogowany) return;
    zalogowany = true;
    cennik.odswiez();
  });
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
