// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/pricing.js
// Responsibility:   Implements pricing.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "./api.js";

const ADRES_CENNIKA = "/api/account/payments/pricing";
const USLUGA_AGENT = "agent";

const element = (znacznik, klasa, tekst) => {
  const wezel = document.createElement(znacznik);
  if (klasa) wezel.className = klasa;
  if (tekst !== undefined) wezel.textContent = tekst;
  return wezel;
};

export const wymien = (nazwy) =>
  nazwy.length > 1 ? `${nazwy.slice(0, -1).join(", ")} i ${nazwy[nazwy.length - 1]}` : nazwy.join("");

export const formatKwoty = (waluta) =>
  new Intl.NumberFormat("pl-PL", { style: "currency", currency: (waluta || "pln").toUpperCase() });

/** Nazwy planów z asystentem Nexus — jedyne źródło tej informacji to katalog planów z serwera. */
export function planyZAsystentem(cennik) {
  return cennik.plany.filter((plan) => (plan.uslugi || []).includes(USLUGA_AGENT)).map((plan) => plan.nazwa);
}

function cenaPlanu(plan, okres, format) {
  const netto = okres === "rok" ? plan.cena_rok_gr : plan.cena_miesiac_gr;
  if (plan.bezplatny || !netto) return null;
  const brutto = okres === "rok" ? plan.cena_rok_brutto_gr : plan.cena_miesiac_brutto_gr;
  return {
    netto: format.format(netto / 100),
    okres: okres === "rok" ? "rocznie netto" : "miesięcznie netto",
    brutto: `${format.format(brutto / 100)} brutto (VAT ${plan.stawka_vat}%)`,
    miesiecy: okres === "rok" ? Math.round(plan.cena_rok_gr / plan.cena_miesiac_gr) : 0,
  };
}

function wierszPlanu(plan, okres, format, opcje) {
  const wiersz = element("li", "cennik-plan");
  if (plan.znacznik) wiersz.dataset.polecany = "";
  if (opcje.obecny && opcje.obecny(plan, okres)) wiersz.dataset.obecny = "";
  if (opcje.wybrany && opcje.wybrany(plan, okres)) wiersz.dataset.wybrany = "";
  if (plan.znacznik) wiersz.append(element("span", "cennik-znacznik", plan.znacznik));
  wiersz.append(element("h3", "cennik-nazwa", plan.nazwa), element("p", "cennik-opis", plan.opis));

  const ceny = cenaPlanu(plan, okres, format);
  const cena = element("p", "cennik-cena");
  if (ceny) {
    cena.append(ceny.netto, element("small", "", ` ${ceny.okres} + VAT`));
  } else {
    cena.textContent = "Bez opłat";
  }
  wiersz.append(cena);
  if (ceny) {
    const brutto = element("p", "cennik-brutto", ceny.brutto);
    if (ceny.miesiecy) brutto.append(element("span", "cennik-rok", `Rok w cenie ${ceny.miesiecy} miesięcy`));
    wiersz.append(brutto);
  }

  const zawartosc = element("ul", "cennik-zawartosc");
  zawartosc.replaceChildren(...(plan.zawartosc || []).map((punkt) => element("li", "", punkt)));
  wiersz.append(zawartosc);
  const akcja = opcje.akcja ? opcje.akcja(plan, okres) : null;
  if (akcja) {
    const miejsce = element("div", "cennik-akcje");
    miejsce.append(akcja);
    wiersz.append(miejsce);
  }
  return wiersz;
}

function opisUwagi(cennik) {
  const vat = cennik.plany.find((plan) => plan.stawka_vat)?.stawka_vat;
  const zdania = [];
  if (vat) {
    zdania.push(
      `Ceny są netto, VAT ${vat}% jest doliczany. Kwotę brutto podajemy pod ceną, a przed przejściem do płatności prosimy o jej zatwierdzenie.`,
    );
  }
  const asystent = planyZAsystentem(cennik);
  if (asystent.length) zdania.push(`Asystent Nexus jest w planach ${wymien(asystent)}.`);
  return zdania.join(" ");
}

/**
 * Cennik z katalogu planów serwera. Korzeń zawiera `[data-cennik-lista]`, przełącznik okresu
 * (`input[name=okres]`) i opcjonalnie stany ładowania i błędu. Bez `opcje.cennik` dane pobiera sam.
 * `opcje.akcja(plan, okres)` zwraca przycisk albo odsyłacz planu, a `opcje.obecny(plan, okres)` — czy to plan konta.
 */
export function zamontujCennik(korzen, opcje = {}) {
  const miejsce = (nazwa) => korzen.querySelector(`[data-cennik-${nazwa}]`);
  const ladowanie = miejsce("ladowanie");
  const blad = miejsce("blad");
  const uwaga = miejsce("uwaga");
  let cennik = opcje.cennik || null;

  const okres = () => korzen.querySelector("input[name=okres]:checked").value;

  function pokaz() {
    if (!cennik) return;
    const format = formatKwoty(cennik.waluta);
    const wybrany = okres();
    miejsce("lista").replaceChildren(...cennik.plany.map((plan) => wierszPlanu(plan, wybrany, format, opcje)));
    miejsce("lista").hidden = false;
    if (uwaga) uwaga.textContent = opisUwagi(cennik);
    if (opcje.poWczytaniu) opcje.poWczytaniu(cennik);
  }

  async function wczytaj() {
    if (blad) blad.hidden = true;
    if (ladowanie) ladowanie.hidden = false;
    const wynik = await zadanie("GET", ADRES_CENNIKA);
    if (ladowanie) ladowanie.hidden = true;
    if (!wynik.ok) {
      if (blad) {
        miejsce("komunikat").textContent = wynik.komunikat;
        blad.hidden = false;
      }
      return;
    }
    cennik = wynik.dane;
    pokaz();
  }

  korzen.querySelectorAll("input[name=okres]").forEach((pole) => pole.addEventListener("change", pokaz));
  const ponow = miejsce("ponow");
  if (ponow) ponow.addEventListener("click", wczytaj);
  if (cennik) pokaz();
  else wczytaj();

  return {
    odswiez: pokaz,
    ustaw(dane) {
      cennik = dane;
      pokaz();
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
