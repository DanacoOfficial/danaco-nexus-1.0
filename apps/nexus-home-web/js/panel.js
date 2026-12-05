// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/panel.js
// Responsibility:   Implements panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { zadanie, przejdz, adresZNext } from "./api.js";
import { podlaczFormularz, podlaczPokazywanieHasla } from "./form.js";
import { wczytajAplikacje } from "./panel-apps.js";
import { zamontuj as zamontujRodzine } from "../components/panel-family/panel-family.js";
import { zamontuj as zamontujOrganizacje } from "../components/panel-organization/panel-organization.js";
import { zamontuj as zamontujDaneSync } from "../components/panel-data-sync/panel-data-sync.js";
import { zamontuj as zamontujDrugiSkladnik } from "../components/panel-second-factor/panel-second-factor.js";
import { zamontuj as zamontujKluczeDostepu } from "../components/panel-access-keys/panel-access-keys.js";
import { zamontuj as zamontujSesje } from "../components/panel-sessions/panel-sessions.js";
import { zamontuj as zamontujPolaczenia } from "../components/panel-connections/panel-connections.js";
import { zamontuj as zamontujDziennik } from "../components/panel-log/panel-log.js";
import { zamontuj as zamontujSaml } from "../components/panel-saml/panel-saml.js";

const szukaj = (selektor) => document.querySelector(selektor);
const ladowanie = szukaj("[data-ladowanie]");
const panel = szukaj("[data-panel]");
const blad = szukaj("[data-blad-wczytania]");
const przyciskiWylogowania = document.querySelectorAll("[data-wyloguj]");

const formatCzasu = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeStyle: "short" });
const formatDaty = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long" });

const przejdzDoLogowania = () => przejdz(adresZNext("/login", "/account"), "/login");

function pokazKonto(konto) {
  szukaj("[data-email]").textContent = konto.email;
  szukaj("[data-pole-email]").value = konto.email;
  szukaj("#p-imie").value = konto.name || "";
  szukaj("#p-firma").value = konto.company || "";
  szukaj("#p-nip").value = konto.nip || "";
  szukaj("#p-adres").value = konto.adres_linia || "";
  szukaj("#p-kod").value = konto.adres_kod_pocztowy || "";
  szukaj("#p-miasto").value = konto.adres_miasto || "";
  szukaj("[data-plan]").textContent = konto.nazwa_planu;
  szukaj("[data-zalozone]").textContent = formatDaty.format(new Date(konto.created_at));
  szukaj("[data-adres-niepotwierdzony]").hidden = konto.email_confirmed;
  szukaj("[data-haslo-poczatkowe]").hidden = !konto.haslo_do_zmiany;
}

// 401 oznacza wygasłą sesję albo błędne obecne hasło; o tym, które z nich, rozstrzyga stan sesji.
async function komunikatKonta(wynik) {
  if (wynik.status === 401) {
    const sesja = await zadanie("GET", "/api/account/session");
    if (sesja.ok && !sesja.dane.konto) {
      przejdzDoLogowania();
      return "";
    }
  }
  return wynik.komunikat;
}

// Lista zalogowanych aplikacji

const lista = szukaj("[data-urzadzenia-lista]");
const stanListy = {
  ladowanie: szukaj("[data-urzadzenia-ladowanie]"),
  blad: szukaj("[data-urzadzenia-blad]"),
  pusto: szukaj("[data-urzadzenia-pusto]"),
};
const sukcesListy = szukaj("[data-urzadzenia-sukces]");
const bladAkcji = szukaj("[data-urzadzenia-blad-akcji]");

function pokazStanListy(stan) {
  stanListy.ladowanie.hidden = stan !== "ladowanie";
  stanListy.blad.hidden = stan !== "blad";
  stanListy.pusto.hidden = stan !== "pusto";
  lista.hidden = stan !== "lista";
}

function wierszUrzadzenia(urzadzenie) {
  const wiersz = document.createElement("li");
  wiersz.className = "wiersz";
  const opis = document.createElement("div");
  opis.className = "wiersz__opis wiersz__opis--kolumna";
  const nazwa = document.createElement("strong");
  nazwa.textContent = urzadzenie.name;
  const szczegoly = document.createElement("span");
  szczegoly.textContent = `Ostatnio używana: ${formatCzasu.format(new Date(urzadzenie.last_used_at))}`;
  opis.append(nazwa, szczegoly);
  const przycisk = document.createElement("button");
  przycisk.type = "button";
  przycisk.className = "przycisk przycisk--drugi przycisk--maly";
  przycisk.textContent = "Wyloguj";
  przycisk.setAttribute("aria-label", `Wyloguj aplikację ${urzadzenie.name}`);
  przycisk.addEventListener("click", () => wylogujAplikacje(urzadzenie, przycisk));
  wiersz.append(opis, przycisk);
  return wiersz;
}

async function wczytajUrzadzenia() {
  pokazStanListy("ladowanie");
  const wynik = await zadanie("GET", "/api/account/devices");
  if (wynik.status === 401) return przejdzDoLogowania();
  if (!wynik.ok) {
    szukaj("[data-urzadzenia-komunikat]").textContent = wynik.komunikat;
    return pokazStanListy("blad");
  }
  lista.replaceChildren(...wynik.dane.map(wierszUrzadzenia));
  return pokazStanListy(wynik.dane.length ? "lista" : "pusto");
}

async function wylogujAplikacje(urzadzenie, przycisk) {
  sukcesListy.textContent = "";
  bladAkcji.textContent = "";
  przycisk.disabled = true;
  const wynik = await zadanie("DELETE", `/api/account/devices/${encodeURIComponent(urzadzenie.id)}`);
  if (wynik.status === 401) return przejdzDoLogowania();
  if (!wynik.ok && wynik.status !== 404) {
    przycisk.disabled = false;
    bladAkcji.textContent = wynik.komunikat;
    return undefined;
  }
  sukcesListy.textContent = `Aplikacja ${urzadzenie.name} została wylogowana.`;
  szukaj("#urzadzenia-tytul").focus();
  return wczytajUrzadzenia();
}

szukaj("[data-urzadzenia-ponow]").addEventListener("click", wczytajUrzadzenia);

// Wylogowanie

przyciskiWylogowania.forEach((przycisk) => przycisk.addEventListener("click", async () => {
  const tekst = przycisk.textContent;
  const bladWylogowania = szukaj("[data-blad-wylogowania]");
  bladWylogowania.textContent = "";
  przyciskiWylogowania.forEach((p) => { p.disabled = true; });
  przycisk.textContent = przycisk.dataset.zajety;
  const wynik = await zadanie("POST", "/api/account/logout");
  if (wynik.ok) return przejdz("/", "/");
  przyciskiWylogowania.forEach((p) => { p.disabled = false; });
  przycisk.textContent = tekst;
  bladWylogowania.textContent = wynik.komunikat;
  return undefined;
}));

// Formularze

podlaczPokazywanieHasla(panel);

podlaczFormularz(szukaj("#profil-formularz"), async (dane) => {
  const wynik = await zadanie("PATCH", "/api/account/profile", {
    name: dane.name,
    company: dane.company,
    nip: dane.nip,
    adres_linia: dane.adres_linia,
    adres_kod_pocztowy: dane.adres_kod_pocztowy,
    adres_miasto: dane.adres_miasto,
  });
  if (!wynik.ok) return { blad: await komunikatKonta(wynik) };
  pokazKonto(wynik.dane);
  return { sukces: "Zapisano zmiany." };
});

const formularzHasla = szukaj("#haslo-formularz");
const poprawkaFormularzaHasla = podlaczFormularz(formularzHasla, async (dane) => {
  const wynik = await zadanie("POST", "/api/account/password", {
    current_password: dane.obecne,
    new_password: dane.nowe,
    wyloguj_wszedzie: dane.wszedzie,
  });
  if (!wynik.ok) return { blad: await komunikatKonta(wynik) };
  if (dane.wszedzie) {
    przejdzDoLogowania();
    return { dalej: true };
  }
  poprawkaFormularzaHasla.wyczysc();
  return { sukces: "Hasło zostało zmienione." };
});

// Zmiana adresu e-mail

const formularzAdresu = szukaj("#adres-formularz");
const poprawkaFormularzaAdresu = podlaczFormularz(formularzAdresu, async (dane) => {
  const wynik = await zadanie("POST", "/api/account/change-address", {
    nowy_email: dane.nowy_email,
    password: dane.haslo,
  });
  if (!wynik.ok) return { blad: await komunikatKonta(wynik) };
  poprawkaFormularzaAdresu.wyczysc();
  return {
    sukces: `Wysłaliśmy odsyłacz na adres ${wynik.dane.nowy_email}. Adres konta zmieni się po jego potwierdzeniu.`,
  };
});

// Pobranie danych konta (RODO art. 20)

szukaj("[data-eksport]").addEventListener("click", () => window.location.assign("/api/account/export"));

// Potwierdzenie adresu

const przyciskPotwierdzenia = szukaj("[data-wyslij-potwierdzenie]");
przyciskPotwierdzenia.addEventListener("click", async () => {
  const sukces = szukaj("[data-potwierdzenie-sukces]");
  const bladPotwierdzenia = szukaj("[data-potwierdzenie-blad]");
  sukces.textContent = "";
  bladPotwierdzenia.textContent = "";
  przyciskPotwierdzenia.disabled = true;
  const wynik = await zadanie("POST", "/api/account/confirmation");
  przyciskPotwierdzenia.disabled = false;
  if (wynik.status === 409) {
    szukaj("[data-adres-niepotwierdzony]").hidden = true;
    sukces.textContent = "Adres jest już potwierdzony.";
    return;
  }
  if (!wynik.ok) {
    bladPotwierdzenia.textContent = await komunikatKonta(wynik);
    return;
  }
  sukces.textContent = `Wysłaliśmy odsyłacz na adres ${szukaj("[data-pole-email]").value}.`;
});

// Usunięcie konta

podlaczFormularz(szukaj("#usuniecie-formularz"), async (dane) => {
  const wynik = await zadanie("DELETE", "/api/account", { password: dane.haslo, potwierdzenie: dane.potwierdzenie });
  if (!wynik.ok) return { blad: await komunikatKonta(wynik) };
  przejdz("/", "/");
  return { dalej: true };
});

// Komponenty sekcji Rodzina, Organizacja i Synchronizacja

let komponentyZamontowane = false;

function zamontujKomponenty(kontoId) {
  if (komponentyZamontowane) return;
  komponentyZamontowane = true;
  const kontekst = { kontoId, wylogowano: przejdzDoLogowania };
  for (const [nazwa, zamontuj] of Object.entries({
    "panel-family": zamontujRodzine,
    "panel-organization": zamontujOrganizacje,
    "panel-data-sync": zamontujDaneSync,
    "panel-second-factor": zamontujDrugiSkladnik,
    "panel-access-keys": zamontujKluczeDostepu,
    "panel-sessions": zamontujSesje,
    "panel-connections": zamontujPolaczenia,
    "panel-log": zamontujDziennik,
    "panel-saml": zamontujSaml,
  })) {
    zamontuj(szukaj(`[data-komponent="${nazwa}"]`), kontekst).odswiez();
  }
}

// Wczytanie panelu

async function wczytajPanel() {
  blad.hidden = true;
  panel.hidden = true;
  ladowanie.hidden = false;
  const wynik = await zadanie("GET", "/api/account/me");
  if (wynik.status === 401) return przejdzDoLogowania();
  ladowanie.hidden = true;
  if (!wynik.ok) {
    szukaj("[data-komunikat-wczytania]").textContent = wynik.komunikat;
    blad.hidden = false;
    return szukaj("[data-ponow]").focus();
  }
  pokazKonto(wynik.dane);
  panel.hidden = false;
  przyciskiWylogowania[0].hidden = false;
  wczytajAplikacje();
  zamontujKomponenty(wynik.dane.id);
  return wczytajUrzadzenia();
}

// Aplikacje (Nexus: „Zmień plan”, „Dokup dostęp”) kierują na panel z sekcją planu — plan i płatności
// mają własną stronę.
if (window.location.hash === "#plan") {
  window.location.replace("/account/plans");
} else {
  szukaj("[data-ponow]").addEventListener("click", wczytajPanel);
  wczytajPanel();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
