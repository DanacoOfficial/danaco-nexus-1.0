// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/panel-family/panel-family.js
// Responsibility:   Implements panel-family.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { el, formatGodziny, nazwaOsoby, odmiana, zablokowany, zPotwierdzeniem } from "../../js/elements.js";

const ADRES = "/api/konto/rodzina";
const OPIS_ODSWIEZANIA =
  "Przeglądarka dziecka pobiera zmiany przy uruchomieniu, po zalogowaniu i co 3 godziny.";

const strony = (liczba) => `${liczba} ${odmiana(liczba, "strona", "strony", "stron")}`;
const okna = (liczba) => `${liczba} ${odmiana(liczba, "okno", "okna", "okien")}`;

const NAJWIECEJ_OKIEN = 28;
const DNI_TYGODNIA = [
  [1, "Pn", "poniedziałek"], [2, "Wt", "wtorek"], [3, "Śr", "środa"], [4, "Cz", "czwartek"],
  [5, "Pt", "piątek"], [6, "So", "sobota"], [7, "Nd", "niedziela"],
];
const skrotDnia = (dzien) => DNI_TYGODNIA.find((wpis) => wpis[0] === dzien)?.[1] || String(dzien);
const opisOkna = (okno) => `${okno.days.map(skrotDnia).join(", ")} ${okno.from}–${okno.to}`;

function opisUstawien(ustawienia) {
  const liczba = ustawienia.tryb_filtra === "allowlist" ? ustawienia.hosty_dozwolone.length : ustawienia.hosty_blokowane.length;
  const opisStron = ustawienia.tryb_filtra === "allowlist"
    ? `otwiera tylko ${strony(liczba)} z listy`
    : liczba ? `blokuje ${strony(liczba)}` : "bez blokad stron";
  return [
    opisStron,
    ustawienia.bezpieczne_wyszukiwanie ? "bezpieczne wyszukiwanie włączone" : "bezpieczne wyszukiwanie wyłączone",
    ustawienia.blokada_incognito ? "tryb incognito zablokowany" : "tryb incognito dostępny",
    ustawienia.godziny_dostepu?.length ? `godziny dostępu: ${okna(ustawienia.godziny_dostepu.length)}` : "",
  ].filter(Boolean).join("; ");
}

const liniePoleTekstowe = (tekst) =>
  tekst.split("\n").map((linia, numer) => ({ linia: linia.trim(), numer: numer + 1 })).filter((wpis) => wpis.linia);

function komunikatPol(odpowiedz, pole, wiersze) {
  const bledne = Object.keys(odpowiedz.dane?.pola || {})
    .filter((klucz) => klucz.startsWith(`${pole}/`))
    .map((klucz) => wiersze[Number(klucz.split("/")[1])]?.numer)
    .filter(Boolean);
  if (bledne.length) {
    return `To nie ${bledne.length === 1 ? "jest nazwa strony" : "są nazwy stron"}, na przykład wikipedia.org. Sprawdź ${odmiana(bledne.length, "wiersz", "wiersze", "wiersze")} ${bledne.join(", ")}.`;
  }
  return odpowiedz.dane?.pola?.[pole] || "";
}

/** Jedno okno godzin dostępu: dni tygodnia i godziny od–do; `odczyt()` zwraca okno albo komunikat o błędzie. */
function wierszOkna(identyfikator, okno, usun) {
  const legenda = el("legend", { tekst: "Okno" });
  const dni = DNI_TYGODNIA.map(([numer, skrot, nazwa]) => {
    const pole = el("input", { type: "checkbox", value: String(numer), checked: okno.days.includes(numer) });
    pole.setAttribute("aria-label", nazwa);
    return el("label", { class: "panel-rodzina-dzien", title: nazwa }, pole, el("span", { tekst: skrot, "aria-hidden": "true" }));
  });
  const od = el("input", { id: `${identyfikator}-od`, type: "time", required: true, value: okno.from });
  const doGodziny = el("input", { id: `${identyfikator}-do`, type: "time", required: true, value: okno.to });
  const przyciskUsun = el("button", { class: "przycisk-tekst", type: "button", tekst: "Usuń okno", onclick: usun });
  const element = el("fieldset", { class: "panel-rodzina-okno" },
    legenda,
    el("div", { class: "panel-rodzina-dni" }, ...dni),
    el("div", { class: "panel-rodzina-godziny" },
      el("div", { class: "pole" }, el("label", { for: od.id, tekst: "Od" }), od),
      el("div", { class: "pole" }, el("label", { for: doGodziny.id, tekst: "Do" }), doGodziny)),
    przyciskUsun);
  return {
    element,
    numer(wartosc) {
      legenda.textContent = `Okno ${wartosc}`;
      przyciskUsun.setAttribute("aria-label", `Usuń okno ${wartosc}`);
    },
    odczyt() {
      const zaznaczone = dni.map((etykieta) => etykieta.querySelector("input")).filter((pole) => pole.checked).map((pole) => Number(pole.value));
      if (!zaznaczone.length) return { blad: "Zaznacz co najmniej jeden dzień tygodnia." };
      if (!od.value || !doGodziny.value) return { blad: "Podaj godzinę początku i końca." };
      if (od.value >= doGodziny.value) return { blad: "Godzina końca musi być późniejsza niż godzina początku." };
      return { okno: { days: zaznaczone, from: od.value, to: doGodziny.value } };
    },
  };
}

export function zamontuj(korzen, kontekst) {
  korzen.classList.add("panel-family");
  const komunikat = el("p", { class: "panel-rodzina-komunikat komunikat", role: "status" });
  const zawartosc = el("div", { class: "panel-rodzina-zawartosc" });
  korzen.replaceChildren(el("h2", { id: "rodzina-tytul", tekst: "Rodzina" }), komunikat, zawartosc);
  korzen.setAttribute("aria-labelledby", "rodzina-tytul");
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

  function widokBrakuRodziny() {
    const pole = (id, etykieta, nazwa, podpowiedz, maks) =>
      el("div", { class: "pole" },
        el("label", { for: id, tekst: etykieta }),
        el("input", { id, name: nazwa, type: "text", maxlength: maks, autocomplete: "off", required: true,
          "aria-describedby": podpowiedz ? `${id}-podp` : false }),
        podpowiedz && el("p", { class: "podpowiedz", id: `${id}-podp`, tekst: podpowiedz }));
    const zaloz = el("form", { class: "panel-rodzina-formularz formularz formularz--w-karcie", novalidate: true },
      el("h3", { tekst: "Załóż rodzinę" }),
      pole("rodzina-nazwa", "Nazwa rodziny", "nazwa", "Na przykład Nowakowie.", 120),
      el("button", { class: "przycisk przycisk--glowny", type: "submit", tekst: "Załóż rodzinę" }));
    zaloz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      const nazwa = zaloz.elements.nazwa.value.trim();
      if (!nazwa) return pokazKomunikat("Wpisz nazwę rodziny.", true);
      return zablokowany(zaloz.querySelector("button"), () =>
        wykonaj("POST", ADRES, { nazwa }, "Rodzina została założona. Możesz zaprosić dzieci."));
    });
    const dolacz = el("form", { class: "panel-rodzina-formularz formularz formularz--w-karcie", novalidate: true },
      el("h3", { tekst: "Mam kod zaproszenia" }),
      pole("rodzina-kod", "Kod zaproszenia", "kod", "Kod dostajesz od rodzica; jest ważny 15 minut.", 40),
      el("button", { class: "przycisk przycisk--drugi", type: "submit", tekst: "Dołącz do rodziny" }));
    dolacz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      const kod = dolacz.elements.kod.value.trim();
      if (!kod) return pokazKomunikat("Wpisz kod zaproszenia.", true);
      return zablokowany(dolacz.querySelector("button"), () => wykonaj("POST", `${ADRES}/dolacz`, { kod }, "Dołączono do rodziny."));
    });
    return [
      el("p", { class: "tekst-pomocniczy", tekst:
        "Rodzic zakłada rodzinę i zaprasza dzieci kodem. Na koncie dziecka przeglądarka Nexus One stosuje ustawienia " +
        "rodzica: blokadę stron, bezpieczne wyszukiwanie i blokadę trybu incognito." }),
      zaloz,
      dolacz,
    ];
  }

  function edytorDziecka(dziecko, ustawienia, zamknij) {
    const id = `rodzina-${dziecko.konto_id}`;
    const blokowane = el("textarea", { id: `${id}-blokowane`, name: "hosty_blokowane", rows: "6", spellcheck: "false", autocomplete: "off" });
    const dozwolone = el("textarea", { id: `${id}-dozwolone`, name: "hosty_dozwolone", rows: "6", spellcheck: "false", autocomplete: "off" });
    blokowane.value = ustawienia.hosty_blokowane.join("\n");
    dozwolone.value = ustawienia.hosty_dozwolone.join("\n");
    const tryb = (wartosc, etykieta) =>
      el("label", { class: "panel-rodzina-wybor" },
        el("input", { type: "radio", name: `tryb-${id}`, value: wartosc, checked: ustawienia.tryb_filtra === wartosc }), el("span", { tekst: etykieta }));
    const polaTrybu = [tryb("blocklist", "Wszystkie strony oprócz zablokowanych"), tryb("allowlist", "Tylko wskazane strony")];
    const bladBlokowane = el("p", { class: "blad", id: `${id}-blokowane-blad`, role: "alert" });
    const bladDozwolone = el("p", { class: "blad", id: `${id}-dozwolone-blad`, role: "alert" });
    blokowane.setAttribute("aria-describedby", `${id}-podp ${bladBlokowane.id}`);
    dozwolone.setAttribute("aria-describedby", `${id}-podp ${bladDozwolone.id}`);
    const blokBlokowane = el("div", { class: "pole" }, el("label", { for: blokowane.id, tekst: "Zablokowane strony (jedna w wierszu)" }), blokowane, bladBlokowane);
    const blokDozwolone = el("div", { class: "pole" }, el("label", { for: dozwolone.id, tekst: "Dozwolone strony (jedna w wierszu)" }), dozwolone, bladDozwolone);
    const wyszukiwanie = el("input", { type: "checkbox", name: "bezpieczne_wyszukiwanie", checked: ustawienia.bezpieczne_wyszukiwanie });
    const incognito = el("input", { type: "checkbox", name: "blokada_incognito", checked: ustawienia.blokada_incognito });
    const ograniczenie = el("input", { type: "checkbox", name: "ogranicz_godziny", checked: Boolean(ustawienia.godziny_dostepu?.length) });
    const miejsceOkien = el("div", { class: "panel-rodzina-okna" });
    const bladGodzin = el("p", { class: "blad", id: `${id}-godziny-blad`, role: "alert" });
    const dodajOkno = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Dodaj okno" });
    const wierszeOkien = [];
    const oknoPoczatkowe = () => ({ days: [1, 2, 3, 4, 5], from: "15:00", to: "19:00" });
    const odswiezOkna = () => {
      wierszeOkien.forEach((wiersz, indeks) => wiersz.numer(indeks + 1));
      dodajOkno.disabled = wierszeOkien.length >= NAJWIECEJ_OKIEN;
    };
    const dodajWiersz = (okno) => {
      const wiersz = wierszOkna(`${id}-okno-${Date.now()}-${wierszeOkien.length}`, okno, () => {
        wierszeOkien.splice(wierszeOkien.indexOf(wiersz), 1);
        wiersz.element.remove();
        odswiezOkna();
        (wierszeOkien.length ? miejsceOkien.querySelector("input") : dodajOkno).focus();
      });
      wierszeOkien.push(wiersz);
      miejsceOkien.append(wiersz.element);
      odswiezOkna();
      return wiersz;
    };
    (ustawienia.godziny_dostepu || []).forEach(dodajWiersz);
    const pokazGodziny = () => {
      miejsceOkien.hidden = !ograniczenie.checked;
      dodajOkno.hidden = !ograniczenie.checked;
      if (ograniczenie.checked && !wierszeOkien.length) dodajWiersz(oknoPoczatkowe());
    };
    dodajOkno.addEventListener("click", () => dodajWiersz(oknoPoczatkowe()).element.querySelector("input")?.focus());
    ograniczenie.addEventListener("change", pokazGodziny);
    const bladFormularza = el("p", { class: "komunikat", role: "alert" });
    const zapisz = el("button", { class: "przycisk przycisk--glowny przycisk--maly", type: "submit", tekst: "Zapisz ustawienia" });
    const formularz = el("form", { class: "panel-rodzina-edytor formularz formularz--w-karcie", novalidate: true },
      el("fieldset", { class: "panel-rodzina-grupa" }, el("legend", { tekst: "Które strony dziecko może otwierać" }), ...polaTrybu),
      blokBlokowane,
      blokDozwolone,
      el("p", { class: "podpowiedz", id: `${id}-podp`, tekst: "Wpisz nazwy stron, na przykład wikipedia.org. Wpis obejmuje też podstrony i subdomeny." }),
      el("label", { class: "zgoda" }, wyszukiwanie, el("span", { tekst: "Bezpieczne wyszukiwanie (filtr w Google, tryb ścisły w YouTube)" })),
      el("label", { class: "zgoda" }, incognito, el("span", { tekst: "Zablokuj tryb incognito" })),
      el("fieldset", { class: "panel-rodzina-grupa" },
        el("legend", { tekst: "Godziny dostępu" }),
        el("label", { class: "zgoda" }, ograniczenie, el("span", { tekst: "Ogranicz godziny, w których dziecko korzysta z przeglądarki" })),
        miejsceOkien,
        dodajOkno,
        el("p", { class: "podpowiedz", tekst: "Godziny obowiązują w czasie lokalnym przeglądarki dziecka. Poza oknem przeglądarka pokazuje stronę blokady. Bez ograniczenia dziecko korzysta o każdej porze." }),
        bladGodzin),
      bladFormularza,
      el("div", { class: "panel-rodzina-akcje" }, zapisz,
        el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Anuluj", onclick: zamknij })),
      el("p", { class: "tekst-pomocniczy", tekst: OPIS_ODSWIEZANIA }));
    const pokazWlasciwaListe = () => {
      const lista = formularz.querySelector("input[type=radio]:checked").value === "allowlist";
      blokBlokowane.hidden = lista;
      blokDozwolone.hidden = !lista;
    };
    polaTrybu.forEach((etykieta) => etykieta.querySelector("input").addEventListener("change", pokazWlasciwaListe));
    pokazWlasciwaListe();
    pokazGodziny();
    formularz.addEventListener("submit", async (zdarzenie) => {
      zdarzenie.preventDefault();
      bladFormularza.textContent = "";
      bladBlokowane.textContent = "";
      bladDozwolone.textContent = "";
      bladGodzin.textContent = "";
      let godziny = [];
      if (ograniczenie.checked) {
        const odczyty = wierszeOkien.map((wiersz) => wiersz.odczyt());
        const bledne = odczyty.findIndex((odczyt) => odczyt.blad);
        if (!odczyty.length) {
          bladGodzin.textContent = "Dodaj co najmniej jedno okno albo wyłącz ograniczenie godzin.";
          return;
        }
        if (bledne >= 0) {
          bladGodzin.textContent = `Okno ${bledne + 1}: ${odczyty[bledne].blad}`;
          return;
        }
        godziny = odczyty.map((odczyt) => odczyt.okno);
      }
      const wierszeBlokowane = liniePoleTekstowe(blokowane.value);
      const wierszeDozwolone = liniePoleTekstowe(dozwolone.value);
      await zablokowany(zapisz, async () => {
        const wynik = await zadanie("PUT", `${ADRES}/dzieci/${dziecko.konto_id}/zasady`, {
          tryb_filtra: formularz.querySelector("input[type=radio]:checked").value,
          hosty_blokowane: wierszeBlokowane.map((wpis) => wpis.linia),
          hosty_dozwolone: wierszeDozwolone.map((wpis) => wpis.linia),
          bezpieczne_wyszukiwanie: wyszukiwanie.checked,
          blokada_incognito: incognito.checked,
          godziny_dostepu: godziny,
        });
        if (wynik.status === 401) return kontekst.wylogowano();
        if (!wynik.ok) {
          bladBlokowane.textContent = komunikatPol(wynik, "hosty_blokowane", wierszeBlokowane);
          bladDozwolone.textContent = komunikatPol(wynik, "hosty_dozwolone", wierszeDozwolone);
          bladGodzin.textContent = wynik.dane?.pola?.godziny_dostepu || "";
          bladFormularza.textContent =
            bladBlokowane.textContent || bladDozwolone.textContent || bladGodzin.textContent ? "" : wynik.komunikat;
          return undefined;
        }
        await wczytaj(false);
        pokazKomunikat(`Zapisano ustawienia dla: ${nazwaOsoby(dziecko)}.`);
        return undefined;
      });
    });
    return formularz;
  }

  function wierszDziecka(dziecko, ustawienia) {
    const miejsceEdytora = el("div", { class: "panel-rodzina-miejsce-edytora" });
    const ustawieniaPrzycisk = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Ustawienia", "aria-expanded": "false" });
    ustawieniaPrzycisk.setAttribute("aria-label", `Ustawienia dla: ${nazwaOsoby(dziecko)}`);
    const zamknij = () => {
      miejsceEdytora.replaceChildren();
      ustawieniaPrzycisk.setAttribute("aria-expanded", "false");
      ustawieniaPrzycisk.focus();
    };
    ustawieniaPrzycisk.addEventListener("click", () => {
      if (miejsceEdytora.firstChild) return zamknij();
      miejsceEdytora.append(edytorDziecka(dziecko, ustawienia, zamknij));
      ustawieniaPrzycisk.setAttribute("aria-expanded", "true");
      return miejsceEdytora.querySelector("input,textarea")?.focus();
    });
    const zdejmij = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Zdejmij nadzór" });
    zdejmij.setAttribute("aria-label", `Zdejmij nadzór z konta: ${nazwaOsoby(dziecko)}`);
    zPotwierdzeniem(zdejmij, "Potwierdź zdjęcie nadzoru", () =>
      wykonaj("DELETE", `${ADRES}/czlonkowie/${dziecko.konto_id}`, undefined, `Zdjęto nadzór z konta: ${nazwaOsoby(dziecko)}.`));
    return el("li", { class: "wiersz panel-rodzina-dziecko" },
      el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
        el("strong", { tekst: nazwaOsoby(dziecko) }),
        dziecko.nazwa && el("span", { tekst: dziecko.email }),
        el("span", { tekst: opisUstawien(ustawienia) })),
      el("div", { class: "panel-rodzina-akcje" }, ustawieniaPrzycisk, zdejmij),
      miejsceEdytora);
  }

  function blokZaproszenia(rodzina) {
    const rola = el("select", { id: "rodzina-rola-zaproszenia", name: "rola" },
      el("option", { value: "dziecko", tekst: "Dziecko" }), el("option", { value: "rodzic", tekst: "Drugi rodzic" }));
    const wynikKodu = el("div", { class: "panel-rodzina-kod", role: "status" });
    const pokazKod = (kod) => {
      const gdzie = kod.rola === "dziecko" ? "na koncie dziecka" : "na koncie drugiego rodzica";
      wynikKodu.replaceChildren(
        el("code", { class: "panel-rodzina-kod-wartosc", tekst: kod.kod }),
        el("p", { class: "tekst-pomocniczy", tekst: `Wpisz go ${gdzie} w sekcji Rodzina. Kod jest jednorazowy i ważny do ${formatGodziny.format(new Date(kod.wygasa_at))}.` }));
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
    const odwolaj = rodzina.zaproszenia_aktywne > 0 && el("button", { class: "przycisk-tekst", type: "button",
      tekst: `Odwołaj niewykorzystane zaproszenia (${rodzina.zaproszenia_aktywne})` });
    if (odwolaj) {
      odwolaj.addEventListener("click", () => zablokowany(odwolaj, () => {
        ostatniKod = null;
        return wykonaj("DELETE", `${ADRES}/zaproszenia`, undefined, "Zaproszenia zostały odwołane.");
      }));
    }
    return el("div", { class: "panel-rodzina-blok" },
      el("h3", { tekst: "Zaproś do rodziny" }),
      el("div", { class: "pole panel-rodzina-pole-wyboru" }, el("label", { for: rola.id, tekst: "Kogo zapraszasz" }), rola),
      el("div", { class: "panel-rodzina-akcje" }, utworz, odwolaj),
      wynikKodu);
  }

  function widokRodzica(rodzina) {
    const dzieci = rodzina.czlonkowie.filter((osoba) => osoba.rola === "dziecko");
    const rodzice = rodzina.czlonkowie.filter((osoba) => osoba.rola === "rodzic");
    const opusc = el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Opuść rodzinę" });
    zPotwierdzeniem(opusc, "Potwierdź opuszczenie rodziny", () => wykonaj("DELETE", `${ADRES}/czlonkowie/${kontekst.kontoId}`, undefined, "Opuszczono rodzinę."));
    return [
      el("p", { class: "tekst-pomocniczy", tekst: `Rodzina: ${rodzina.nazwa}. Jesteś rodzicem.` }),
      el("div", { class: "panel-rodzina-blok" },
        el("h3", { tekst: "Dzieci" }),
        dzieci.length
          ? el("ul", { class: "wiersze" }, dzieci.map((dziecko) => wierszDziecka(dziecko, rodzina.ustawienia_dzieci[dziecko.konto_id])))
          : el("p", { class: "stan-listy", tekst: "Nikt nie dołączył jeszcze jako dziecko. Utwórz kod zaproszenia i wpisz go na koncie dziecka." })),
      blokZaproszenia(rodzina),
      el("div", { class: "panel-rodzina-blok" },
        el("h3", { tekst: "Rodzice" }),
        el("ul", { class: "wiersze" }, rodzice.map((osoba) =>
          el("li", { class: "wiersz" }, el("div", { class: "wiersz__opis wiersz__opis--kolumna" },
            el("strong", { tekst: nazwaOsoby(osoba) + (osoba.konto_id === kontekst.kontoId ? " (Ty)" : "") }),
            osoba.nazwa && el("span", { tekst: osoba.email })))))),
      el("div", { class: "panel-rodzina-blok" }, opusc),
    ];
  }

  function widokDziecka(rodzina) {
    const rodzice = rodzina.czlonkowie.map(nazwaOsoby).join(", ");
    return [
      el("p", { class: "tekst-pomocniczy", tekst: `To konto jest objęte opieką rodzicielską (rodzina: ${rodzina.nazwa}). Rodzice: ${rodzice}.` }),
      rodzina.ustawienia && el("dl", { class: "dane" },
        el("div", {}, el("dt", { tekst: "Strony" }), el("dd", { tekst: opisUstawien(rodzina.ustawienia).split("; ")[0] })),
        el("div", {}, el("dt", { tekst: "Wyszukiwanie" }), el("dd", { tekst: rodzina.ustawienia.bezpieczne_wyszukiwanie ? "bezpieczne" : "zwykłe" })),
        el("div", {}, el("dt", { tekst: "Tryb incognito" }), el("dd", { tekst: rodzina.ustawienia.blokada_incognito ? "zablokowany" : "dostępny" })),
        el("div", {}, el("dt", { tekst: "Godziny dostępu" }), el("dd", { tekst: rodzina.ustawienia.godziny_dostepu?.length ? rodzina.ustawienia.godziny_dostepu.map(opisOkna).join("; ") : "bez ograniczeń" }))),
      el("p", { class: "tekst-pomocniczy", tekst: "Ustawienia zmienia rodzic. Jeśli to pomyłka, poproś rodzica o zdjęcie nadzoru." }),
    ];
  }

  function pokazBlad(wynik, ponow) {
    zawartosc.replaceChildren(
      el("p", { class: "komunikat", role: "alert", tekst: wynik.komunikat }),
      el("button", { class: "przycisk przycisk--drugi przycisk--maly", type: "button", tekst: "Spróbuj ponownie", onclick: ponow }));
  }

  async function wczytaj(pokazLadowanie = true) {
    if (pokazLadowanie) zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: "Wczytuję rodzinę…" }));
    const wynik = await zadanie("GET", ADRES);
    if (wynik.status === 401) return kontekst.wylogowano();
    if (!wynik.ok) return pokazBlad(wynik, () => wczytaj());
    if (wynik.dane.wylaczone) return zawartosc.replaceChildren(el("p", { class: "stan-listy", role: "status", tekst: wynik.dane.komunikat }));
    const { rodzina } = wynik.dane;
    if (!rodzina) {
      ostatniKod = null;
      return zawartosc.replaceChildren(...widokBrakuRodziny());
    }
    return zawartosc.replaceChildren(...(rodzina.moja_rola === "rodzic" ? widokRodzica(rodzina) : widokDziecka(rodzina)));
  }

  return { odswiez: wczytaj };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
