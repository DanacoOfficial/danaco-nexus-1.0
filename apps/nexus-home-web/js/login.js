// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/login.js
// Responsibility:   Implements login.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie, parametrNext, przejdzZatwierdzony, adresZNext } from "./api.js";
import { podlaczPokazywanieHasla } from "./form.js";
import { formularzLogowania } from "./account-forms.js";
import { zamontuj as zamontujDrugiSkladnik } from "../components/login-second-factor/login-second-factor.js";
import { zamontuj as zamontujKluczem } from "../components/login-key/login-key.js";
import { zamontuj as zamontujLogowanieZewnetrzne } from "../components/login-external/login-external.js";

const next = parametrNext();
const formularz = document.getElementById("logowanie-formularz");
const ladowanie = document.querySelector("[data-ladowanie]");
const kluczem = zamontujKluczem(document.querySelector('[data-komponent="login-key"]'), { next });
const drugiSkladnik = zamontujDrugiSkladnik(document.querySelector('[data-komponent="login-second-factor"]'), {
  wroc: () => {
    formularz.hidden = false;
    formularz.querySelector("button[type=submit]").disabled = false;
    kluczem.pokaz(klucze);
    formularz.querySelector("input").focus();
  },
});

document.querySelectorAll("[data-link-next]").forEach((link) => {
  link.setAttribute("href", adresZNext(link.getAttribute("href"), next));
});
podlaczPokazywanieHasla(formularz);
formularzLogowania(formularz, next, (odpowiedz) => {
  formularz.hidden = true;
  kluczem.pokaz(false);
  drugiSkladnik.pokaz(odpowiedz);
});

// Aplikacja wymusiła ponowne logowanie (prompt=login, max_age, poziom uwierzytelnienia): zalogowana sesja
// nie zwalnia z formularza, bo powrót do aplikacji ma nastąpić dopiero po nowym logowaniu.
const wymuszone = next.includes("wymus_od=");
const [sesja, stan] = await Promise.all([
  zadanie("GET", adresZNext("/api/account/session", next)),
  zadanie("GET", "/api/account/state"),
]);
const klucze = stan.ok && stan.dane.klucze_dostepu === true;
zamontujLogowanieZewnetrzne(document.querySelector('[data-komponent="login-external"]'), {
  cel: "logowanie",
  next,
});
// Powrót z logowania kontem zewnętrznym dla konta z drugim składnikiem: wyzwanie jest we fragmencie adresu.
const powrotSso = new URLSearchParams(window.location.hash.slice(1));
if (powrotSso.get("mfa")) {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  ladowanie.hidden = true;
  kluczem.pokaz(false);
  drugiSkladnik.pokaz({ wyzwanie: powrotSso.get("mfa"), metody: (powrotSso.get("metody") || "kod").split(",") });
} else if (sesja.ok && sesja.dane.konto && !wymuszone) {
  przejdzZatwierdzony(sesja.dane.dalej);
} else {
  ladowanie.hidden = true;
  formularz.hidden = false;
  kluczem.pokaz(klucze);
  formularz.querySelector("input").focus();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
