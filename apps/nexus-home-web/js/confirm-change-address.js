// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/confirm-change-address.js
// Responsibility:   Implements confirm-change-address.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "./api.js";
import { tokenOdsylacza } from "./token-odsylacza.js";

const ladowanie = document.querySelector("[data-ladowanie]");
const gotowe = document.querySelector("[data-gotowe]");
const blad = document.querySelector("[data-blad]");
const ponow = document.querySelector("[data-ponow]");
const token = tokenOdsylacza();

async function potwierdz() {
  blad.hidden = true;
  ladowanie.hidden = false;
  const wynik = token
    ? await zadanie("POST", "/api/account/change-address/confirmation", { token })
    : { ok: false, status: 422, komunikat: "Odsyłacz jest niepełny. Otwórz go z wiadomości jeszcze raz." };
  ladowanie.hidden = true;
  if (wynik.ok) {
    document.querySelector("[data-opis-gotowe]").textContent =
      `Konto ma teraz adres ${wynik.dane.email}. Wszystkie sesje i aplikacje wylogowano, więc zaloguj się nowym adresem.`;
    gotowe.hidden = false;
    return;
  }
  document.querySelector("[data-komunikat]").textContent = wynik.komunikat;
  // Ponowienie ma sens tylko po błędzie połączenia albo serwera; odsyłacz zużyty się nie naprawi.
  ponow.hidden = !(wynik.status === 0 || wynik.status >= 500);
  blad.hidden = false;
}

ponow.addEventListener("click", potwierdz);
potwierdz();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
