// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/field-address/field-address.js
// Responsibility:   Implements field-address.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const ADRES_DOSTEPNOSCI = "/api/account/address/availability";
const ZWLOKA_MS = 400;

const KOMUNIKATY_POWODOW = {
  zajety: "Ten adres jest niedostępny. Adres usuniętego konta pozostaje zarezerwowany przez 365 dni.",
  zastrzezony: "Ta nazwa jest zastrzeżona. Wybierz inną.",
  zla_nazwa: "Użyj 3–40 małych liter bez polskich znaków, cyfr oraz znaków . - _ (bez separatora na początku, na końcu i obok siebie; z co najmniej jedną literą).",
};
const BLAD_SPRAWDZANIA = "Nie udało się sprawdzić dostępności. Adres zweryfikujemy przy zakładaniu konta.";

const element = (znacznik, klasa, tekst) => {
  const wezel = document.createElement(znacznik);
  if (klasa) wezel.className = klasa;
  if (tekst !== undefined) wezel.textContent = tekst;
  return wezel;
};

/**
 * Pole „Nazwa adresu”: część przed `@<domena>`, podgląd pełnego adresu i sprawdzanie dostępności w tle.
 * `kontekst`: `domena` (z `GET /api/account/state`, pole `domena_kont`) i `zadanie` (funkcja z `js/api.js`).
 * Pole ma nazwę `nazwa` i identyfikator `r-nazwa`, więc `podlaczFormularz` obsługuje je jak każde inne.
 * Odpowiedź dostępności jest podpowiedzią — o zajęciu adresu rozstrzyga zaplecze przy rejestracji.
 */
export function zamontuj(korzen, kontekst) {
  const { domena, zadanie } = kontekst;
  korzen.classList.add("field-address");
  korzen.classList.add("pole");

  const etykieta = element("label", "", "Nazwa adresu");
  etykieta.setAttribute("for", "r-nazwa");
  const grupa = element("div", "pole-adresu-grupa");
  const wejscie = document.createElement("input");
  wejscie.id = "r-nazwa";
  wejscie.name = "nazwa";
  wejscie.type = "text";
  wejscie.required = true;
  wejscie.minLength = 3;
  wejscie.maxLength = 40;
  wejscie.pattern = "[a-z0-9._\\-]+";
  wejscie.autocomplete = "username";
  wejscie.autocapitalize = "none";
  wejscie.spellcheck = false;
  wejscie.setAttribute("aria-describedby", "r-nazwa-podglad r-nazwa-stan r-nazwa-blad");
  grupa.append(wejscie, element("span", "pole-adresu-domena", `@${domena}`));

  const podglad = element("p", "podpowiedz pole-adresu-podglad");
  podglad.id = "r-nazwa-podglad";
  const stan = element("p", "pole-adresu-stan");
  stan.id = "r-nazwa-stan";
  stan.setAttribute("role", "status");
  const blad = element("p", "blad");
  blad.id = "r-nazwa-blad";
  korzen.replaceChildren(etykieta, grupa, podglad, stan, blad);

  const pokazPodglad = () => {
    const nazwa = wejscie.value.trim().toLowerCase();
    podglad.textContent = nazwa ? `Twój adres: ${nazwa}@${domena}` : `Adres będzie miał postać nazwa@${domena}.`;
  };
  const ustawStan = (rodzaj, tekst) => {
    stan.dataset.stan = rodzaj;
    stan.textContent = tekst;
  };

  let licznik = 0;
  let zwloka = null;
  const sprawdzDostepnosc = async () => {
    const nazwa = wejscie.value.trim().toLowerCase();
    const numer = ++licznik;
    if (nazwa.length < 3) {
      ustawStan("", "");
      return;
    }
    ustawStan("sprawdzanie", "Sprawdzam dostępność…");
    const wynik = await zadanie("GET", `${ADRES_DOSTEPNOSCI}?nazwa=${encodeURIComponent(nazwa)}`);
    if (numer !== licznik) return; // nowsze wpisanie unieważnia starą odpowiedź
    if (!wynik.ok) {
      ustawStan("nieznany", BLAD_SPRAWDZANIA);
    } else if (wynik.dane.dostepny) {
      ustawStan("wolny", "Ten adres jest wolny.");
    } else {
      ustawStan("zajety", KOMUNIKATY_POWODOW[wynik.dane.powod] || KOMUNIKATY_POWODOW.zajety);
    }
  };

  wejscie.addEventListener("input", () => {
    // Zaplecze zamienia nazwę na małe litery, więc pole od razu pokazuje to, co zostanie zapisane.
    wejscie.value = wejscie.value.toLowerCase();
    pokazPodglad();
    clearTimeout(zwloka);
    ustawStan("", "");
    zwloka = setTimeout(sprawdzDostepnosc, ZWLOKA_MS);
  });
  pokazPodglad();
  korzen.hidden = false;
  return { pole: wejscie };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
