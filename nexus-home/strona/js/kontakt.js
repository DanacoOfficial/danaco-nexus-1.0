// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { zadanie } from "./api.js";
import { podlaczFormularz } from "./formularz.js";

const formularz = document.getElementById("kontakt-formularz");

const kontakt = podlaczFormularz(formularz, async (dane) => {
  const wynik = await zadanie("POST", "/api/konto/kontakt", {
    imie: dane.imie,
    email: dane.email,
    temat: dane.temat,
    tresc: dane.tresc,
  });
  if (!wynik.ok) return { blad: wynik.komunikat };
  kontakt.wyczysc();
  return { sukces: wynik.dane.komunikat };
});
