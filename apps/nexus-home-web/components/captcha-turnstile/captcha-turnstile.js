// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/captcha-turnstile/captcha-turnstile.js
// Responsibility:   Implements captcha-turnstile.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const ADRES_SKRYPTU = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const BLAD_SKRYPTU = "Nie udało się wczytać weryfikacji „nie jestem robotem”. Odśwież stronę i spróbuj ponownie.";

let obietnicaSkryptu = null;

function wczytajSkrypt() {
  if (!obietnicaSkryptu) {
    obietnicaSkryptu = new Promise((spelniona, odrzucona) => {
      const skrypt = document.createElement("script");
      skrypt.src = ADRES_SKRYPTU;
      skrypt.async = true;
      skrypt.onload = () => spelniona(window.turnstile);
      skrypt.onerror = () => odrzucona(new Error(BLAD_SKRYPTU));
      document.head.append(skrypt);
    });
  }
  return obietnicaSkryptu;
}

/**
 * Widżet Cloudflare Turnstile w formularzu. Bez klucza witryny (`GET /api/account/state` → `captcha_klucz`) niczego nie
 * pokazuje, a `odpowiedz()` zwraca pusty tekst: zaplecze też wtedy nie wymaga captcha.
 * Zwraca `{ odpowiedz(), odswiez() }`.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("captcha-turnstile");
  let widzet = null;
  let turnstile = null;
  const komunikat = document.createElement("p");
  komunikat.className = "komunikat";
  komunikat.setAttribute("role", "alert");
  const miejsce = document.createElement("div");
  miejsce.className = "captcha-turnstile-widzet";
  korzen.replaceChildren(miejsce, komunikat);

  if (kontekst.klucz) {
    korzen.hidden = false;
    wczytajSkrypt().then((biblioteka) => {
      turnstile = biblioteka;
      widzet = turnstile.render(miejsce, { sitekey: kontekst.klucz, language: "pl" });
    }).catch((blad) => { komunikat.textContent = blad.message; });
  }

  return {
    odpowiedz: () => (turnstile && widzet !== null ? turnstile.getResponse(widzet) || "" : ""),
    odswiez: () => { if (turnstile && widzet !== null) turnstile.reset(widzet); },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
