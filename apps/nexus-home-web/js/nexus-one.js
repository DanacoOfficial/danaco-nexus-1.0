// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/js/nexus-one.js
// Responsibility:   Implements nexus-one.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { podlaczMenu, pokazStanKonta } from "./menu-session.js";
import { wczytajWykaz } from "./nexus-one-index.js";

// Pierwsze wydanie: Windows x64 i Android; pozostałe systemy są „wkrótce” bez odnośników.
const NAZWY_SYSTEMOW = { windows: "Windows", android: "Android" };
const FORMAT_DATY = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric" });

const formatRozmiaru = (bajty) => {
  const megabajty = bajty / (1024 * 1024);
  return `${megabajty.toLocaleString("pl-PL", { maximumFractionDigits: megabajty >= 100 ? 0 : 1 })} MB`;
};

const wykryjSystem = () => {
  const opis = `${navigator.userAgent} ${navigator.platform || ""}`;
  if (/Android/i.test(opis)) return "android";
  if (/Win/i.test(opis)) return "windows";
  return null;
};

const znajdzPlik = (wersje, rodzaj) => {
  for (const wersja of wersje) {
    const plik = (wersja.pliki || []).find((p) => p.rodzaj === rodzaj);
    if (plik) return { wersja, plik };
  }
  return null;
};

const ustawKarty = (domyslny) => {
  const karty = [...document.querySelectorAll("[data-system]")];
  const wybierz = (system, ustawFokus) => {
    for (const karta of karty) {
      const aktywna = karta.dataset.system === system;
      karta.setAttribute("aria-selected", String(aktywna));
      karta.tabIndex = aktywna ? 0 : -1;
      document.getElementById(karta.getAttribute("aria-controls")).hidden = !aktywna;
      if (aktywna && ustawFokus) karta.focus();
    }
  };
  karty.forEach((karta, i) => {
    karta.addEventListener("click", () => wybierz(karta.dataset.system, false));
    karta.addEventListener("keydown", (e) => {
      const krok = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        wybierz(karty[e.key === "Home" ? 0 : karty.length - 1].dataset.system, true);
      } else if (krok) {
        e.preventDefault();
        wybierz(karty[(i + krok + karty.length) % karty.length].dataset.system, true);
      }
    });
  });
  wybierz(domyslny, false);
};

const wypelnijPanel = (panel, znaleziony, alternatywa) => {
  const { wersja, plik } = znaleziony;
  panel.querySelectorAll("[data-gdy-niedostepny]").forEach((el) => { el.hidden = true; });
  panel.querySelectorAll("[data-gdy-dostepny]").forEach((el) => { el.hidden = false; });
  panel.querySelectorAll("[data-wersja]").forEach((el) => { el.textContent = wersja.wersja; });
  panel.querySelectorAll("[data-rozmiar]").forEach((el) => { el.textContent = formatRozmiaru(plik.rozmiar); });
  panel.querySelectorAll("[data-suma]").forEach((el) => { el.textContent = plik.sha256; });
  panel.querySelectorAll("[data-pobierz]").forEach((el) => {
    if (el.dataset.pobierz === plik.rodzaj) el.href = plik.adres;
  });
  if (alternatywa) {
    const miejsce = panel.querySelector("[data-alternatywa]");
    miejsce.hidden = false;
    miejsce.querySelector("[data-pobierz]").href = alternatywa.plik.adres;
    miejsce.querySelector("[data-suma-alternatywy]").textContent = alternatywa.plik.sha256;
  }
};

const ustawPanele = (wersje) => {
  const dostepne = {};
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    const android = panel.dataset.panel === "android";
    // Android: plik APK i/albo odnośnik do sklepu Google Play (wpis `sklep` w wykazie niesie adres https).
    const sklepWykazu = android ? znajdzPlik(wersje, "sklep") : null;
    const sklep = sklepWykazu && /^https:\/\//.test(sklepWykazu.plik.adres) ? sklepWykazu : null;
    const znaleziony = znajdzPlik(wersje, panel.dataset.wymaga) || sklep;
    if (!znaleziony) return;
    dostepne[panel.dataset.panel] = znaleziony;
    const alternatywa = panel.dataset.panel === "windows" ? znajdzPlik(wersje, "instalator") : null;
    wypelnijPanel(panel, znaleziony, alternatywa);
    if (android) {
      const bezApk = znaleziony.plik.rodzaj !== "apk";
      panel.querySelector("[data-apk]").hidden = bezApk;
      panel.querySelector(".nexus-one-dane").hidden = bezApk;
      const miejsceSklepu = panel.querySelector("[data-sklep]");
      if (sklep) {
        miejsceSklepu.hidden = false;
        miejsceSklepu.querySelector("a").href = sklep.plik.adres;
      }
    }
  });
  return dostepne;
};

const ustawPrzyciskGlowny = (dostepne, system) => {
  const przycisk = document.querySelector("[data-pobierz-glowny]");
  const stan = document.querySelector("[data-stan-glowny]");
  const klucz = system && dostepne[system] ? system : null;
  if (!Object.keys(dostepne).length) return;
  if (klucz) {
    przycisk.hidden = false;
    // Plik albo (Android bez APK) sklep Google Play; adres z wykazu, nie kotwica zastępcza.
    przycisk.href = dostepne[klucz].plik.adres;
    przycisk.querySelector("[data-pobierz-glowny-tekst]").textContent = `Pobierz dla systemu ${NAZWY_SYSTEMOW[klucz]}`;
    stan.textContent = `Wersja ${dostepne[klucz].wersja.wersja}. Instrukcja instalacji jest poniżej.`;
  } else {
    stan.textContent = "Wybierz swój system poniżej, żeby pobrać Nexus One i zobaczyć instrukcję instalacji.";
  }
};

const rysujWersje = (wersje) => {
  const lista = document.querySelector("[data-lista-wersji]");
  const pusto = document.querySelector("[data-gdy-brak-wersji]");
  if (!wersje.length) return;
  pusto.hidden = true;
  for (const wersja of wersje) {
    const element = document.createElement("li");
    element.className = "nexus-one-wersja";
    const naglowek = document.createElement("div");
    const tytul = document.createElement("h3");
    tytul.textContent = wersja.wersja;
    const czas = document.createElement("time");
    czas.dateTime = wersja.data;
    czas.textContent = FORMAT_DATY.format(new Date(`${wersja.data}T12:00:00Z`));
    naglowek.append(tytul, czas);
    const zmiany = document.createElement("ul");
    for (const zmiana of wersja.zmiany && wersja.zmiany.length ? wersja.zmiany : ["Opis zmian nie jest jeszcze dostępny."]) {
      const punkt = document.createElement("li");
      punkt.textContent = zmiana;
      zmiany.append(punkt);
    }
    element.append(naglowek, zmiany);
    lista.append(element);
  }
};

const podlaczKopiowanie = () => {
  if (!navigator.clipboard || !navigator.clipboard.writeText) return;
  document.querySelectorAll("[data-kopiuj]").forEach((przycisk) => {
    przycisk.hidden = false;
    const podpis = przycisk.querySelector("span");
    const tekst = podpis.textContent;
    przycisk.addEventListener("click", async () => {
      const polecenie = przycisk.parentElement.querySelector("code").textContent;
      try {
        await navigator.clipboard.writeText(polecenie);
        podpis.textContent = "Skopiowano";
      } catch {
        podpis.textContent = "Nie udało się skopiować";
      }
      setTimeout(() => { podpis.textContent = tekst; }, 2000);
    });
  });
};

(async () => {
  podlaczMenu();
  pokazStanKonta();
  podlaczKopiowanie();
  const system = wykryjSystem();
  ustawKarty(system || "windows");
  const wersje = await wczytajWykaz();
  const dostepne = ustawPanele(wersje);
  ustawPrzyciskGlowny(dostepne, system);
  rysujWersje(wersje);
})();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
