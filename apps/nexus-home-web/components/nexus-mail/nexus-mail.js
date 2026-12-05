// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/nexus-mail/nexus-mail.js
// Responsibility:   Implements nexus-mail.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie } from "../../js/api.js";
import { formatKwoty, planyZAsystentem, wymien } from "../../js/pricing.js";
import { pokazStanKonta, podlaczMenu } from "../../js/menu-session.js";

const ADRES_APLIKACJI = "/api/konto/aplikacje";
const ADRES_CENNIKA = "/api/konto/platnosci/cennik";
const KOD_APLIKACJI = "nexus-mail";
const SCIEZKA_USTAWIEN = "/ustawienia";

const liczba = new Intl.NumberFormat("pl-PL");
const szukaj = (selektor) => document.querySelector(selektor);

const element = (znacznik, tekst) => {
  const wezel = document.createElement(znacznik);
  wezel.textContent = tekst;
  return wezel;
};

// Tylko adresy https, na wypadek błędu konfiguracji po stronie zaplecza.
function bezpiecznyAdres(adres) {
  try {
    return adres && new URL(adres).protocol === "https:" ? adres : "";
  } catch {
    return "";
  }
}

function ustawStan(miejsce, dostepny, tekstDostepny) {
  if (!miejsce) return;
  miejsce.className = dostepny ? "stan stan--dostepny" : "stan stan--przygotowanie";
  miejsce.textContent = dostepny ? tekstDostepny : "W przygotowaniu";
}

/** Stan wejścia do poczty z konfiguracji etapu (`GET /api/konto/aplikacje`), tak jak w panelu konta. */
async function pokazStanWejscia() {
  const wynik = await zadanie("GET", ADRES_APLIKACJI);
  const aplikacja = wynik.ok && Array.isArray(wynik.dane) ? wynik.dane.find((a) => a.kod === KOD_APLIKACJI) : null;
  const adres = aplikacja && aplikacja.dostepna ? bezpiecznyAdres(aplikacja.adres) : "";
  if (!adres) return;

  ustawStan(szukaj("[data-stan-wejscia]"), true, "Dostępne");
  ustawStan(szukaj("[data-stan-skrzynki]"), true, "Dostępne");
  ustawStan(szukaj("[data-stan-przegladarki]"), true, "Dostępna");
  szukaj("[data-stan-glowny]").textContent = "Poczta jest dostępna. Zalogujesz się kontem Danaco Nexus.";
  const wejscie = szukaj("[data-wejscie]");
  wejscie.href = adres;
  wejscie.hidden = false;
  const skrzynka = szukaj("[data-zaloz-skrzynke]");
  skrzynka.href = new URL(SCIEZKA_USTAWIEN, adres).href;
  szukaj("[data-skrzynka-akcja]").hidden = false;
}

function zakres(cennik, nazwa) {
  const wartosci = cennik.plany.map((plan) => plan.limity && plan.limity[nazwa]).filter(Number.isFinite);
  return wartosci.length ? [Math.min(...wartosci), Math.max(...wartosci)] : null;
}

function opisAdresow(cennik) {
  const skrzynki = zakres(cennik, "skrzynki");
  if (!skrzynki) return "";
  const [najmniej, najwiecej] = skrzynki;
  return najmniej === najwiecej && najmniej === 1
    ? "Jeden adres @nexus.mail.pl na konto, w każdym planie."
    : `Od ${liczba.format(najmniej)} do ${liczba.format(najwiecej)} adresów @nexus.mail.pl, zależnie od planu.`;
}

function cenaPlanu(plan, format) {
  return plan.bezplatny || !plan.cena_miesiac_gr ? "Bez opłat" : `${format.format(plan.cena_miesiac_gr / 100)} miesięcznie + VAT`;
}

function wierszPlanu(plan, format) {
  const wiersz = document.createElement("tr");
  const nazwa = element("th", plan.nazwa);
  nazwa.scope = "row";
  const skrzynki = plan.limity && Number.isFinite(plan.limity.skrzynki) ? liczba.format(plan.limity.skrzynki) : "—";
  const asystent = (plan.uslugi || []).includes("agent") ? "W planie" : "Brak";
  wiersz.append(nazwa, element("td", cenaPlanu(plan, format)), element("td", skrzynki), element("td", asystent));
  return wiersz;
}

function pokazPlany(cennik) {
  const format = formatKwoty(cennik.waluta);
  szukaj("[data-plany-wiersze]").replaceChildren(...cennik.plany.map((plan) => wierszPlanu(plan, format)));
  szukaj("[data-plany-tabela]").hidden = false;
  const vat = cennik.plany.find((plan) => plan.stawka_vat)?.stawka_vat;
  szukaj("[data-plany-uwaga]").textContent = vat ? `Ceny są netto; VAT ${vat}% jest doliczany, a kwotę brutto zatwierdzasz przed przejściem do płatności.` : "";
  const asystent = planyZAsystentem(cennik);
  if (asystent.length) szukaj("[data-cennik-asystent]").textContent = `w planach ${wymien(asystent)}`;
  const adresy = opisAdresow(cennik);
  if (adresy) szukaj("[data-poczta-skrzynki]").textContent = adresy;
}

async function wczytajPlany() {
  const ladowanie = szukaj("[data-plany-ladowanie]");
  const blad = szukaj("[data-plany-blad]");
  blad.hidden = true;
  ladowanie.hidden = false;
  const wynik = await zadanie("GET", ADRES_CENNIKA);
  ladowanie.hidden = true;
  if (!wynik.ok) {
    szukaj("[data-plany-komunikat]").textContent = wynik.komunikat;
    blad.hidden = false;
    return;
  }
  pokazPlany(wynik.dane);
}

podlaczMenu();
pokazStanKonta();
pokazStanWejscia();
wczytajPlany();
szukaj("[data-plany-ponow]").addEventListener("click", wczytajPlany);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
