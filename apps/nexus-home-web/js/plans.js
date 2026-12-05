// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/plans.js
// Responsibility:   Implements plans.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie, przejdz, adresZNext } from "./api.js";
import { formatKwoty, planyZAsystentem, wymien, zamontujCennik } from "./pricing.js";
import { podlaczFormularz } from "./form.js";

const szukaj = (selektor) => document.querySelector(selektor);
const API = "/api/account/payments";
const EKRAN = "/account/plans";
const USLUGA_AGENT = "agent";
const BRAK_ZGOD = "Zaznacz obie zgody w sekcji „Zgody przy zakupie”, żeby przejść do płatności.";

const formatDaty = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long" });
let formatPln = formatKwoty("pln");
const kwota = (grosze) => formatPln.format(grosze / 100);
const data = (iso) => (iso ? formatDaty.format(new Date(iso)) : "");

const stan = { subskrypcja: null, cennik: null, kupon: "", kontroler: null };

// Wybór z rejestracji czytamy raz, przed ewentualnym czyszczeniem adresu po powrocie ze Stripe.
const parametryAdresu = new URLSearchParams(window.location.search);
const WYBOR_PLANU = /^[a-z_]{1,30}$/.test(parametryAdresu.get("plan") || "") ? parametryAdresu.get("plan") : "";
const WYBOR_OKRESU = parametryAdresu.get("okres") === "rok" ? "rok" : "miesiac";

// Zgody przy zakupie zaznacza się raz na stronie; serwer odrzuca zakup bez obu, a wpis zapisuje po swojej stronie.
function zgodyZakupu(miejsceBledu) {
  const regulamin = szukaj("[data-zgoda-regulamin]");
  const natychmiastowe = szukaj("[data-zgoda-natychmiastowe]");
  const komunikat = szukaj("[data-blad-zgod]");
  const brak = [regulamin, natychmiastowe].find((pole) => !pole.checked);
  komunikat.textContent = brak ? BRAK_ZGOD : "";
  if (miejsceBledu) miejsceBledu.textContent = "";
  if (brak) {
    brak.focus();
    return null;
  }
  return { zgoda_regulamin: true, zgoda_natychmiastowe: true };
}

/**
 * Ekran potwierdzenia kwoty tuż przed przekazaniem do Stripe: cena netto, VAT i kwota brutto.
 * Zwraca `true`, gdy użytkownik zatwierdził kwotę brutto, i `false`, gdy wrócił. Okno modalne (`dialog`)
 * przejmuje fokus, zamyka się klawiszem Esc, a po zamknięciu oddaje fokus przyciskowi, który je otworzył.
 */
function potwierdzKwote({ nazwa, nettoGr, bruttoGr, stawka, powrot }) {
  return new Promise((rozstrzygnij) => {
    const okno = document.createElement("dialog");
    okno.className = "cennik-potwierdzenie";
    okno.setAttribute("aria-labelledby", "potwierdzenie-tytul");
    const wiersz = (etykieta, wartosc, mocny) => {
      const w = document.createElement("div");
      if (mocny) w.className = "cennik-potwierdzenie__suma";
      const dt = document.createElement("dt");
      dt.textContent = etykieta;
      const dd = document.createElement("dd");
      dd.textContent = wartosc;
      w.append(dt, dd);
      return w;
    };
    const tytul = document.createElement("h2");
    tytul.id = "potwierdzenie-tytul";
    tytul.textContent = "Potwierdź kwotę do zapłaty";
    const opis = document.createElement("p");
    opis.className = "tekst-pomocniczy";
    opis.textContent = `${nazwa}. Za chwilę przejdziesz do płatności w Stripe, która pobierze kwotę brutto.${
      stan.kupon && nazwa.startsWith("Plan") ? " Kod rabatowy zostanie uwzględniony w płatności, od kwoty brutto." : ""
    }`;
    const lista = document.createElement("dl");
    lista.className = "cennik-potwierdzenie__kwoty";
    lista.append(
      wiersz("Cena netto", kwota(nettoGr)),
      wiersz(`VAT ${stawka}%`, kwota(bruttoGr - nettoGr)),
      wiersz("Do zapłaty brutto", kwota(bruttoGr), true),
    );
    const zatwierdz = document.createElement("button");
    zatwierdz.type = "button";
    zatwierdz.className = "przycisk przycisk--glowny";
    zatwierdz.textContent = `Zatwierdzam kwotę brutto ${kwota(bruttoGr)}`;
    const wroc = document.createElement("button");
    wroc.type = "button";
    wroc.className = "przycisk przycisk--drugi";
    wroc.textContent = "Wróć";
    const akcje = document.createElement("div");
    akcje.className = "cennik-potwierdzenie__akcje";
    akcje.append(zatwierdz, wroc);
    okno.append(tytul, opis, lista, akcje);
    let wynik = false;
    zatwierdz.addEventListener("click", () => {
      wynik = true;
      okno.close();
    });
    wroc.addEventListener("click", () => okno.close());
    okno.addEventListener("close", () => {
      okno.remove();
      if (powrot) powrot.focus();
      rozstrzygnij(wynik);
    });
    document.body.append(okno);
    okno.showModal();
    zatwierdz.focus();
  });
}

function przejdzDoLogowania() {
  przejdz(adresZNext("/login", window.location.pathname), "/login");
}

// Odpowiedź 401 kończy pracę strony: sesja wygasła, a logowanie wraca tu tym samym adresem.
async function zapytaj(metoda, sciezka, cialo) {
  const wynik = await zadanie(metoda, sciezka, cialo);
  if (wynik.status === 401) {
    przejdzDoLogowania();
    return null;
  }
  return wynik;
}

function zajety(przycisk, wlacz) {
  if (wlacz) {
    przycisk.dataset.tekst = przycisk.textContent;
    przycisk.textContent = przycisk.dataset.zajety || przycisk.textContent;
  } else if (przycisk.dataset.tekst) {
    przycisk.textContent = przycisk.dataset.tekst;
  }
  przycisk.disabled = wlacz;
}

// Tylko adresy https (strony Stripe); inny schemat w odnośniku nie trafia.
function bezpiecznyAdres(adres) {
  try {
    return adres && new URL(adres).protocol === "https:" ? adres : "";
  } catch {
    return "";
  }
}

const przekazane = new Set();

// Powrót „Wstecz” ze Stripe odtwarza stronę z pamięci przeglądarki razem z zablokowanym przyciskiem.
window.addEventListener("pageshow", (zdarzenie) => {
  if (!zdarzenie.persisted) return;
  for (const przycisk of przekazane) zajety(przycisk, false);
  przekazane.clear();
});

// Operacje płatności kończą się przejściem do Stripe (Checkout albo portal rozliczeń).
async function doStripe(przycisk, sciezka, cialo, miejsceBledu) {
  miejsceBledu.textContent = "";
  zajety(przycisk, true);
  const wynik = await zapytaj("POST", sciezka, cialo);
  if (!wynik) return;
  if (wynik.ok && wynik.dane && wynik.dane.url) {
    przekazane.add(przycisk);
    window.location.assign(wynik.dane.url);
    return;
  }
  zajety(przycisk, false);
  miejsceBledu.textContent = wynik.komunikat;
}

// Twój plan

function pokazPlan(subskrypcja) {
  stan.subskrypcja = subskrypcja;
  szukaj("[data-nazwa-planu]").textContent = subskrypcja.nazwa_planu;
  const okresDo = subskrypcja.okres_do;
  szukaj("[data-wiersz-okresu]").hidden = !okresDo;
  szukaj("[data-etykieta-okresu]").textContent = subskrypcja.anuluj_na_koniec ? "Plan kończy się" : "Opłacony do";
  szukaj("[data-okres-do]").textContent = data(okresDo);

  const opis = subskrypcja.stan || {};
  const ramka = szukaj("[data-stan-planu]");
  ramka.hidden = !opis.komunikat;
  ramka.dataset.ton = opis.ton || "informacja";
  szukaj("[data-stan-tytul]").textContent = opis.tytul || "";
  szukaj("[data-stan-komunikat]").textContent = opis.komunikat || "";

  const faktura = subskrypcja.faktura_do_zaplaty;
  const zaplac = szukaj("[data-zaplac]");
  const doZaplaty = faktura && bezpiecznyAdres(faktura.strona_url);
  zaplac.hidden = !doZaplaty;
  if (doZaplaty) {
    zaplac.href = doZaplaty;
    zaplac.target = "_blank";
    zaplac.rel = "noopener";
  }
  szukaj("[data-portal]").hidden = !subskrypcja.ma_konto_stripe;
  szukaj("[data-rezygnacja]").hidden = !subskrypcja.ma_platny_plan || subskrypcja.anuluj_na_koniec;
}

szukaj("[data-portal]").addEventListener("click", (zdarzenie) =>
  doStripe(zdarzenie.currentTarget, `${API}/portal`, undefined, szukaj("[data-blad-planu]")));
szukaj("[data-rezygnacja]").addEventListener("click", (zdarzenie) =>
  doStripe(zdarzenie.currentTarget, `${API}/cancellation`, undefined, szukaj("[data-blad-planu]")));

// Wykorzystanie dostępu i doładowanie

const OPIS_DOSTEPU = {
  w_porzadku: "Dostęp w tym okresie wystarcza.",
  konczy_sie: "Dostęp w tym okresie się kończy.",
  wyczerpany: "Dostęp w tym okresie się wyczerpał.",
};

// Plan bez asystenta Nexus nie ma zakresu pracy agenta: zamiast paska strona mówi, gdzie asystent jest.
function opisBezAsystenta() {
  const lista = stan.cennik ? wymien(planyZAsystentem(stan.cennik)) : "";
  return lista
    ? `Twój plan nie obejmuje asystenta Nexus. Asystent jest w planach ${lista}.`
    : "Twój plan nie obejmuje asystenta Nexus.";
}

function pokazDostep(kredyty) {
  const zAsystentem = (stan.subskrypcja.uslugi || []).includes(USLUGA_AGENT);
  const bezAsystenta = szukaj("[data-bez-asystenta]");
  bezAsystenta.hidden = zAsystentem;
  bezAsystenta.textContent = zAsystentem ? "" : opisBezAsystenta();
  szukaj("[data-wykorzystanie]").hidden = !zAsystentem;

  const procent = Math.round(Math.min(1, Math.max(0, kredyty.zuzycie)) * 100);
  const pasek = szukaj("[data-pasek]");
  pasek.setAttribute("aria-valuenow", String(procent));
  pasek.setAttribute("aria-valuetext", `Wykorzystano ${procent}%`);
  pasek.dataset.stan = kredyty.stan;
  szukaj("[data-pasek-wypelnienie]").style.width = `${procent}%`;
  szukaj("[data-stan-dostepu]").textContent = OPIS_DOSTEPU[kredyty.stan];

  const doladowanie = kredyty.doladowanie || {};
  const sekcja = szukaj("[data-doladowanie]");
  sekcja.hidden = !doladowanie.sprzedaz || !doladowanie.dostepne;
  const kwoty = szukaj("[data-kwoty]");
  kwoty.replaceChildren(...(doladowanie.kwoty_szybkie_gr || []).map((grosze) => {
    const przycisk = document.createElement("button");
    przycisk.type = "button";
    przycisk.className = "przycisk przycisk--drugi przycisk--maly";
    przycisk.textContent = `${kwota(grosze)} + VAT`;
    przycisk.dataset.zajety = "Otwieram…";
    przycisk.addEventListener("click", async () => {
      const miejsceBledu = szukaj("[data-blad-doladowania]");
      const zgody = zgodyZakupu(miejsceBledu);
      if (!zgody) return;
      const kwoty = stan.cennik.doladowania_gr || [];
      const bruttoGr = (stan.cennik.doladowania_brutto_gr || [])[kwoty.indexOf(grosze)];
      if (bruttoGr === undefined) {
        miejsceBledu.textContent = "Nie udało się ustalić kwoty brutto. Odśwież stronę i spróbuj ponownie.";
        return;
      }
      const zatwierdzono = await potwierdzKwote({
        nazwa: "Przedłużenie dostępu",
        nettoGr: grosze,
        bruttoGr,
        stawka: stan.cennik.stawka_vat,
        powrot: przycisk,
      });
      if (!zatwierdzono) return;
      doStripe(
        przycisk,
        `${API}/top-up/checkout`,
        { kwota_gr: grosze, ...zgody, zgoda_kwota_brutto: true, kwota_brutto_gr: bruttoGr },
        miejsceBledu,
      );
    });
    return przycisk;
  }));
}

// Zmiana planu: wspólny cennik (pricing.js) z przyciskami zakupu przy każdym planie.

const planObecny = (plan, okres) =>
  stan.subskrypcja.plan === plan.kod && (plan.bezplatny || stan.subskrypcja.okres === okres);

function przyciskPlanu(plan, okres) {
  if (planObecny(plan, okres)) {
    const znacznik = document.createElement("span");
    znacznik.className = "stan stan--dostepny";
    znacznik.textContent = "Obecny plan";
    return znacznik;
  }
  if (plan.bezplatny || !plan.do_kupienia || !plan.do_kupienia[okres] || !stan.cennik.sprzedaz_aktywna) return null;
  const przycisk = document.createElement("button");
  przycisk.type = "button";
  przycisk.className = "przycisk przycisk--glowny przycisk--maly";
  przycisk.textContent = stan.subskrypcja.ma_platny_plan ? `Przejdź na ${plan.nazwa}` : `Wybierz ${plan.nazwa}`;
  przycisk.dataset.zajety = "Otwieram…";
  przycisk.addEventListener("click", () => wybierzPlan(plan, okres, przycisk));
  return przycisk;
}

function pokazPlany() {
  if (stan.kontroler) {
    stan.kontroler.ustaw(stan.cennik);
    return;
  }
  const korzen = szukaj("[data-cennik]");
  if (WYBOR_PLANU) {
    // Plan i okres wybrane przy rejestracji (`/account/plans?plan=…&okres=…`): okres od razu zaznaczony.
    const okres = korzen.querySelector(`input[name=okres][value=${WYBOR_OKRESU}]`);
    if (okres) okres.checked = true;
  }
  stan.kontroler = zamontujCennik(korzen, {
    cennik: stan.cennik,
    akcja: przyciskPlanu,
    obecny: planObecny,
    wybrany: (plan) => WYBOR_PLANU !== "" && plan.kod === WYBOR_PLANU,
  });
  // Podświetlony plan wybrany przy rejestracji jest od razu w polu widzenia.
  const wybrany = korzen.querySelector("[data-wybrany]");
  if (wybrany) wybrany.scrollIntoView({ block: "center" });
}

async function wybierzPlan(plan, okres, przycisk) {
  const miejsceBledu = szukaj("[data-blad-zakupu]");
  const zgody = zgodyZakupu(miejsceBledu);
  if (!zgody) return;
  const nettoGr = okres === "rok" ? plan.cena_rok_gr : plan.cena_miesiac_gr;
  const bruttoGr = okres === "rok" ? plan.cena_rok_brutto_gr : plan.cena_miesiac_brutto_gr;
  const zatwierdzono = await potwierdzKwote({
    nazwa: `Plan ${plan.nazwa}, rozliczenie ${okres === "rok" ? "roczne" : "miesięczne"}`,
    nettoGr,
    bruttoGr,
    stawka: plan.stawka_vat,
    powrot: przycisk,
  });
  if (!zatwierdzono) return;
  await doStripe(
    przycisk,
    `${API}/checkout`,
    { plan: plan.kod, okres, kupon: stan.kupon, ...zgody, zgoda_kwota_brutto: true, kwota_brutto_gr: bruttoGr },
    miejsceBledu,
  );
}

podlaczFormularz(szukaj("#kupon-formularz"), async (dane) => {
  const kod = (dane.kod || "").trim();
  stan.kupon = "";
  if (!kod) return { blad: "Wpisz kod rabatowy." };
  const wynik = await zapytaj("POST", `${API}/coupon`, { kod });
  if (!wynik) return { dalej: true };
  if (!wynik.ok) return { blad: wynik.komunikat };
  stan.kupon = wynik.dane.kod;
  const rabat = wynik.dane.rabat_procent
    ? `${wynik.dane.rabat_procent}%`
    : kwota(wynik.dane.rabat_gr || 0);
  return { sukces: `Kod przyjęty: rabat ${rabat} przy zakupie planu.` };
});

// Faktury

async function wczytajFaktury(odswiez) {
  const ladowanie = szukaj("[data-faktury-ladowanie]");
  const lista = szukaj("[data-faktury-lista]");
  ladowanie.hidden = false;
  const wynik = await zapytaj("GET", `${API}/invoices${odswiez ? "?odswiez=1" : ""}`);
  if (!wynik) return;
  ladowanie.hidden = true;
  if (!wynik.ok) {
    szukaj("[data-faktury-blad]").textContent = wynik.komunikat;
    return;
  }
  szukaj("[data-faktury-pusto]").hidden = wynik.dane.length > 0;
  lista.hidden = wynik.dane.length === 0;
  lista.replaceChildren(...wynik.dane.map((faktura) => {
    const wiersz = document.createElement("li");
    wiersz.className = "wiersz";
    const tekst = document.createElement("div");
    tekst.className = "wiersz__opis wiersz__opis--kolumna";
    const numer = document.createElement("strong");
    numer.textContent = faktura.numer || "Faktura";
    const szczegoly = document.createElement("span");
    const status = faktura.status === "paid" ? "opłacona" : faktura.status === "open" ? "do zapłaty" : faktura.status;
    szczegoly.textContent = `${data(faktura.wystawiona_at)} · ${kwota(faktura.kwota_gr)} · ${status}`;
    tekst.append(numer, szczegoly);
    wiersz.append(tekst);
    const adres = bezpiecznyAdres(faktura.pdf_url) || bezpiecznyAdres(faktura.strona_url);
    if (adres) {
      const odnosnik = document.createElement("a");
      odnosnik.className = "przycisk przycisk--drugi przycisk--maly";
      odnosnik.href = adres;
      odnosnik.target = "_blank";
      odnosnik.rel = "noopener";
      odnosnik.textContent = adres === faktura.pdf_url ? "Pobierz PDF" : "Zobacz";
      odnosnik.setAttribute("aria-label", `${odnosnik.textContent}: ${numer.textContent}`);
      wiersz.append(odnosnik);
    }
    return wiersz;
  }));
}

// Powrót ze Stripe: zakup kończy webhook, ale stan uzgadniamy od razu.

async function obsluzPowrot() {
  const parametry = new URLSearchParams(window.location.search);
  const zakup = parametry.get("zakup");
  const sesja = parametry.get("sesja");
  const powrot = parametry.get("powrot");
  if (!zakup && !powrot) return false;
  history.replaceState(null, "", EKRAN);
  if (zakup === "anulowany") {
    szukaj("[data-blad-powrotu]").textContent = "Płatność została przerwana. Plan się nie zmienił.";
    return false;
  }
  if (zakup === "udany" && sesja) {
    const wynik = await zapytaj("POST", `${API}/return`, { sesja });
    if (!wynik) return true;
    if (wynik.ok) szukaj("[data-wynik-powrotu]").textContent = `Dziękujemy. Twój plan: ${wynik.dane.nazwa_planu}.`;
    else szukaj("[data-blad-powrotu]").textContent = wynik.komunikat;
  }
  return true;
}

// Wczytanie strony

async function wczytajPlan() {
  const [subskrypcja, kredyty] = await Promise.all([
    zapytaj("GET", `${API}/subscription`),
    zapytaj("GET", `${API}/credits`),
  ]);
  if (!subskrypcja || !kredyty) return false;
  if (!subskrypcja.ok || !kredyty.ok) {
    szukaj("[data-komunikat-wczytania]").textContent = subskrypcja.ok ? kredyty.komunikat : subskrypcja.komunikat;
    return false;
  }
  pokazPlan(subskrypcja.dane);
  pokazDostep(kredyty.dane);
  if (stan.cennik) pokazPlany();
  return true;
}

async function wczytajStrone() {
  const ladowanie = szukaj("[data-ladowanie]");
  const panel = szukaj("[data-panel]");
  const blad = szukaj("[data-blad-wczytania]");
  blad.hidden = true;
  panel.hidden = true;
  ladowanie.hidden = false;
  const odswiezFaktury = await obsluzPowrot();
  const plany = await zapytaj("GET", `${API}/plans`);
  if (!plany) return;
  if (!plany.ok) {
    ladowanie.hidden = true;
    szukaj("[data-komunikat-wczytania]").textContent = plany.komunikat;
    blad.hidden = false;
    szukaj("[data-ponow]").focus();
    return;
  }
  stan.cennik = plany.dane;
  if (plany.dane.waluta) {
    formatPln = formatKwoty(plany.dane.waluta);
  }
  const gotowe = await wczytajPlan();
  ladowanie.hidden = true;
  if (!gotowe) {
    blad.hidden = false;
    szukaj("[data-ponow]").focus();
    return;
  }
  panel.hidden = false;
  await wczytajFaktury(odswiezFaktury);
}

szukaj("[data-ponow]").addEventListener("click", wczytajStrone);
wczytajStrone();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
