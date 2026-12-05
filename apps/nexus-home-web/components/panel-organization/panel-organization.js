// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-organization/panel-organization.js
// Responsibility:   Implements panel-organization.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatGodziny, nazwaOsoby, odmiana, zablokowany, zPotwierdzeniem } from "../../js/elements.js";

const ADRES = "/api/konto/organizacja";
const ADRES_RODZINY = "/api/konto/rodzina";
const ROLE = { administrator: "Administrator", czlonek: "Członek" };
const OPIS_ODSWIEZANIA =
  "Przeglądarki członków pobierają zasady przy uruchomieniu, po zalogowaniu kontem Nexus i co 3 godziny.";

const pozycje = (liczba) => `${liczba} ${odmiana(liczba, "pozycja", "pozycje", "pozycji")}`;

function opisWartosci(definicja, wartosc) {
  if (definicja.typ === "boolean") return wartosc ? "Tak" : "Nie";
  if (definicja.typ === "integer") return definicja.opcje.find((opcja) => opcja.wartosc === wartosc)?.etykieta ?? String(wartosc);
  if (definicja.typ === "list") return pozycje(wartosc.length);
  return String(wartosc);
}

export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-organization");
  const komunikat = el("p", { class: "panel-organizacja-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-organizacja-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "organizacja-tytul", tekst: "Organizacja" }), komunikat, zawartosc);
  korzen.setAttribute("aria-labelledby", "organizacja-tytul");
  let katalog = null;
  let ostatniKod = null;

  const pokazKomunikat = (tekst, blad = false) => {
    komunikat.textContent = tekst;
    komunikat.classList.toggle("komunikat--sukces", Boolean(tekst) && !blad);
    komunikat.setAttribute("role", blad ? "alert" : "status");
  };

  async function wykonaj(metoda, sciezka, cialo, sukces) {
    pokazKomunikat("");
    const wynik = await zadanie(metoda, sciezka, cialo);
    if (wynik.status === 401) {
      kontekst.wylogowano();
      return wynik;
    }
    if (!wynik.ok) {
      pokazKomunikat(wynik.komunikat, true);
      return wynik;
    }
    await wczytaj(false);
    if (sukces) pokazKomunikat(sukces);
    return wynik;
  }

  async function wczytajKatalog() {
    if (katalog) return katalog;
    const wynik = await zadanie("GET", `${ADRES}/katalog-zasad`);
    // Błąd albo odpowiedź bez zasad nie jest zapamiętywana, więc kolejne wczytanie spróbuje jeszcze raz.
    if (!wynik.ok || !Array.isArray(wynik.dane?.zasady)) return [];
    katalog = wynik.dane.zasady;
    return katalog;
  }

  function poleKodu(id, nazwa, etykieta, maks) {
    return el("div", { class: "pole" },
      el("label", { for: id, tekst: etykieta }),
      el("input", { id, name: nazwa, type: "text", maxlength: maks, autocomplete: "off", required: true }));
  }

  function widokBrakuOrganizacji(dziecko) {
    const zaloz = el("form", { class: "panel-organizacja-formularz formularz formularz--w-karcie", novalidate: true },
      el("h3", { tekst: "Załóż organizację" }),
      poleKodu("organizacja-nazwa", "nazwa", "Nazwa organizacji", 120),
      el("button", { class: "przycisk przycisk--glowny", type: "submit", tekst: "Załóż organizację" }));
    zaloz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      const nazwa = zaloz.elements.nazwa.value.trim();
      if (!nazwa) return pokazKomunikat("Wpisz nazwę organizacji.", true);
      return zablokowany(zaloz.querySelector("button"), () =>
        wykonaj("POST", ADRES, { nazwa }, "Organizacja została założona. Możesz zaprosić członków i ustawić zasady."));
    });
    const dolacz = el("form", { class: "panel-organizacja-formularz formularz formularz--w-karcie", novalidate: true },
      el("h3", { tekst: "Mam kod zaproszenia" }),
      poleKodu("organizacja-kod", "kod", "Kod zaproszenia", 40),
      el("button", { class: "przycisk przycisk--drugi", type: "submit", tekst: "Dołącz do organizacji" }));
    dolacz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      const kod = dolacz.elements.kod.value.trim();
      if (!kod) return pokazKomunikat("Wpisz kod zaproszenia.", true);
      return zablokowany(dolacz.querySelector("button"), () => wykonaj("POST", `${ADRES}/dolacz`, { kod }, "Dołączono do organizacji."));
    });
    if (dziecko) {
      return [el("p", { class: "tekst-pomocniczy", tekst:
        "To konto jest dzieckiem w rodzinie, więc nie zakłada organizacji ani do niej nie dołącza. " +
        "Rodzic może najpierw zdjąć nadzór w sekcji Rodzina." })];
    }
    return [
      el("p", { class: "tekst-pomocniczy", tekst:
        "Administrator organizacji ustawia zasady przeglądarki Nexus One (blokady stron, rozszerzenia, tryb incognito i inne) " +
        "dla wszystkich członków. Zasady działają po zalogowaniu się kontem Nexus w przeglądarce." }),
      zaloz,
      dolacz,
    ];
  }

  function wierszZasady(definicja, wartosc) {
    const id = `organizacja-zasada-${definicja.nazwa}`;
    const ustawiona = wartosc !== undefined;
    const wlacz = el("input", { id: `${id}-wl`, type: "checkbox", checked: ustawiona });
    let sterowanie;
    if (definicja.typ === "boolean") {
      sterowanie = el("select", { id, "aria-label": definicja.etykieta },
        el("option", { value: "true", tekst: "Tak", selected: wartosc === true }),
        el("option", { value: "false", tekst: "Nie", selected: wartosc === false }));
    } else if (definicja.typ === "integer") {
      sterowanie = el("select", { id, "aria-label": definicja.etykieta },
        definicja.opcje.map((opcja) => el("option", { value: String(opcja.wartosc), tekst: opcja.etykieta, selected: opcja.wartosc === wartosc })));
    } else if (definicja.typ === "string") {
      sterowanie = el("input", { id, type: "url", placeholder: "https://", "aria-label": definicja.etykieta });
      sterowanie.value = wartosc || "";
    } else {
      sterowanie = el("textarea", { id, rows: "4", spellcheck: "false", "aria-label": definicja.etykieta });
      sterowanie.value = (wartosc || []).join("\n");
    }
    const blad = el("p", { class: "blad", role: "alert" });
    const odswiez = () => { sterowanie.disabled = !wlacz.checked; };
    wlacz.addEventListener("change", odswiez);
    odswiez();
    const odczytaj = () => {
      if (!wlacz.checked) return undefined;
      if (definicja.typ === "boolean") return sterowanie.value === "true";
      if (definicja.typ === "integer") return Number(sterowanie.value);
      if (definicja.typ === "string") return sterowanie.value.trim();
      return sterowanie.value.split("\n").map((linia) => linia.trim()).filter(Boolean);
    };
    const wiersz = el("div", { class: "panel-organizacja-zasada" },
      el("label", { class: "zgoda", for: wlacz.id }, wlacz, el("span", { class: "panel-organizacja-zasada-nazwa", tekst: definicja.etykieta })),
      el("p", { class: "podpowiedz", tekst: definicja.opis }),
      sterowanie,
      blad);
    return { wiersz, odczytaj, blad, nazwa: definicja.nazwa };
  }

  function edytorZasad(organizacja, definicje) {
    const wiersze = definicje.map((definicja) => wierszZasady(definicja, organizacja.zasady[definicja.nazwa]));
    const grupy = [...new Set(definicje.map((definicja) => definicja.grupa))];
    const bladOgolny = el("p", { class: "komunikat", role: "alert" });
    const zapisz = el("button", { class: "przycisk przycisk--glowny", type: "submit", tekst: "Zapisz zasady" });
    const formularz = el("form", { class: "panel-organizacja-edytor formularz formularz--w-karcie", novalidate: true },
      grupy.map((grupa) => el("fieldset", { class: "panel-organizacja-grupa" },
        el("legend", { tekst: grupa }),
        wiersze.filter((wpis, numer) => definicje[numer].grupa === grupa).map((wpis) => wpis.wiersz))),
      bladOgolny,
      zapisz,
      el("p", { class: "tekst-pomocniczy", tekst: OPIS_ODSWIEZANIA }));
    formularz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      bladOgolny.textContent = "";
      wiersze.forEach((wpis) => { wpis.blad.textContent = ""; });
      const zasady = {};
      wiersze.forEach((wpis) => {
        const wartosc = wpis.odczytaj();
        if (wartosc !== undefined) zasady[wpis.nazwa] = wartosc;
      });
      await zablokowany(zapisz, async () => {
        const wynik = await zadanie("PUT", `${ADRES}/zasady`, { zasady });
        if (wynik.status === 401) return kontekst.wylogowano();
        if (!wynik.ok) {
          const pola = wynik.dane?.pola || {};
          wiersze.forEach((wpis) => { wpis.blad.textContent = pola[wpis.nazwa] || ""; });
          bladOgolny.textContent = Object.keys(pola).length ? "Popraw zaznaczone zasady." : wynik.komunikat;
          return undefined;
        }
        await wczytaj(false);
        pokazKomunikat("Zasady zostały zapisane.");
        return undefined;
      });
    });
    return formularz;
  }

  function listaZasadDlaCzlonka(organizacja, definicje) {
    const ustawione = Object.entries(organizacja.zasady);
    if (!ustawione.length) return el("p", { class: "stan-listy", tekst: "Administrator nie ustawił jeszcze żadnych zasad." });
    return el("dl", { class: "dane" }, ustawione.map(([nazwa, wartosc]) => {
      const definicja = definicje.find((wpis) => wpis.nazwa === nazwa) || { nazwa, etykieta: nazwa, typ: "string" };
      return el("div", {}, el("dt", { tekst: definicja.etykieta }), el("dd", { tekst: opisWartosci(definicja, wartosc) }));
    }));
  }

  function wierszCzlonka(czlonek) {
    const ja = czlonek.konto_id === kontekst.kontoId;
    const rola = el("select", { "aria-label": `Rola: ${nazwaOsoby(czlonek)}`, disabled: ja },
      Object.entries(ROLE).map(([wartosc, etykieta]) => el("option", { value: wartosc, tekst: etykieta, selected: czlonek.rola === wartosc })));
    rola.addEventListener("change", () => wykonaj("PATCH", `${ADRES}/czlonkowie/${czlonek.konto_id}`, { rola: rola.value }, "Zmieniono rolę."));
    const usun = !ja && el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Usuń z organizacji" });
    if (usun) {
      usun.setAttribute("aria-label", `Usuń z organizacji: ${nazwaOsoby(czlonek)}`);
      zPotwierdzeniem(usun, "Potwierdź usunięcie", () => wykonaj("DELETE", `${ADRES}/czlonkowie/${czlonek.konto_id}`, undefined, "Usunięto członka z organizacji."));
    }
    return el("li", { class: "wiersz" },
      el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
        el("strong", { tekst: nazwaOsoby(czlonek) + (ja ? " (Ty)" : "") }), czlonek.nazwa && el("span", { tekst: czlonek.email })),
      el("div", { class: "panel-organizacja-akcje" }, rola, usun));
  }

  function blokZaproszenia(organizacja) {
    const rola = el("select", { id: "organizacja-rola-zaproszenia" },
      el("option", { value: "czlonek", tekst: "Członek" }), el("option", { value: "administrator", tekst: "Administrator" }));
    const wynikKodu = el("div", { class: "panel-organizacja-kod", role: "status" });
    const pokazKod = (kod) => {
      const wygasa = new Date(kod.wygasa_at);
      wynikKodu.replaceChildren(
        el("code", { class: "panel-organizacja-kod-wartosc", tekst: kod.kod }),
        el("p", { class: "tekst-pomocniczy", tekst: `Osoba wpisuje go w swoim panelu konta w sekcji Organizacja. Kod jest jednorazowy i ważny do ${new Intl.DateTimeFormat("pl-PL", { dateStyle: "long" }).format(wygasa)}, ${formatGodziny.format(wygasa)}.` }));
    };
    if (ostatniKod && new Date(ostatniKod.wygasa_at) > new Date()) pokazKod(ostatniKod);
    const utworz = el("button", { class: "przycisk przycisk--glowny przycisk--maly", type: "button", tekst: "Utwórz kod zaproszenia" });
    utworz.addEventListener("click", () => zablokowany(utworz, async () => {
      pokazKomunikat("");
      const wynik = await zadanie("POST", `${ADRES}/zaproszenia`, { rola: rola.value });
      if (wynik.status === 401) return kontekst.wylogowano();
      if (!wynik.ok) return pokazKomunikat(wynik.komunikat, true);
      // Widok jest odbudowywany (licznik aktywnych zaproszeń), więc kod czeka w zmiennej na nowy blok.
      ostatniKod = wynik.dane;
      return wczytaj(false);
    }));
    const odwolaj = organizacja.zaproszenia_aktywne > 0 && el("button", { class: "przycisk-tekst", type: "button",
      tekst: `Odwołaj niewykorzystane zaproszenia (${organizacja.zaproszenia_aktywne})` });
    if (odwolaj) {
      odwolaj.addEventListener("click", () => zablokowany(odwolaj, () => {
        ostatniKod = null;
        return wykonaj("DELETE", `${ADRES}/zaproszenia`, undefined, "Zaproszenia zostały odwołane.");
      }));
    }
    return el("div", { class: "panel-organizacja-blok" },
      el("h3", { tekst: "Zaproś do organizacji" }),
      el("div", { class: "pole panel-organizacja-pole-wyboru" }, el("label", { for: rola.id, tekst: "Rola nowej osoby" }), rola),
      el("div", { class: "panel-organizacja-akcje" }, utworz, odwolaj),
      wynikKodu);
  }

  function formularzNazwy(organizacja) {
    const formularz = el("form", { class: "panel-organizacja-nazwa formularz formularz--w-karcie", novalidate: true },
      el("div", { class: "pole" }, el("label", { for: "organizacja-zmiana-nazwy", tekst: "Nazwa organizacji" }),
        el("input", { id: "organizacja-zmiana-nazwy", name: "nazwa", type: "text", maxlength: "120", required: true, value: organizacja.nazwa })),
      el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "submit", tekst: "Zmień nazwę" }));
    formularz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      const nazwa = formularz.elements.nazwa.value.trim();
      if (!nazwa) return pokazKomunikat("Wpisz nazwę organizacji.", true);
      return zablokowany(formularz.querySelector("button"), () => wykonaj("PATCH", ADRES, { nazwa }, "Zmieniono nazwę organizacji."));
    });
    return formularz;
  }

  async function widokAdministratora(organizacja) {
    const definicje = await wczytajKatalog();
    const usun = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Rozwiąż organizację" });
    zPotwierdzeniem(usun, "Potwierdź rozwiązanie organizacji", () => wykonaj("DELETE", ADRES, undefined, "Organizacja została rozwiązana."));
    const opusc = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Opuść organizację" });
    zPotwierdzeniem(opusc, "Potwierdź opuszczenie organizacji", () => wykonaj("DELETE", `${ADRES}/czlonkowie/${kontekst.kontoId}`, undefined, "Opuszczono organizację."));
    return [
      el("p", { class: "tekst-pomocniczy", tekst: "Jesteś administratorem tej organizacji." }),
      formularzNazwy(organizacja),
      el("div", { class: "panel-organizacja-blok" },
        el("h3", { tekst: "Członkowie" }),
        el("ul", { class: "wiersze" }, organizacja.czlonkowie.map(wierszCzlonka))),
      blokZaproszenia(organizacja),
      el("div", { class: "panel-organizacja-blok" },
        el("h3", { tekst: "Zasady przeglądarki" }),
        definicje.length
          ? edytorZasad(organizacja, definicje)
          : el("p", { class: "komunikat", role: "alert", tekst: "Nie udało się wczytać listy zasad. Odśwież stronę i spróbuj ponownie." })),
      el("div", { class: "panel-organizacja-blok" },
        el("div", { class: "panel-organizacja-akcje" }, opusc, usun),
        el("p", { class: "tekst-pomocniczy", tekst: "Opuścić organizację możesz, gdy jest w niej drugi administrator albo nie ma innych członków. Po rozwiązaniu organizacji przeglądarki członków wracają do zwykłych ustawień przy najbliższym odświeżeniu zasad." })),
    ];
  }

  async function widokCzlonka(organizacja) {
    const definicje = await wczytajKatalog();
    const opusc = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Opuść organizację" });
    zPotwierdzeniem(opusc, "Potwierdź opuszczenie organizacji", () => wykonaj("DELETE", `${ADRES}/czlonkowie/${kontekst.kontoId}`, undefined, "Opuszczono organizację."));
    return [
      el("p", { class: "tekst-pomocniczy", tekst: `Należysz do organizacji: ${organizacja.nazwa}. Przeglądarka Nexus One po zalogowaniu stosuje jej zasady.` }),
      el("div", { class: "panel-organizacja-blok" }, el("h3", { tekst: "Zasady obowiązujące Cię" }), listaZasadDlaCzlonka(organizacja, definicje)),
      el("div", { class: "panel-organizacja-blok" }, opusc),
    ];
  }

  function pokazBlad(wynik) {
    zawartosc.replaceChildren(
      el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }),
      el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie", onclick: () => wczytaj() }));
  }

  async function wczytaj(pokazLadowanie = true) {
    if (pokazLadowanie) zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję organizację…" }));
    const wynik = await zadanie("GET", ADRES);
    if (wynik.status === 401) return kontekst.wylogowano();
    if (!wynik.ok) return pokazBlad(wynik);
    if (wynik.dane.wylaczone) return zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: wynik.dane.komunikat }));
    const { organizacja } = wynik.dane;
    if (!organizacja) {
      ostatniKod = null;
      const rodzina = await zadanie("GET", ADRES_RODZINY);
      return zawartosc.replaceChildren(...widokBrakuOrganizacji(rodzina.ok && rodzina.dane?.rodzina?.moja_rola === "dziecko"));
    }
    const widok = organizacja.moja_rola === "administrator" ? await widokAdministratora(organizacja) : await widokCzlonka(organizacja);
    return zawartosc.replaceChildren(...widok);
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
