// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/elements.js
// Responsibility:   Implements elements.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Pomocnik budowy elementów DOM dla komponentów panelu: `wlasciwosci` to atrybuty; `tekst` ustawia treść,
 * klucz `on<zdarzenie>` dodaje obsługę zdarzenia, `true` daje atrybut logiczny, a `false`/`null` go pomija.
 */
export function el(nazwa, wlasciwosci = {}, ...dzieci) {
  const wezel = document.createElement(nazwa);
  for (const [klucz, wartosc] of Object.entries(wlasciwosci)) {
    if (wartosc === undefined || wartosc === null || wartosc === false) continue;
    if (klucz === "tekst") wezel.textContent = wartosc;
    else if (klucz.startsWith("on")) wezel.addEventListener(klucz.slice(2), wartosc);
    else wezel.setAttribute(klucz, wartosc === true ? "" : wartosc);
  }
  wezel.append(...presentChildren(dzieci));
  return wezel;
}

/** Dzieci węzła bez wartości pustych: `undefined`, `null` i `false` oznaczają brak elementu, a nie tekst. */
function presentChildren(dzieci) {
  return dzieci.flat().filter((dziecko) => dziecko !== undefined && dziecko !== null && dziecko !== false);
}

/**
 * Zastępuje zawartość węzła, pomijając wartości puste jak `el()`. Samo `replaceChildren` zamienia `null`
 * na tekst „null”, który użytkownik widziałby w panelu.
 */
export function replaceContent(wezel, ...dzieci) {
  wezel.replaceChildren(...presentChildren(dzieci));
}

/** Odmiana rzeczownika przy liczbie: 1 strona, 2 strony, 5 stron. */
export function odmiana(liczba, jeden, kilka, wiele) {
  if (liczba === 1) return jeden;
  const reszta10 = liczba % 10;
  const reszta100 = liczba % 100;
  return reszta10 >= 2 && reszta10 <= 4 && !(reszta100 >= 12 && reszta100 <= 14) ? kilka : wiele;
}

/** Wykonuje akcję przy zablokowanym przycisku; odblokowuje go po jej końcu, także po błędzie. */
export async function zablokowany(przycisk, akcja) {
  przycisk.disabled = true;
  try {
    return await akcja();
  } finally {
    przycisk.disabled = false;
  }
}

/** Dwuklik potwierdzenia: pierwsze kliknięcie zmienia napis, drugie wykonuje akcję (zdjęcie nadzoru, usunięcie). */
export function zPotwierdzeniem(przycisk, napisPotwierdzenia, akcja) {
  const napis = przycisk.textContent;
  let czeka = false;
  let zegar;
  przycisk.addEventListener("click", async () => {
    if (!czeka) {
      czeka = true;
      przycisk.textContent = napisPotwierdzenia;
      zegar = window.setTimeout(() => {
        czeka = false;
        przycisk.textContent = napis;
      }, 6000);
      return;
    }
    window.clearTimeout(zegar);
    czeka = false;
    przycisk.textContent = napis;
    await zablokowany(przycisk, akcja);
  });
}

export const formatGodziny = new Intl.DateTimeFormat("pl-PL", { timeStyle: "short" });
export const formatDaty = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeStyle: "short" });

/** Nazwa do wyświetlenia: imię i nazwisko albo adres e-mail. */
export const nazwaOsoby = (osoba) => osoba.nazwa || osoba.email || "Konto bez nazwy";

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
