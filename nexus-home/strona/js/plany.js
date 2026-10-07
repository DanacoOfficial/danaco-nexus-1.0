import { zadanie, przejdz, adresZNext } from "./api.js";
import { podlaczFormularz } from "./formularz.js";

const szukaj = (selektor) => document.querySelector(selektor);
const API = "/api/konto/platnosci";
const GRUPA = "/api/konto/grupa";
const EKRAN = "/konto/plany";

const formatDaty = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long" });
let formatKwoty = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" });
const kwota = (grosze) => formatKwoty.format(grosze / 100);
const data = (iso) => (iso ? formatDaty.format(new Date(iso)) : "");

const stan = { subskrypcja: null, cennik: null, kupon: "" };

// Token zaproszenia czeka w pamięci karty, gdy zaproszony musi się najpierw zalogować albo założyć
// konto: w adresie powrotu (`next`) trafiłby do zapytania, a z nim do dziennika bramy i nagłówka Referer.
const KLUCZ_ZAPROSZENIA = "nexus-home-zaproszenie";

function zapamietajZaproszenie(token) {
  try {
    sessionStorage.setItem(KLUCZ_ZAPROSZENIA, token);
    return true;
  } catch {
    return false;
  }
}

function zapamietaneZaproszenie() {
  try {
    return sessionStorage.getItem(KLUCZ_ZAPROSZENIA) || "";
  } catch {
    return "";
  }
}

function zapomnijZaproszenie() {
  try {
    sessionStorage.removeItem(KLUCZ_ZAPROSZENIA);
  } catch {
    // Bez dostępu do pamięci karty nic tam nie zapisano, więc nie ma czego usuwać.
  }
}

function tokenZaproszenia() {
  const parametry = new URLSearchParams(window.location.hash.slice(1));
  return parametry.get("zaproszenie") || "";
}

// Gdy pamięć karty jest niedostępna, token wraca we fragmencie adresu powrotu — zaproszenie ważniejsze.
function przejdzDoLogowania() {
  const token = tokenZaproszenia();
  const zapamietany = token !== "" && zapamietajZaproszenie(token);
  const powrot = window.location.pathname + (zapamietany ? "" : window.location.hash);
  przejdz(adresZNext("/zaloguj", powrot), "/zaloguj");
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

// Operacje płatności kończą się przejściem do Stripe (Checkout albo portal rozliczeń).
async function doStripe(przycisk, sciezka, cialo, miejsceBledu) {
  miejsceBledu.textContent = "";
  zajety(przycisk, true);
  const wynik = await zapytaj("POST", sciezka, cialo);
  if (!wynik) return;
  if (wynik.ok && wynik.dane && wynik.dane.url) {
    window.location.assign(wynik.dane.url);
    return;
  }
  zajety(przycisk, false);
  miejsceBledu.textContent = wynik.komunikat;
}

// Twój plan

function pokazPlan(subskrypcja) {
  stan.subskrypcja = subskrypcja;
  szukaj("[data-nazwa-planu]").textContent = subskrypcja.grupa
    ? `${subskrypcja.grupa.nazwa_planu} (grupa ${subskrypcja.grupa.nazwa})`
    : subskrypcja.nazwa_planu;
  const okresDo = subskrypcja.grupa ? subskrypcja.grupa.okres_do : subskrypcja.okres_do;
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
  zaplac.hidden = !(faktura && faktura.strona_url);
  if (faktura && faktura.strona_url) {
    zaplac.href = faktura.strona_url;
    zaplac.target = "_blank";
    zaplac.rel = "noopener";
  }
  const czlonek = Boolean(subskrypcja.grupa);
  szukaj("[data-portal]").hidden = !subskrypcja.ma_konto_stripe;
  szukaj("[data-rezygnacja]").hidden = !subskrypcja.ma_platny_plan || subskrypcja.anuluj_na_koniec;
  szukaj("#plany").hidden = czlonek && !subskrypcja.ma_platny_plan;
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

function pokazDostep(kredyty) {
  const procent = Math.round(Math.min(1, Math.max(0, kredyty.zuzycie)) * 100);
  const pasek = szukaj("[data-pasek]");
  pasek.setAttribute("aria-valuenow", String(procent));
  pasek.setAttribute("aria-valuetext", `Wykorzystano ${procent}%`);
  pasek.dataset.stan = kredyty.stan;
  szukaj("[data-pasek-wypelnienie]").style.width = `${procent}%`;
  szukaj("[data-stan-dostepu]").textContent = kredyty.start_dostepny
    ? "Dostęp startowy przyjdzie z pierwszym zadaniem."
    : kredyty.grupa
      ? `${OPIS_DOSTEPU[kredyty.stan]} Wspólny dostęp grupy przedłuża ${kredyty.grupa.zalozyciel || "założyciel grupy"}.`
      : OPIS_DOSTEPU[kredyty.stan];

  const doladowanie = kredyty.doladowanie || {};
  const sekcja = szukaj("[data-doladowanie]");
  sekcja.hidden = !doladowanie.sprzedaz || Boolean(kredyty.grupa);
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

function cenaPlanu(plan, okres) {
  const grosze = okres === "rok" ? plan.cena_rok_gr : plan.cena_miesiac_gr;
  if (plan.bezplatny || !grosze) return "Bez opłat";
  const podstawa = `${kwota(grosze)} ${okres === "rok" ? "rocznie" : "miesięcznie"}`;
  const miejsce = okres === "rok" ? plan.cena_miejsca_rok_gr : plan.cena_miejsca_miesiac_gr;
  return plan.oplata_za_miejsce && miejsce ? `${podstawa} + ${kwota(miejsce)} za osobę` : podstawa;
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
  const cena = document.createElement("p");
  cena.className = "plan__cena";
  cena.textContent = cenaPlanu(plan, okres);
  const zawartosc = document.createElement("ul");
  zawartosc.className = "plan__zawartosc";
  zawartosc.replaceChildren(...(plan.zawartosc || []).map((punkt) => {
    const element = document.createElement("li");
    element.textContent = punkt;
    return element;
  }));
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

// Przejście na Grupę albo z Grupy przy opłaconym planie ma podgląd kosztu; pozostałe zmiany robi Stripe.
const czyZmianaGrupy = (plan) => {
  const obecny = stan.cennik.plany.find((pozycja) => pozycja.kod === stan.subskrypcja.plan);
  return stan.cennik.zmiana_grupy && stan.subskrypcja.ma_platny_plan
    && (plan.oplata_za_miejsce || Boolean(obecny && obecny.oplata_za_miejsce));
};

let oczekujacaZmiana = null;

async function wybierzPlan(plan, okres, przycisk) {
  const bladZakupu = szukaj("[data-blad-zakupu]");
  if (!czyZmianaGrupy(plan)) {
    await doStripe(przycisk, `${API}/checkout`, { plan: plan.kod, okres, kupon: stan.kupon }, bladZakupu);
    return;
  }
  bladZakupu.textContent = "";
  zajety(przycisk, true);
  const cialo = { plan: plan.kod, okres, miejsca: plan.miejsca_min || 1 };
  const wynik = await zapytaj("POST", `${API}/zmiana/podglad`, cialo);
  zajety(przycisk, false);
  if (!wynik) return;
  if (!wynik.ok) {
    bladZakupu.textContent = wynik.komunikat;
    return;
  }
  const podglad = wynik.dane;
  oczekujacaZmiana = { ...cialo, znacznik: podglad.znacznik };
  const czesci = [`Przejście na plan ${podglad.nazwa_planu}: ${kwota(podglad.kwota_zmiany_gr)} teraz`];
  if (podglad.data_rozliczenia) czesci.push(`potem ${kwota(podglad.kwota_odnowienia_gr)} od ${data(podglad.data_rozliczenia)}`);
  let tekst = `${czesci.join(", ")}.`;
  if (podglad.odlaczeni_czlonkowie) {
    tekst += ` Grupa zostanie rozwiązana, a ${podglad.odlaczeni_czlonkowie} ${podglad.odlaczeni_czlonkowie === 1 ? "osoba wróci" : "osoby wrócą"} do własnych planów.`;
  }
  szukaj("[data-zmiana-opis]").textContent = tekst;
  szukaj("[data-zmiana]").hidden = false;
  szukaj("[data-zmiana-potwierdz]").focus();
}

szukaj("[data-zmiana-anuluj]").addEventListener("click", () => {
  oczekujacaZmiana = null;
  szukaj("[data-zmiana]").hidden = true;
});

szukaj("[data-zmiana-potwierdz]").addEventListener("click", async (zdarzenie) => {
  const przycisk = zdarzenie.currentTarget;
  const blad = szukaj("[data-blad-zmiany]");
  if (!oczekujacaZmiana) return;
  blad.textContent = "";
  zajety(przycisk, true);
  const wynik = await zapytaj("POST", `${API}/zmiana`, oczekujacaZmiana);
  zajety(przycisk, false);
  if (!wynik) return;
  if (!wynik.ok) {
    blad.textContent = wynik.komunikat;
    return;
  }
  oczekujacaZmiana = null;
  szukaj("[data-zmiana]").hidden = true;
  szukaj("[data-wynik-powrotu]").textContent = `Plan zmieniony na ${wynik.dane.nazwa_planu}.`;
  await wczytajPlan();
});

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

// Grupa

const grupa = {
  ladowanie: szukaj("[data-grupa-ladowanie]"),
  brak: szukaj("[data-grupa-brak]"),
  widok: szukaj("[data-grupa]"),
};
const bladGrupy = szukaj("[data-blad-grupy]");

function przyciskTekstowy(tekst, etykieta, akcja) {
  const przycisk = document.createElement("button");
  przycisk.type = "button";
  przycisk.className = "przycisk przycisk--drugi przycisk--maly";
  przycisk.textContent = tekst;
  przycisk.setAttribute("aria-label", etykieta);
  przycisk.addEventListener("click", () => akcja(przycisk));
  return przycisk;
}

async function akcjaGrupy(przycisk, metoda, sciezka, cialo) {
  bladGrupy.textContent = "";
  zajety(przycisk, true);
  const wynik = await zapytaj(metoda, sciezka, cialo);
  if (!wynik) return;
  zajety(przycisk, false);
  if (!wynik.ok) {
    bladGrupy.textContent = wynik.komunikat;
    return;
  }
  pokazGrupe(wynik.dane);
  await wczytajPlan();
}

function pokazGrupe(dane) {
  grupa.ladowanie.hidden = true;
  const opis = dane.grupa;
  grupa.brak.hidden = Boolean(opis);
  grupa.widok.hidden = !opis;
  if (!opis) return;
  szukaj("[data-grupa-nazwa]").textContent = opis.nazwa || "Grupa bez nazwy";
  szukaj("[data-grupa-miejsca]").textContent = `${opis.czlonkowie.length} z ${opis.miejsca}`;
  szukaj("[data-czlonkowie]").replaceChildren(...opis.czlonkowie.map((osoba) => {
    const wiersz = document.createElement("li");
    wiersz.className = "wiersz";
    const tekst = document.createElement("div");
    tekst.className = "wiersz__opis wiersz__opis--kolumna";
    const nazwa = document.createElement("strong");
    nazwa.textContent = osoba.nazwa || osoba.email;
    const rola = document.createElement("span");
    rola.textContent = `${osoba.email}${osoba.rola === "zalozyciel" ? " · założyciel" : ""}${osoba.to_ja ? " · to Ty" : ""}`;
    tekst.append(nazwa, rola);
    wiersz.append(tekst);
    if (opis.jestem_zalozycielem && !osoba.to_ja) {
      wiersz.append(przyciskTekstowy("Usuń", `Usuń ${osoba.email} z grupy`, (przycisk) =>
        akcjaGrupy(przycisk, "DELETE", `${GRUPA}/czlonkowie/${encodeURIComponent(osoba.uzytkownik_id)}`)));
    }
    return wiersz;
  }));
  szukaj("[data-zapraszanie]").hidden = !opis.jestem_zalozycielem;
  szukaj("[data-zaproszenia]").replaceChildren(...opis.zaproszenia.map((zaproszenie) => {
    const wiersz = document.createElement("li");
    wiersz.className = "wiersz";
    const tekst = document.createElement("div");
    tekst.className = "wiersz__opis wiersz__opis--kolumna";
    const email = document.createElement("strong");
    email.textContent = zaproszenie.email;
    const wygasa = document.createElement("span");
    wygasa.textContent = `Zaproszenie ważne do ${data(zaproszenie.wygasa)}`;
    tekst.append(email, wygasa);
    wiersz.append(tekst);
    return wiersz;
  }));
  const ja = opis.czlonkowie.find((osoba) => osoba.to_ja);
  const opusc = szukaj("[data-opusc]");
  opusc.hidden = opis.jestem_zalozycielem || !ja;
  opusc.onclick = () => akcjaGrupy(opusc, "DELETE", `${GRUPA}/czlonkowie/${encodeURIComponent(ja.uzytkownik_id)}`);
  szukaj("[data-rozwiaz]").hidden = !opis.jestem_zalozycielem;
}

szukaj("[data-rozwiaz]").addEventListener("click", (zdarzenie) =>
  akcjaGrupy(zdarzenie.currentTarget, "DELETE", GRUPA));

async function wczytajGrupe() {
  grupa.ladowanie.hidden = false;
  const wynik = await zapytaj("GET", GRUPA);
  if (!wynik) return;
  if (!wynik.ok) {
    grupa.ladowanie.hidden = true;
    bladGrupy.textContent = wynik.komunikat;
    grupa.widok.hidden = false;
    return;
  }
  pokazGrupe(wynik.dane);
}

podlaczFormularz(szukaj("#grupa-formularz"), async (dane) => {
  const wynik = await zapytaj("POST", GRUPA, { nazwa: dane.nazwa || "" });
  if (!wynik) return { dalej: true };
  if (!wynik.ok) return { blad: wynik.komunikat };
  pokazGrupe(wynik.dane);
  return {};
});

const formularzZaproszenia = szukaj("#zaproszenie-formularz");
const poprawkaZaproszenia = podlaczFormularz(formularzZaproszenia, async (dane) => {
  const wynik = await zapytaj("POST", `${GRUPA}/zaproszenia`, { email: dane.email });
  if (!wynik) return { dalej: true };
  if (!wynik.ok) return { blad: wynik.komunikat };
  pokazGrupe(wynik.dane);
  const pole = szukaj("#odsylacz-pole");
  pole.value = wynik.dane.odsylacz;
  szukaj("[data-odsylacz]").hidden = false;
  poprawkaZaproszenia.wyczysc();
  return { sukces: "Zaproszenie gotowe. Przekaż zaproszonej osobie odsyłacz poniżej." };
});

// Zaproszenie z odsyłacza: token we fragmencie adresu albo w pamięci karty, przyjęcie żądaniem POST.

async function pokazZaproszenie(token) {
  const sekcja = szukaj("#zaproszenie");
  const blad = szukaj("[data-blad-zaproszenia]");
  const przyjmij = szukaj("[data-przyjmij]");
  sekcja.hidden = false;
  const wynik = await zapytaj("POST", `${GRUPA}/podglad`, { token });
  if (!wynik) return;
  if (!wynik.ok) {
    zapomnijZaproszenie();
    szukaj("[data-zaproszenie-opis]").textContent = "";
    przyjmij.hidden = true;
    blad.textContent = wynik.komunikat;
    return;
  }
  const z = wynik.dane.zaproszenie;
  szukaj("[data-zaproszenie-opis]").textContent =
    `${z.zalozyciel || z.zalozyciel_email} zaprasza Cię do grupy ${z.grupa}. Zaproszenie jest ważne do ${data(z.wygasa)}.`;
  przyjmij.onclick = async () => {
    blad.textContent = "";
    zajety(przyjmij, true);
    const przyjecie = await zapytaj("POST", `${GRUPA}/przyjmij`, { token });
    if (!przyjecie) return;
    zajety(przyjmij, false);
    if (!przyjecie.ok) {
      blad.textContent = przyjecie.komunikat;
      return;
    }
    zapomnijZaproszenie();
    history.replaceState(null, "", EKRAN);
    sekcja.hidden = true;
    szukaj("[data-wynik-powrotu]").textContent = `Dołączono do grupy ${z.grupa}.`;
    pokazGrupe(przyjecie.dane);
    await wczytajPlan();
  };
}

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
    const adres = faktura.pdf_url || faktura.strona_url;
    if (adres) {
      const odnosnik = document.createElement("a");
      odnosnik.className = "przycisk przycisk--drugi przycisk--maly";
      odnosnik.href = adres;
      odnosnik.target = "_blank";
      odnosnik.rel = "noopener";
      odnosnik.textContent = faktura.pdf_url ? "Pobierz PDF" : "Zobacz";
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
  history.replaceState(null, "", EKRAN + window.location.hash);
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
  const token = tokenZaproszenia() || zapamietaneZaproszenie();
  if (token) await pokazZaproszenie(token);
  await Promise.all([wczytajGrupe(), wczytajFaktury(odswiezFaktury)]);
}

szukaj("[data-ponow]").addEventListener("click", wczytajStrone);
wczytajStrone();
