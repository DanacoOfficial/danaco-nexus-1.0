// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-second-factor/panel-second-factor.js
// Responsibility:   Implements panel-second-factor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, zablokowany } from "../../js/elements.js";

const ADRES = "/api/account/mfa";

const pole = (id, etykieta, atrybuty = {}, podpowiedz = "") => {
  const wejscie = el("input", { id, name: id, required: true, "aria-describedby": podpowiedz ? `${id}-podp` : null, ...atrybuty });
  return {
    wejscie,
    wiersz: el("div", { class: "pole" }, el("label", { for: id, tekst: etykieta }), wejscie,
      podpowiedz ? el("p", { class: "podpowiedz", id: `${id}-podp`, tekst: podpowiedz }) : null),
  };
};

/**
 * Sekcja „Drugi składnik logowania” panelu konta: aplikacja uwierzytelniająca (TOTP) z kodami zapasowymi.
 * Zwraca `{ odswiez }`; kontekst: `wylogowano()`.
 */
export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-second-factor");
  korzen.setAttribute("aria-labelledby", "drugi-skladnik-tytul");
  const komunikat = el("p", { class: "panel-drugi-skladnik-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-drugi-skladnik-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "drugi-skladnik-tytul", tekst: "Drugi składnik logowania" }), komunikat, zawartosc);

  const pokazKomunikat = (tekst, blad = false) => {
    komunikat.textContent = tekst;
    komunikat.classList.toggle("komunikat--sukces", Boolean(tekst) && !blad);
    komunikat.setAttribute("role", blad ? "alert" : "status");
  };

  // Błąd 401 z hasłem lub kodem zostaje przy formularzu; wygasła sesja przenosi na logowanie.
  const poOdpowiedzi = (wynik, blad) => {
    if (wynik.status === 401 && /sesja|zaloguj się/i.test(wynik.dane?.detail || "")) {
      kontekst.wylogowano();
      return false;
    }
    if (!wynik.ok) {
      blad.textContent = wynik.komunikat;
      return false;
    }
    return true;
  };

  function formularz(tytul, opis, pola, napisPrzycisku, napisZajety, obsluga, usuwajacy = false) {
    const blad = el("p", { class: "komunikat", role: "alert" });
    const przycisk = el("button", { class: `przycisk ${usuwajacy ? "przycisk--drugi" : "przycisk--glowny"}`, type: "submit", tekst: napisPrzycisku });
    const wezel = el("form", { class: "panel-drugi-skladnik-formularz formularz formularz--w-karcie", novalidate: true },
      tytul ? el("h3", { tekst: tytul }) : null,
      opis ? el("p", { class: "tekst-pomocniczy", tekst: opis }) : null,
      pola.map((p) => p.wiersz), blad, przycisk);
    wezel.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      blad.textContent = "";
      if (pola.some((p) => !p.wejscie.value.trim())) {
        blad.textContent = "Uzupełnij wszystkie pola.";
        return;
      }
      przycisk.textContent = napisZajety;
      await zablokowany(przycisk, () => obsluga(blad));
      przycisk.textContent = napisPrzycisku;
    });
    return wezel;
  }

  function kodyZapasowe(kody, naZakonczenie) {
    const lista = el("ul", { class: "panel-drugi-skladnik-kody" }, kody.map((kod) => el("li", { tekst: kod })));
    const kopiuj = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Skopiuj kody" });
    kopiuj.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(kody.join("\n"));
        kopiuj.textContent = "Skopiowano";
      } catch {
        kopiuj.textContent = "Nie udało się skopiować";
      }
    });
    const pobierz = el("a", {
      class: "przycisk przycisk--drugi przycisk--maly", tekst: "Pobierz jako plik",
      href: `data:text/plain;charset=utf-8,${encodeURIComponent(`Kody zapasowe Danaco Nexus\n\n${kody.join("\n")}\n`)}`,
      download: "kody-zapasowe-danaco-nexus.txt",
    });
    const zapisane = el("button", { class: "przycisk przycisk--glowny", type: "button", tekst: "Zapisałem kody" });
    zapisane.addEventListener("click", naZakonczenie);
    return el("div", { class: "panel-drugi-skladnik-blok" },
      el("h3", { tekst: "Kody zapasowe" }),
      el("p", { class: "tekst-pomocniczy", tekst: "Każdy kod działa jeden raz i pozwala się zalogować, gdy nie masz telefonu. Zapisz je w bezpiecznym miejscu — po zamknięciu tego widoku nie pokażemy ich ponownie." }),
      lista,
      el("div", { class: "panel-drugi-skladnik-akcje" }, kopiuj, pobierz),
      zapisane);
  }

  function widokWylaczony(dane) {
    if (!dane.totp_dostepne) {
      return el("p", { class: "stan-listy", tekst: "Aplikacja uwierzytelniająca jest chwilowo niedostępna. Spróbuj później albo napisz do pomocy." });
    }
    const wlacz = el("button", { class: "przycisk przycisk--glowny", type: "button", tekst: "Włącz aplikację uwierzytelniającą" });
    const miejsce = el("div", { class: "panel-drugi-skladnik-miejsce" });
    wlacz.addEventListener("click", () => {
      wlacz.hidden = true;
      miejsce.replaceChildren(krokHaslo());
      miejsce.querySelector("input").focus();
    });
    return el("div", { class: "panel-drugi-skladnik-blok" },
      el("p", { class: "tekst-pomocniczy", tekst: "Po haśle zapytamy o sześciocyfrowy kod z aplikacji na telefonie (na przykład Google Authenticator, Microsoft Authenticator albo Aegis). Dzięki temu samo hasło nie wystarczy, żeby wejść na Twoje konto." }),
      el("p", { class: "stan-listy", tekst: "Stan: wyłączony." }),
      wlacz, miejsce);
  }

  function krokHaslo() {
    const haslo = pole("ds-start-haslo", "Hasło do konta", { type: "password", autocomplete: "current-password" });
    return formularz("", "Potwierdź hasłem, żeby zacząć.", [haslo], "Dalej", "Sprawdzam…", async (blad) => {
      const wynik = await zadanie("POST", `${ADRES}/totp/start`, { password: haslo.wejscie.value });
      if (!poOdpowiedzi(wynik, blad)) return;
      korzen.querySelector(".panel-drugi-skladnik-miejsce").replaceChildren(krokKod(wynik.dane));
      korzen.querySelector("#ds-potwierdz-kod").focus();
    });
  }

  function krokKod(dane) {
    const kod = pole("ds-potwierdz-kod", "Kod z aplikacji", { type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "7" });
    return el("div", { class: "panel-drugi-skladnik-blok" },
      el("p", { class: "tekst-pomocniczy", tekst: "Dodaj konto w aplikacji uwierzytelniającej: otwórz poniższy odsyłacz na telefonie albo wpisz klucz ręcznie." }),
      el("p", { class: "panel-drugi-skladnik-klucz", tekst: dane.sekret }),
      el("a", { class: "przycisk przycisk--drugi przycisk--maly", href: dane.uri, tekst: "Otwórz w aplikacji" }),
      formularz("", "Wpisz bieżący kod z aplikacji, żeby potwierdzić, że działa.", [kod], "Włącz", "Włączam…", async (blad) => {
        const wynik = await zadanie("POST", `${ADRES}/totp/confirm`, { kod: kod.wejscie.value });
        if (!poOdpowiedzi(wynik, blad)) return;
        pokazKomunikat("Aplikacja uwierzytelniająca jest włączona.");
        zawartosc.replaceChildren(kodyZapasowe(wynik.dane.kody_zapasowe, () => wczytaj(false)));
      }));
  }

  function widokWlaczony(dane) {
    const haslo1 = pole("ds-kody-haslo", "Hasło do konta", { type: "password", autocomplete: "current-password" });
    const kod1 = pole("ds-kody-kod", "Kod z aplikacji albo kod zapasowy", { type: "text", autocomplete: "one-time-code", autocapitalize: "none", spellcheck: "false" });
    const haslo2 = pole("ds-wylacz-haslo", "Hasło do konta", { type: "password", autocomplete: "current-password" });
    const kod2 = pole("ds-wylacz-kod", "Kod z aplikacji albo kod zapasowy", { type: "text", autocomplete: "one-time-code", autocapitalize: "none", spellcheck: "false" });
    return [
      el("dl", { class: "dane" },
        el("div", {}, el("dt", { tekst: "Stan" }), el("dd", { tekst: "Włączony" })),
        el("div", {}, el("dt", { tekst: "Pozostałe kody zapasowe" }), el("dd", { tekst: String(dane.kodow_zapasowych) }))),
      dane.kodow_zapasowych <= 2
        ? el("p", { class: "komunikat", role: "status", tekst: "Zostało mało kodów zapasowych. Wygeneruj nowe, zanim się skończą." })
        : null,
      formularz("Nowe kody zapasowe", "Poprzednie kody, także nieużyte, przestaną działać.", [haslo1, kod1], "Wygeneruj nowe kody", "Generuję…", async (blad) => {
        const wynik = await zadanie("POST", `${ADRES}/codes-backup`, { password: haslo1.wejscie.value, kod: kod1.wejscie.value });
        if (!poOdpowiedzi(wynik, blad)) return;
        pokazKomunikat("Wygenerowano nowe kody zapasowe.");
        zawartosc.replaceChildren(kodyZapasowe(wynik.dane.kody_zapasowe, () => wczytaj(false)));
      }, true),
      formularz("Wyłączenie", "Samo hasło znów wystarczy do logowania. Klucze dostępu zostają.", [haslo2, kod2], "Wyłącz aplikację uwierzytelniającą", "Wyłączam…", async (blad) => {
        const wynik = await zadanie("POST", `${ADRES}/disable`, { password: haslo2.wejscie.value, kod: kod2.wejscie.value });
        if (!poOdpowiedzi(wynik, blad)) return;
        await wczytaj(false);
        pokazKomunikat("Aplikacja uwierzytelniająca została wyłączona.");
      }, true),
    ];
  }

  async function wczytaj(czysc = true) {
    if (czysc) pokazKomunikat("");
    zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję stan…" }));
    const wynik = await zadanie("GET", ADRES);
    if (wynik.status === 401) return kontekst.wylogowano();
    if (!wynik.ok) {
      const ponow = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie" });
      ponow.addEventListener("click", () => wczytaj());
      zawartosc.replaceChildren(el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }), ponow);
      return undefined;
    }
    zawartosc.replaceChildren(...[wynik.dane.totp_wlaczone ? widokWlaczony(wynik.dane) : widokWylaczony(wynik.dane)].flat().filter(Boolean));
    return undefined;
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
