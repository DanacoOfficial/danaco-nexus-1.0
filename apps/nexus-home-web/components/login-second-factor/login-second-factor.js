// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/login-second-factor/login-second-factor.js
// Responsibility:   Implements login-second-factor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie, przejdzZatwierdzony } from "../../js/api.js";
import { el, zablokowany } from "../../js/elements.js";
import { kluczeDostepuObslugiwane, uzyjKlucza } from "../../js/webauthn.js";

const ADRES_KODU = "/api/konto/logowanie/mfa";

/**
 * Krok drugiego składnika po poprawnym haśle: kod z aplikacji uwierzytelniającej, kod zapasowy albo klucz dostępu.
 * `kontekst.wroc()` przywraca formularz hasła. Zwraca `{ pokaz({ wyzwanie, metody }) }`.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("login-second-factor");

  function pokaz({ wyzwanie, metody }) {
    const blad = el("p", { class: "komunikat", role: "alert" });
    const kod = el("input", {
      id: "ds-kod", name: "kod", type: "text", autocomplete: "one-time-code", autocapitalize: "none",
      spellcheck: "false", maxlength: "32", required: true, "aria-describedby": "ds-kod-podp",
    });
    const wyslij = el("button", { class: "przycisk przycisk--glowny", type: "submit", tekst: "Potwierdź" });
    const formularz = el("form", { class: "formularz", novalidate: true, "aria-labelledby": "ds-tytul" },
      el("h1", { id: "ds-tytul", tekst: "Potwierdź logowanie" }),
      el("p", { class: "tekst-pomocniczy", tekst: "Wpisz sześciocyfrowy kod z aplikacji uwierzytelniającej albo jeden z kodów zapasowych." }),
      el("div", { class: "pole" },
        el("label", { for: "ds-kod", tekst: "Kod" }),
        kod,
        el("p", { class: "podpowiedz", id: "ds-kod-podp", tekst: "Kod zapasowy ma postać abcde-fghij i działa tylko raz." })),
      blad,
      wyslij);

    formularz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      blad.textContent = "";
      if (!kod.value.trim()) {
        blad.textContent = "Wpisz kod.";
        kod.focus();
        return;
      }
      await zablokowany(wyslij, async () => {
        const wynik = await zadanie("POST", ADRES_KODU, { wyzwanie, kod: kod.value });
        if (!wynik.ok) {
          blad.textContent = wynik.komunikat;
          kod.select();
          return;
        }
        przejdzZatwierdzony(wynik.dane.dalej);
      });
    });

    const dolne = [];
    if (metody.includes("klucz_dostepu") && kluczeDostepuObslugiwane()) {
      const klucz = el("button", { class: "przycisk przycisk--drugi", type: "button", tekst: "Użyj klucza dostępu" });
      klucz.addEventListener("click", () => zablokowany(klucz, async () => {
        blad.textContent = "";
        const opcje = await zadanie("POST", "/api/konto/logowanie/mfa/klucz/opcje", { wyzwanie });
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
      dolne.push(klucz);
    }
    const wroc = el("button", { class: "przycisk-tekst", type: "button", tekst: "Wróć do logowania" });
    wroc.addEventListener("click", () => {
      korzen.replaceChildren();
      kontekst.wroc();
    });
    dolne.push(wroc);

    korzen.replaceChildren(formularz, el("div", { class: "logowanie-drugi-skladnik-inne" }, dolne));
    kod.focus();
  }

  return { pokaz };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
