// Wartości pochodne src/dane/cennik.json; strony nie wpisują kwot ani przydziałów ręcznie. Słownictwo
// jak w cenniku aplikacji (frontend/src/platnosci/api.ts): zakres pracy słowami, bez liczby kredytów.

import cennik from "../dane/cennik.json" with { type: "json" };

const TWARDA_SPACJA = " ";

/** 4 000, 20 000 — odstęp tysięcy od 1000 wzwyż. */
export function liczba(wartosc) {
  const tekst = String(Math.round(wartosc));
  if (Math.abs(wartosc) < 1000) return tekst;
  return tekst.replace(/\B(?=(\d{3})+(?!\d))/g, TWARDA_SPACJA);
}

/** 1 osoba, 2–4 osoby, 5+ osób (z wyjątkiem 12–14). */
export function odmiana(wartosc, [jeden, kilka, wiele]) {
  const n = Math.abs(Math.round(wartosc));
  if (n === 1) return jeden;
  const jednosci = n % 10;
  const setki = n % 100;
  if (jednosci >= 2 && jednosci <= 4 && !(setki >= 12 && setki <= 14)) return kilka;
  return wiele;
}

/** „a”, „a i b”, „a, b i c”. */
export function wyliczenie(czesci) {
  if (czesci.length < 2) return czesci.join("");
  return `${czesci.slice(0, -1).join(", ")} i ${czesci.at(-1)}`;
}

export const zl = (kwota) => `${liczba(kwota)}${TWARDA_SPACJA}zł`;
export const osoby = (n) => `${n}${TWARDA_SPACJA}${odmiana(n, ["osoba", "osoby", "osób"])}`;
export const uzytkownicy = (n) => `${n}${TWARDA_SPACJA}${odmiana(n, ["użytkownik", "użytkowników", "użytkowników"])}`;

export const PLANY = cennik.plany;
export const WALUTA = cennik.waluta;
export const KWOTY_PRZEDLUZENIA = cennik.przedluzenie.kwoty;
export const plan = (kod) => PLANY.find((p) => p.kod === kod);

export const planZProba = () => PLANY.find((p) => p.okresProbny);

export const zaUzytkownika = (p) => typeof p.cenaZaUzytkownika === "number";

export function cenaMiesieczna(p, ileOsob = p.minUzytkownikow ?? 1) {
  return zaUzytkownika(p) ? p.cena + p.cenaZaUzytkownika * ileOsob : p.cena;
}

export const cenaOd = (p) => cenaMiesieczna(p, p.minUzytkownikow ?? 1);

/** Liczba miejsc, które sprzedaje kasa aplikacji. */
export const miejsca = (p) => `co najmniej ${p.minUzytkownikow}, najwyżej ${p.maxUzytkownikow}`;

const pojemnosc = (mb) => (mb < 1024 ? `${liczba(mb)}${TWARDA_SPACJA}MB` : `${liczba(mb / 1024)}${TWARDA_SPACJA}GB`);

export const pojemnoscPlanu = (p) => `${liczba(p.przestrzenGb)}${TWARDA_SPACJA}GB`;

/** W Grupie każde konto ma własną przestrzeń. */
export function przestrzen(p) {
  return p.przestrzenNaUzytkownika ? `${pojemnoscPlanu(p)} na osobę` : pojemnoscPlanu(p);
}

export function przestrzenNaPliki(p) {
  return `${pojemnoscPlanu(p)} przestrzeni na pliki${p.przestrzenNaUzytkownika ? " dla każdej osoby" : ""}`;
}

/** Zdanie jak w polityce prywatności 1.3, rozdz. 2. */
export function przestrzenPlanow() {
  return wyliczenie(PLANY.map((p) => `${pojemnoscPlanu(p)} ${p.przestrzenNaUzytkownika ? "na każdego użytkownika " : ""}${p.wPlanie}`));
}

export function przestrzenZProba() {
  const { dni, przestrzenMb } = planZProba().okresProbny;
  return `${pojemnosc(przestrzenMb)} przez pierwsze ${dni} dni, ${przestrzenPlanow()}`;
}

const SLOWNIE = ["zero", "jedno", "dwa", "trzy", "cztery", "pięć", "sześć", "siedem", "osiem", "dziewięć", "dziesięć"];

export function zadaniaNaraz(n) {
  return `${SLOWNIE[n] ?? liczba(n)} ${odmiana(n, ["zadanie", "zadania", "zadań"])} naraz`;
}

/** Progi jak w opisZakresuPracy aplikacji. */
export function zakresPracyCzesci(p) {
  const ile =
    p.kredyty >= 40_000 ? "Praca bez oglądania się na limity" : p.kredyty >= 10_000 ? "Codzienna praca z Nexusem" : "Praca od czasu do czasu";
  return [ile, zadaniaNaraz(p.zadaniaNaraz)];
}

export const zakresPracy = (p) => zakresPracyCzesci(p).join(" · ");

const KROTNIE = { 2: "dwukrotnie", 3: "trzykrotnie", 4: "czterokrotnie", 5: "pięciokrotnie", 10: "dziesięciokrotnie" };

/** Krotność zakresu względem poprzedniego planu; pusto przy tym samym zakresie. */
export function krotnoscZakresu(p) {
  const nizszy = PLANY[PLANY.indexOf(p) - 1];
  if (!nizszy || p.kredyty === nizszy.kredyty) return "";
  const slowo = KROTNIE[p.kredyty / nizszy.kredyty];
  // Budowa staje, zamiast wypisać zdanie, którego przydziały nie potwierdzają.
  if (!slowo) throw new Error(`cennik.json: zakres planu ${p.nazwa} względem planu ${nizszy.nazwa} nie ma opisu słownego (KROTNIE).`);
  return slowo;
}

export function wiekszyZakres(p) {
  const krotnosc = krotnoscZakresu(p);
  return krotnosc ? `${krotnosc[0].toUpperCase()}${krotnosc.slice(1)} większy zakres pracy` : "";
}

export const zawartosc = (p) => (wiekszyZakres(p) ? [...p.zawartosc, wiekszyZakres(p)] : p.zawartosc);

/** Progi jak w opisZakresuProbnego aplikacji. */
function zakresProbny(kredyty) {
  if (kredyty >= 1_000) return "swobodną pracę z Nexusem";
  if (kredyty >= 200) return "kilkadziesiąt zadań";
  return "kilka pierwszych zadań";
}

/** Zdanie opisOkresuProbnego aplikacji, bez kropki. */
export function okresProbny(p) {
  if (!p.okresProbny) return "";
  const { dni, kredyty, przestrzenMb, bez = [] } = p.okresProbny;
  const zastrzezenie = bez.length ? `, bez ${wyliczenie(bez)}` : "";
  return `Pierwsze ${dni} dni bez opłaty obejmują ${zakresProbny(kredyty)} i ${pojemnosc(przestrzenMb)} miejsca${zastrzezenie}`;
}

export function poOkresieProbnym(p) {
  return `${pojemnoscPlanu(p)} zamiast ${pojemnosc(p.okresProbny.przestrzenMb)}`;
}

/** „20, 50, 100, 150 albo 200 zł”. */
export function kwotyPrzedluzenia() {
  const kwoty = KWOTY_PRZEDLUZENIA;
  if (kwoty.length === 1) return zl(kwoty[0]);
  return `${kwoty.slice(0, -1).map(liczba).join(", ")} albo ${zl(kwoty.at(-1))}`;
}

export const przedluzenie = () => `Gdy zakres planu się wyczerpie, dostęp przedłużasz w aplikacji jedną płatnością: ${kwotyPrzedluzenia()}`;

export function cenyPlanow() {
  return PLANY.map((p) => {
    if (zaUzytkownika(p)) {
      return `${p.nazwa} — ${zl(p.cena)} miesięcznie oraz ${zl(p.cenaZaUzytkownika)} za każdego użytkownika (${miejsca(p)})`;
    }
    return `${p.nazwa} — ${zl(p.cena)} miesięcznie`;
  }).join(", ");
}
