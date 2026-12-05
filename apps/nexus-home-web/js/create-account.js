// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/create-account.js
// Responsibility:   Implements create-account.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie, parametrNext, przejdzZatwierdzony, adresZNext } from "./api.js";
import { podlaczPokazywanieHasla } from "./form.js";
import { formularzRejestracji } from "./account-forms.js";
import { zamontuj as zamontujCaptcha } from "../components/captcha-turnstile/captcha-turnstile.js";
import { zamontuj as zamontujPoleAdresu } from "../components/field-address/field-address.js";
import { zamontuj as zamontujWyborPlanu } from "../components/plan-selection/plan-selection.js";
import { zamontuj as zamontujLogowanieZewnetrzne } from "../components/login-external/login-external.js";

const next = parametrNext();
const formularz = document.getElementById("rejestracja-formularz");
const ladowanie = document.querySelector("[data-ladowanie]");
const zamkniete = document.querySelector("[data-rejestracja-zamknieta]");

document.querySelectorAll("[data-link-next]").forEach((link) => {
  link.setAttribute("href", adresZNext(link.getAttribute("href"), next));
});
podlaczPokazywanieHasla(formularz);

const [sesja, stan] = await Promise.all([
  zadanie("GET", adresZNext("/api/account/session", next)),
  zadanie("GET", "/api/account/state"),
]);
const captcha = zamontujCaptcha(document.querySelector('[data-komponent="captcha-turnstile"]'), {
  klucz: stan.ok ? stan.dane.captcha_klucz || "" : "",
});
// Z domeną kont (`domena_kont`) konto zaczyna się od wyboru nazwy adresu, a adres kontaktowy jest opcjonalny.
// Pola dopisujemy przed `formularzRejestracji`, bo walidacja zbiera pola formularza w chwili podłączenia.
const domenaKont = stan.ok ? stan.dane.domena_kont || "" : "";
if (domenaKont) {
  formularz.querySelector("[data-pole-email]").remove();
  zamontujPoleAdresu(formularz.querySelector('[data-komponent="field-address"]'), { domena: domenaKont, zadanie });
  formularz.querySelector("[data-pole-kontaktowy]").hidden = false;
} else {
  formularz.querySelector("[data-pole-kontaktowy]").remove();
}
zamontujWyborPlanu(formularz.querySelector('[data-komponent="plan-selection"]'), { zadanie });
formularzRejestracji(formularz, next, captcha);
// Przy wstrzymanym zakładaniu kont przycisków kont zewnętrznych nie pokazujemy (formularz też jest ukryty).
if (!(stan.ok && stan.dane.registration_open === false)) {
  zamontujLogowanieZewnetrzne(document.querySelector('[data-komponent="login-external"]'), {
    cel: "rejestracja",
    next,
    zgoda: () => formularz.elements.zgoda.checked,
  });
}

if (sesja.ok && sesja.dane.konto) {
  przejdzZatwierdzony(sesja.dane.dalej);
} else {
  ladowanie.hidden = true;
  if (stan.ok && stan.dane.registration_open === false) {
    zamkniete.hidden = false;
  } else {
    formularz.hidden = false;
    formularz.querySelector("input").focus();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
