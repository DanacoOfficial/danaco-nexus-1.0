// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-access-keys/panel-access-keys.js
// Responsibility:   Implements panel-access-keys.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatDaty, odmiana, replaceContent, zablokowany } from "../../js/elements.js";
import { kluczeDostepuObslugiwane, utworzKlucz } from "../../js/webauthn.js";

const ADRES = "/api/account/keys-access";

const pole = (id, etykieta, atrybuty = {}, podpowiedz = "") => {
  const wejscie = el("input", { id, name: id, "aria-describedby": podpowiedz ? `${id}-podp` : null, ...atrybuty });
  return {
    wejscie,
    wiersz: el("div", { class: "pole" }, el("label", { for: id, tekst: etykieta }), wejscie,
      podpowiedz ? el("p", { class: "podpowiedz", id: `${id}-podp`, tekst: podpowiedz }) : null),
  };
};

/**
 * Sekcja „Klucze dostępu” panelu konta: lista kluczy WebAuthn, dodanie klucza (hasło + potwierdzenie na urządzeniu)
 * i usunięcie klucza (hasło). Zwraca `{ odswiez }`; kontekst: `wylogowano()`.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-access-keys");
  korzen.setAttribute("aria-labelledby", "klucze-dostepu-tytul");
  const komunikat = el("p", { class: "panel-klucze-dostepu-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-klucze-dostepu-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "klucze-dostepu-tytul", tekst: "Klucze dostępu" }), komunikat, zawartosc);

  const pokazKomunikat = (tekst, blad = false) => {
    komunikat.textContent = tekst;
    komunikat.classList.toggle("komunikat--sukces", Boolean(tekst) && !blad);
    komunikat.setAttribute("role", blad ? "alert" : "status");
  };
  const sesjaWygasla = (wynik) => wynik.status === 401 && /sesja|zaloguj się/i.test(wynik.dane?.detail || "");

  function formularzDodania() {
    const nazwa = pole("kd-nazwa", "Nazwa klucza (opcjonalnie)", { type: "text", maxlength: "80", autocomplete: "off" }, "Na przykład „Telefon” albo „Klucz USB”.");
    const haslo = pole("kd-haslo", "Hasło do konta", { type: "password", autocomplete: "current-password", required: true });
    const blad = el("p", { class: "komunikat", role: "alert" });
    const przycisk = el("button", { class: "przycisk przycisk--glowny", type: "submit", tekst: "Dodaj klucz dostępu" });
    const wezel = el("form", { class: "panel-klucze-dostepu-formularz formularz formularz--w-karcie", novalidate: true }, nazwa.wiersz, haslo.wiersz, blad, przycisk);
    wezel.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      blad.textContent = "";
      if (!haslo.wejscie.value) {
        blad.textContent = "Wpisz hasło.";
        return;
      }
      przycisk.textContent = "Czekam na urządzenie…";
      await zablokowany(przycisk, async () => {
        const opcje = await zadanie("POST", `${ADRES}/options`, { password: haslo.wejscie.value });
        if (sesjaWygasla(opcje)) return kontekst.wylogowano();
        if (!opcje.ok) {
          blad.textContent = opcje.komunikat;
          return undefined;
        }
        const odpowiedz = await utworzKlucz(opcje.dane.opcje);
        if (odpowiedz.blad) {
          blad.textContent = odpowiedz.blad;
          return undefined;
        }
        const wynik = await zadanie("POST", ADRES, { wyzwanie: opcje.dane.wyzwanie, nazwa: nazwa.wejscie.value, ...odpowiedz.dane });
        if (!wynik.ok) {
          blad.textContent = wynik.komunikat;
          return undefined;
        }
        await wczytaj(false);
        pokazKomunikat("Klucz dostępu został dodany.");
        return undefined;
      });
      przycisk.textContent = "Dodaj klucz dostępu";
    });
    return wezel;
  }

  function wierszKlucza(klucz) {
    const miejsce = el("div", { class: "panel-klucze-dostepu-miejsce" });
    const usun = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Usuń", "aria-expanded": "false" });
    usun.addEventListener("click", () => {
      if (miejsce.firstChild) {
        miejsce.replaceChildren();
        usun.setAttribute("aria-expanded", "false");
        return;
      }
      const haslo = pole(`kd-usun-${klucz.id}`, "Hasło do konta", { type: "password", autocomplete: "current-password", required: true });
      const blad = el("p", { class: "komunikat", role: "alert" });
      const potwierdz = el("button", { class: "przycisk przycisk--usun", type: "submit", tekst: "Usuń klucz" });
      const formularz = el("form", { class: "panel-klucze-dostepu-formularz formularz formularz--w-karcie", novalidate: true },
        el("p", { class: "tekst-pomocniczy", tekst: `Po usunięciu klucza „${klucz.nazwa}” nie zalogujesz się nim.` }), haslo.wiersz, blad, potwierdz);
      formularz.addEventListener("submit", async (zdarzenie) => {
        zdarzenie.preventDefault();
        blad.textContent = "";
        if (!haslo.wejscie.value) {
          blad.textContent = "Wpisz hasło.";
          return;
        }
        await zablokowany(potwierdz, async () => {
          const wynik = await zadanie("DELETE", `${ADRES}/${klucz.id}`, { password: haslo.wejscie.value });
          if (sesjaWygasla(wynik)) return kontekst.wylogowano();
          if (!wynik.ok) {
            blad.textContent = wynik.komunikat;
            return undefined;
          }
          await wczytaj(false);
          pokazKomunikat("Klucz dostępu został usunięty.");
          return undefined;
        });
      });
      miejsce.append(formularz);
      usun.setAttribute("aria-expanded", "true");
      haslo.wejscie.focus();
    });
    const ostatnio = klucz.last_used_at ? `Ostatnio użyty: ${formatDaty.format(new Date(klucz.last_used_at))}` : "Jeszcze nie użyty";
    return el("li", { class: "wiersz" },
      el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
        el("strong", { tekst: klucz.nazwa }),
        el("span", { tekst: `${klucz.synchronizowany ? "Synchronizowany między urządzeniami" : "Przypisany do urządzenia"}; dodany ${formatDaty.format(new Date(klucz.created_at))}` }),
        el("span", { tekst: ostatnio })),
      usun, miejsce);
  }

  async function wczytaj(czysc = true) {
    if (czysc) pokazKomunikat("");
    zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję klucze…" }));
    const [lista, stan] = await Promise.all([zadanie("GET", ADRES), zadanie("GET", "/api/account/mfa")]);
    if (lista.status === 401) return kontekst.wylogowano();
    if (!lista.ok) {
      const ponow = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie" });
      ponow.addEventListener("click", () => wczytaj());
      zawartosc.replaceChildren(el("p", { class: "komunikat", role: "alert", tekst: lista.komunikat }), ponow);
      return undefined;
    }
    const dostepne = kluczeDostepuObslugiwane() && stan.ok && stan.dane.klucze_dostepne;
    const liczba = lista.dane.length;
    replaceContent(
      zawartosc,
      el("p", { class: "tekst-pomocniczy", tekst: "Klucz dostępu pozwala zalogować się bez hasła: potwierdzasz się odciskiem palca, twarzą, PIN-em albo kluczem sprzętowym. Samo hasło dalej będzie wymagało kodu z aplikacji, jeśli ją włączysz." }),
      liczba
        ? el("ul", { class: "wiersze" }, lista.dane.map(wierszKlucza))
        : el("p", { class: "stan-listy", tekst: "Nie masz jeszcze żadnego klucza dostępu." }),
      liczba ? el("p", { class: "stan-listy", tekst: `${liczba} ${odmiana(liczba, "klucz", "klucze", "kluczy")} dostępu.` }) : null,
      dostepne
        ? formularzDodania()
        : el("p", { class: "stan-listy", tekst: "Klucze dostępu nie są teraz dostępne w tej przeglądarce albo na tym etapie. Spróbuj w nowszej przeglądarce." }));
    return undefined;
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
