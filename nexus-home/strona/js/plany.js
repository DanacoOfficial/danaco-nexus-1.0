import { zadanie, przejdz, adresZNext } from "./api.js";
import { podlaczFormularz } from "./formularz.js";

const szukaj = (selektor) => document.querySelector(selektor);
const API = "/api/konto/platnosci";
const EKRAN = "/konto/plany";
const USLUGA_AGENT = "agent";

const formatDaty = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long" });
let formatKwoty = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" });
const kwota = (grosze) => formatKwoty.format(grosze / 100);
const data = (iso) => (iso ? formatDaty.format(new Date(iso)) : "");

const stan = { subskrypcja: null, cennik: null, kupon: "" };

function przejdzDoLogowania() {
  przejdz(adresZNext("/zaloguj", window.location.pathname), "/zaloguj");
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
  doStripe(zdarzenie.currentTarget, `${API}/rezygnacja`, undefined, szukaj("[data-blad-planu]")));

// Wykorzystanie dostępu i doładowanie

const OPIS_DOSTEPU = {
  w_porzadku: "Dostęp w tym okresie wystarcza.",
  konczy_sie: "Dostęp w tym okresie się kończy.",
  wyczerpany: "Dostęp w tym okresie się wyczerpał.",
};

// Plan bez asystenta Nexus nie ma zakresu pracy agenta: zamiast paska strona mówi, gdzie asystent jest.
function opisBezAsystenta() {
  const plany = (stan.cennik ? stan.cennik.plany : []).filter((plan) => (plan.uslugi || []).includes(USLUGA_AGENT));
  const nazwy = plany.map((plan) => plan.nazwa);
  const lista = nazwy.length > 1 ? `${nazwy.slice(0, -1).join(", ")} i ${nazwy[nazwy.length - 1]}` : nazwy.join("");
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
    przycisk.textContent = kwota(grosze);
    przycisk.dataset.zajety = "Otwieram…";
    przycisk.addEventListener("click", () =>
      doStripe(przycisk, `${API}/doladowanie/checkout`, { kwota_gr: grosze }, szukaj("[data-blad-doladowania]")));
    return przycisk;
  }));
}

// Zmiana planu

const wybranyOkres = () => szukaj("input[name=okres]:checked").value;

// Cena brutto jest główna (klient konsumencki), netto obok — jak na stronach platformy.
function cenaPlanu(plan, okres) {
  const rok = okres === "rok";
  const brutto = rok ? plan.cena_rok_brutto_gr : plan.cena_miesiac_brutto_gr;
  const netto = rok ? plan.cena_rok_gr : plan.cena_miesiac_gr;
  if (plan.bezplatny || !netto) return { glowna: "Bez opłat", okres: "", netto: "" };
  return {
    glowna: kwota(brutto),
    okres: rok ? " rocznie" : " miesięcznie",
    netto: `${kwota(netto)} netto + ${plan.stawka_vat}% VAT`,
  };
}

function wierszPlanu(plan, okres) {
  const subskrypcja = stan.subskrypcja;
  const obecny = subskrypcja.plan === plan.kod && (plan.bezplatny || subskrypcja.okres === okres);
  const wiersz = document.createElement("li");
  wiersz.className = "plan";
  if (obecny) wiersz.dataset.obecny = "";
  const nazwa = document.createElement("h3");
  nazwa.textContent = plan.nazwa;
  const opis = document.createElement("p");
  opis.className = "tekst-pomocniczy";
  opis.textContent = plan.opis;
  const ceny = cenaPlanu(plan, okres);
  const cena = document.createElement("p");
  cena.className = "plan__cena";
  cena.textContent = ceny.glowna;
  if (ceny.okres) {
    const okresCeny = document.createElement("small");
    okresCeny.textContent = ceny.okres;
    cena.append(okresCeny);
  }
  if (ceny.netto) {
    const netto = document.createElement("span");
    netto.className = "plan__netto";
    netto.textContent = ceny.netto;
    cena.append(netto);
  }
  const zawartosc = document.createElement("ul");
  zawartosc.className = "plan__zawartosc";
  zawartosc.replaceChildren(...(plan.zawartosc || []).map((punkt) => {
    const element = document.createElement("li");
    element.textContent = punkt;
    return element;
  }));
  if (plan.znacznik) {
    const znacznik = document.createElement("span");
    znacznik.className = "plan__znacznik";
    znacznik.textContent = plan.znacznik;
    wiersz.append(znacznik);
  }
  wiersz.append(nazwa, opis, cena, zawartosc);

  if (obecny) {
    const znacznik = document.createElement("span");
    znacznik.className = "stan stan--dostepny";
    znacznik.textContent = "Obecny plan";
    wiersz.append(znacznik);
  } else if (!plan.bezplatny && plan.do_kupienia && plan.do_kupienia[okres] && stan.cennik.sprzedaz_aktywna) {
    const przycisk = document.createElement("button");
    przycisk.type = "button";
    przycisk.className = "przycisk przycisk--glowny przycisk--maly";
    przycisk.textContent = subskrypcja.ma_platny_plan ? `Przejdź na ${plan.nazwa}` : `Wybierz ${plan.nazwa}`;
    przycisk.dataset.zajety = "Otwieram…";
    przycisk.addEventListener("click", () => wybierzPlan(plan, okres, przycisk));
    wiersz.append(przycisk);
  }
  return wiersz;
}

function pokazPlany() {
  const okres = wybranyOkres();
  szukaj("[data-lista-planow]").replaceChildren(...stan.cennik.plany.map((plan) => wierszPlanu(plan, okres)));
}

document.querySelectorAll("input[name=okres]").forEach((pole) => pole.addEventListener("change", pokazPlany));

async function wybierzPlan(plan, okres, przycisk) {
  await doStripe(przycisk, `${API}/checkout`, { plan: plan.kod, okres, kupon: stan.kupon }, szukaj("[data-blad-zakupu]"));
}

podlaczFormularz(szukaj("#kupon-formularz"), async (dane) => {
  const kod = (dane.kod || "").trim();
  stan.kupon = "";
  if (!kod) return { blad: "Wpisz kod rabatowy." };
  const wynik = await zapytaj("POST", `${API}/kupon`, { kod });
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
  const wynik = await zapytaj("GET", `${API}/faktury${odswiez ? "?odswiez=1" : ""}`);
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
    const wynik = await zapytaj("POST", `${API}/powrot`, { sesja });
    if (!wynik) return true;
    if (wynik.ok) szukaj("[data-wynik-powrotu]").textContent = `Dziękujemy. Twój plan: ${wynik.dane.nazwa_planu}.`;
    else szukaj("[data-blad-powrotu]").textContent = wynik.komunikat;
  }
  return true;
}

// Wczytanie strony

async function wczytajPlan() {
  const [subskrypcja, kredyty] = await Promise.all([
    zapytaj("GET", `${API}/subskrypcja`),
    zapytaj("GET", `${API}/kredyty`),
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
  const plany = await zapytaj("GET", `${API}/plany`);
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
    formatKwoty = new Intl.NumberFormat("pl-PL", { style: "currency", currency: plany.dane.waluta.toUpperCase() });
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
