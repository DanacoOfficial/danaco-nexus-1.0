// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/new-password.js
// Responsibility:   Implements new-password.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "./api.js";
import { podlaczFormularz, podlaczPokazywanieHasla } from "./form.js";
import { tokenOdsylacza } from "./token-odsylacza.js";

const formularz = document.getElementById("nowe-haslo-formularz");
const bezOdsylacza = document.querySelector("[data-bez-odsylacza]");
const gotowe = document.querySelector("[data-gotowe]");
const nowyOdsylacz = document.querySelector("[data-nowy-odsylacz]");
const token = tokenOdsylacza();

if (!token) {
  bezOdsylacza.hidden = false;
} else {
  podlaczPokazywanieHasla(formularz);
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/account/recovery/password", { token, password: dane.nowe });
    if (!wynik.ok) {
      // Odsyłacz zużyty albo przeterminowany — jedyna droga dalej to nowy odsyłacz.
      nowyOdsylacz.hidden = !/odsyłacz/i.test(wynik.komunikat);
      return { blad: wynik.komunikat };
    }
    formularz.hidden = true;
    gotowe.hidden = false;
    document.getElementById("gotowe-tytul").focus();
    return { dalej: true };
  });
  formularz.hidden = false;
  formularz.querySelector("input").focus();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
