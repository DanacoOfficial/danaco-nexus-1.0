// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/form.js
// Responsibility:   Implements form.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const KOMUNIKATY = {
  email: { valueMissing: "Wpisz adres e-mail.", typeMismatch: "Ten adres e-mail ma błędny format, na przykład brakuje znaku @." },
  nazwa: {
    valueMissing: "Wpisz nazwę adresu.",
    tooShort: "Nazwa musi mieć co najmniej 3 znaki.",
    patternMismatch: "Użyj małych liter bez polskich znaków, cyfr oraz znaków . - _",
  },
  email_kontaktowy: { typeMismatch: "Ten adres e-mail ma błędny format, na przykład brakuje znaku @." },
  haslo: { valueMissing: "Wpisz hasło.", tooShort: "Hasło musi mieć co najmniej 12 znaków." },
  obecne: { valueMissing: "Wpisz obecne hasło." },
  nowe: { valueMissing: "Wpisz nowe hasło.", tooShort: "Hasło musi mieć co najmniej 12 znaków." },
  zgoda: { valueMissing: "Bez akceptacji warunków świadczenia usługi nie założysz konta." },
  nowy_email: { valueMissing: "Wpisz nowy adres e-mail.", typeMismatch: "Ten adres e-mail ma błędny format, na przykład brakuje znaku @." },
  temat: { valueMissing: "Wpisz temat wiadomości." },
  tresc: { valueMissing: "Napisz, w czym możemy pomóc." },
  potwierdzenie: { valueMissing: "Wpisz słowo USUWAM.", patternMismatch: "Wpisz dokładnie słowo USUWAM." },
};

const komunikatPola = (pole) => {
  const zestaw = KOMUNIKATY[pole.name] || {};
  const klucz = Object.keys(zestaw).find((nazwa) => pole.validity[nazwa]);
  return klucz ? zestaw[klucz] : "";
};

export function podlaczPokazywanieHasla(korzen = document) {
  korzen.querySelectorAll("[data-pokaz]").forEach((przycisk) => przycisk.addEventListener("click", () => {
    const pole = document.getElementById(przycisk.getAttribute("aria-controls"));
    const widoczne = pole.type === "text";
    pole.type = widoczne ? "password" : "text";
    przycisk.setAttribute("aria-pressed", String(!widoczne));
    przycisk.textContent = widoczne ? "Pokaż" : "Ukryj";
  }));
}

const miejsceBledu = (pole) => {
  const opisy = (pole.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
  return opisy.length ? document.getElementById(opisy[opisy.length - 1]) : null;
};

/**
 * Walidacja pól, stan „w toku” przycisku i komunikaty formularza.
 * `obsluga(dane)` zwraca `{ blad }`, `{ sukces }` albo `{ dalej: true }` (trwa przejście na inną stronę,
 * przycisk zostaje zablokowany).
 */
export function podlaczFormularz(formularz, obsluga) {
  const pola = [...formularz.querySelectorAll("input, textarea")];
  const blad = formularz.querySelector("[data-blad-formularza]");
  const sukces = formularz.querySelector("[data-sukces-formularza]");
  const przycisk = formularz.querySelector("button[type=submit]");
  const tekstPrzycisku = przycisk.textContent;

  const sprawdz = (pole) => {
    const tekst = komunikatPola(pole);
    const miejsce = miejsceBledu(pole);
    if (miejsce) miejsce.textContent = tekst;
    pole.setAttribute("aria-invalid", tekst ? "true" : "false");
    return !tekst;
  };
  const wyczyscKomunikaty = () => {
    if (blad) blad.textContent = "";
    if (sukces) sukces.textContent = "";
  };
  const ustawZajety = (zajety) => {
    formularz.setAttribute("aria-busy", String(zajety));
    przycisk.disabled = zajety;
    przycisk.textContent = zajety ? przycisk.dataset.zajety || tekstPrzycisku : tekstPrzycisku;
  };

  pola.forEach((pole) => {
    pole.addEventListener("blur", () => { if (pole.value || pole.type === "checkbox") sprawdz(pole); });
    pole.addEventListener("input", () => { if (pole.getAttribute("aria-invalid") === "true") sprawdz(pole); });
  });

  formularz.addEventListener("submit", async (zdarzenie) => {
    zdarzenie.preventDefault();
    if (przycisk.disabled) return;
    wyczyscKomunikaty();
    const bledne = pola.filter((pole) => !sprawdz(pole));
    if (bledne.length) { bledne[0].focus(); return; }
    const dane = {};
    pola.forEach((pole) => { dane[pole.name] = pole.type === "checkbox" ? pole.checked : pole.value; });
    ustawZajety(true);
    const wynik = await obsluga(dane);
    if (wynik.dalej) return;
    ustawZajety(false);
    if (wynik.blad && blad) blad.textContent = wynik.blad;
    if (wynik.sukces && sukces) sukces.textContent = wynik.sukces;
  });

  return { wyczysc: () => { formularz.reset(); pola.forEach((pole) => pole.setAttribute("aria-invalid", "false")); } };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
