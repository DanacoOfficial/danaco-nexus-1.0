import { zadanie } from "./api.js";

const ADRES_WYKAZU = "nexus-one/wydania.json";
const NAZWY_SYSTEMOW = { windows: "Windows", debian: "Debian i Ubuntu", fedora: "Fedora i RHEL", archiwum: "Linux" };
const FORMAT_DATY = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric" });

const formatRozmiaru = (bajty) => {
  const megabajty = bajty / (1024 * 1024);
  return `${megabajty.toLocaleString("pl-PL", { maximumFractionDigits: megabajty >= 100 ? 0 : 1 })} MB`;
};

const wykryjSystem = () => {
  const opis = `${navigator.userAgent} ${navigator.platform || ""}`;
  if (/Android/i.test(opis)) return null;
  if (/Win/i.test(opis)) return "windows";
  if (/Linux|X11/i.test(opis)) return /Fedora|Red Hat|CentOS/i.test(opis) ? "fedora" : "debian";
  return null;
};

const wczytajWykaz = async () => {
  try {
    const odpowiedz = await fetch(ADRES_WYKAZU, { headers: { Accept: "application/json" } });
    if (!odpowiedz.ok) return [];
    const dane = await odpowiedz.json();
    return Array.isArray(dane.wersje) ? dane.wersje : [];
  } catch {
    return [];
  }
};

const znajdzPlik = (wersje, rodzaj) => {
  for (const wersja of wersje) {
    const plik = (wersja.pliki || []).find((p) => p.rodzaj === rodzaj);
    if (plik) return { wersja, plik };
  }
  return null;
};

const ustawMenu = () => {
  const menu = document.querySelector("[data-menu]");
  const nawigacja = document.getElementById("nawigacja");
  const przelacz = (otwarte) => {
    menu.setAttribute("aria-expanded", String(otwarte));
    nawigacja.classList.toggle("otwarta", otwarte);
  };
  menu.addEventListener("click", () => przelacz(menu.getAttribute("aria-expanded") !== "true"));
  nawigacja.addEventListener("click", (e) => { if (e.target.closest("a")) przelacz(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nawigacja.classList.contains("otwarta")) { przelacz(false); menu.focus(); }
  });
};

const pokazStanKonta = () => {
  zadanie("GET", "/api/konto/sesja").then((wynik) => {
    if (!wynik.ok || !wynik.dane || !wynik.dane.konto) return;
    document.querySelectorAll("[data-gosc]").forEach((el) => { el.hidden = true; });
    document.querySelectorAll("[data-zalogowany]").forEach((el) => { el.hidden = false; });
  });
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
    const znaleziony = znajdzPlik(wersje, panel.dataset.wymaga);
    if (!znaleziony) return;
    dostepne[panel.dataset.panel] = znaleziony;
    const alternatywa = panel.dataset.panel === "windows" ? znajdzPlik(wersje, "instalator") : null;
    wypelnijPanel(panel, znaleziony, alternatywa);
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
  ustawMenu();
  pokazStanKonta();
  podlaczKopiowanie();
  const system = wykryjSystem();
  ustawKarty(system || "windows");
  const wersje = await wczytajWykaz();
  const dostepne = ustawPanele(wersje);
  ustawPrzyciskGlowny(dostepne, system);
  rysujWersje(wersje);
})();
