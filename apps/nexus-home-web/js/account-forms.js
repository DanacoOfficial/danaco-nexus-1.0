// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/account-forms.js
// Responsibility:   Implements account-forms.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie, przejdzZatwierdzony } from "./api.js";
import { podlaczFormularz } from "./form.js";

// `poMfa({ wyzwanie, metody })` wywołuje się, gdy konto wymaga drugiego składnika: sesja powstaje dopiero po nim.
export function formularzLogowania(formularz, next = "", poMfa = null) {
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/account/login", { email: dane.email, password: dane.haslo, next });
    if (!wynik.ok) return { blad: wynik.komunikat };
    if (wynik.dane.mfa && poMfa) {
      poMfa(wynik.dane);
      return { dalej: true };
    }
    przejdzZatwierdzony(wynik.dane.dalej);
    return { dalej: true };
  });
}

// `odpowiedzCaptcha()` zwraca token Turnstile (pusty, gdy etap nie wymaga captcha); `odswiezCaptcha()` odnawia widżet po błędzie.
export function formularzRejestracji(formularz, next = "", captcha = { odpowiedz: () => "", odswiez: () => {} }) {
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/account/registration", {
      email: dane.email || "",
      nazwa: dane.nazwa || "",
      email_kontaktowy: dane.email_kontaktowy || "",
      plan: dane.plan || "",
      okres: dane.okres || "",
      password: dane.haslo,
      name: dane.name || "",
      zgoda: dane.zgoda === true,
      captcha: captcha.odpowiedz(),
      next,
    });
    if (!wynik.ok) {
      captcha.odswiez();
      return { blad: wynik.komunikat };
    }
    przejdzZatwierdzony(wynik.dane.dalej);
    return { dalej: true };
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
