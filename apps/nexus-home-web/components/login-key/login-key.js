// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/login-key/login-key.js
// Responsibility:   Implements login-key.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie, przejdzZatwierdzony } from "../../js/api.js";
import { el, zablokowany } from "../../js/elements.js";
import { kluczeDostepuObslugiwane, uzyjKlucza } from "../../js/webauthn.js";

/**
 * Przycisk „Zaloguj się kluczem dostępu” (bez hasła). Pokazuje się tylko wtedy, gdy etap obsługuje klucze dostępu
 * (`GET /api/konto/stan`) i przeglądarka potrafi z nich korzystać. `kontekst.next` to adres powrotu po logowaniu.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("login-key");
  const blad = el("p", { class: "komunikat", role: "alert" });
  const przycisk = el("button", { class: "przycisk przycisk--drugi logowanie-kluczem-przycisk", type: "button", tekst: "Zaloguj się kluczem dostępu" });
  korzen.replaceChildren(przycisk, blad);

  przycisk.addEventListener("click", () => zablokowany(przycisk, async () => {
    blad.textContent = "";
    const opcje = await zadanie("POST", "/api/konto/logowanie/klucz/opcje", { next: kontekst.next });
    if (!opcje.ok) {
      blad.textContent = opcje.komunikat;
      return;
    }
    const odpowiedz = await uzyjKlucza(opcje.dane.opcje);
    if (odpowiedz.blad) {
      blad.textContent = odpowiedz.blad;
      return;
    }
    const wynik = await zadanie("POST", "/api/konto/logowanie/klucz", { wyzwanie: opcje.dane.wyzwanie, ...odpowiedz.dane });
    if (!wynik.ok) {
      blad.textContent = wynik.komunikat;
      return;
    }
    przejdzZatwierdzony(wynik.dane.dalej);
  }));

  return { pokaz: (dostepne) => { korzen.hidden = !(dostepne && kluczeDostepuObslugiwane()); } };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
