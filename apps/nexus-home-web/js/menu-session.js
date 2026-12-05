// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/menu-session.js
// Responsibility:   Implements menu-session.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "./api.js";

/** Menu nawigacji w wąskim układzie; zwraca funkcję otwierającą i zamykającą menu. */
export function podlaczMenu() {
  const menu = document.querySelector("[data-menu]");
  const nawigacja = document.getElementById("nawigacja");
  const ustawMenu = (otwarte) => {
    menu.setAttribute("aria-expanded", String(otwarte));
    nawigacja.classList.toggle("otwarta", otwarte);
  };
  menu.addEventListener("click", () => ustawMenu(menu.getAttribute("aria-expanded") !== "true"));
  nawigacja.addEventListener("click", (e) => { if (e.target.closest("a")) ustawMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nawigacja.classList.contains("otwarta")) { ustawMenu(false); menu.focus(); }
  });
  return ustawMenu;
}

/** Zalogowany odwiedzający zamiast „Zaloguj się” widzi przejście do konta; zwraca, czy ktoś jest zalogowany. */
export async function pokazStanKonta() {
  const wynik = await zadanie("GET", "/api/account/session");
  if (!wynik.ok || !wynik.dane || !wynik.dane.konto) return false;
  document.querySelectorAll("[data-gosc]").forEach((el) => { el.hidden = true; });
  document.querySelectorAll("[data-zalogowany]").forEach((el) => { el.hidden = false; });
  return true;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
