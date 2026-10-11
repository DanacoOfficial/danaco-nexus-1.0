import { zadanie } from "./api.js";

const ADRES_APLIKACJI = "/api/konto/aplikacje";

// Strony produktów w Home; stan i wejście zawsze pochodzą z konfiguracji etapu, odsyłacz do strony jest stały.
const STRONY_PRODUKTOW = { "nexus-mail": "/nexus-mail" };

const szukaj = (selektor) => document.querySelector(selektor);

// Tylko adresy https, na wypadek błędu konfiguracji po stronie zaplecza.
function bezpiecznyAdres(adres) {
  try {
    return adres && new URL(adres).protocol === "https:" ? adres : "";
  } catch {
    return "";
  }
}

function wierszAplikacji(aplikacja) {
  const wiersz = document.createElement("li");
  wiersz.className = "wiersz";
  const opis = document.createElement("div");
  opis.className = "wiersz__opis";
  const nazwa = document.createElement("strong");
  nazwa.textContent = aplikacja.nazwa;
  const stan = document.createElement("span");
  const adres = aplikacja.dostepna ? bezpiecznyAdres(aplikacja.adres) : "";
  stan.className = adres ? "stan stan--dostepny" : "stan stan--przygotowanie";
  stan.textContent = adres ? "Dostępna" : "W przygotowaniu";
  opis.append(nazwa, stan);
  wiersz.append(opis);
  if (adres) {
    const odnosnik = document.createElement("a");
    odnosnik.className = "przycisk przycisk--glowny przycisk--maly";
    odnosnik.href = adres;
    odnosnik.textContent = `Otwórz ${aplikacja.nazwa}`;
    wiersz.append(odnosnik);
  }
  const strona = STRONY_PRODUKTOW[aplikacja.kod];
  if (strona) {
    const odnosnikStrony = document.createElement("a");
    odnosnikStrony.className = "przycisk przycisk--drugi przycisk--maly";
    odnosnikStrony.href = strona;
    odnosnikStrony.textContent = `Strona produktu ${aplikacja.nazwa}`;
    wiersz.append(odnosnikStrony);
  }
  return wiersz;
}

/** Sekcja „Aplikacje” panelu: stan i wejścia z konfiguracji etapu (`GET /api/konto/aplikacje`). */
export async function wczytajAplikacje() {
  const ladowanie = szukaj("[data-aplikacje-ladowanie]");
  const blad = szukaj("[data-aplikacje-blad]");
  const lista = szukaj("[data-aplikacje-lista]");
  blad.hidden = true;
  lista.hidden = true;
  ladowanie.hidden = false;
  const wynik = await zadanie("GET", ADRES_APLIKACJI);
  ladowanie.hidden = true;
  if (!wynik.ok) {
    szukaj("[data-aplikacje-komunikat]").textContent = wynik.komunikat;
    blad.hidden = false;
    return;
  }
  lista.replaceChildren(...wynik.dane.map(wierszAplikacji));
  lista.hidden = false;
}

szukaj("[data-aplikacje-ponow]").addEventListener("click", wczytajAplikacje);
