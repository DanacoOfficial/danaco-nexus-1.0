// Plan i dostęp konta (fasady Nexusa nad Nexus Home) oraz publiczny cennik dla strony produktu.
// Zakup, zmiana planu, faktury i grupy są w panelu konta Nexus Home.

import { apiRequest } from "../api";

export type Okres = "miesiac" | "rok";

export interface LimityPlanu {
  zadania_rownolegle: number;
  plik_mb: number;
  automatyzacje: number;
  konta: number;
  /** Przestrzeń konta w MB — podaje ją stan subskrypcji (limity stosowane), a nie cennik. */
  przestrzen_mb?: number;
  /** Ile stron konto może mieć opublikowanych naraz; -1 — bez limitu (bramka publikacji wyłączona). */
  strony?: number;
}

/** Co obejmuje okres próbny: te same liczby, które serwer egzekwuje przez te dni. */
export interface ZakresProbny {
  dni: number;
  przestrzen_mb: number;
  kredyty: number;
  /** Ile skrzynek pocztowych wolno wtedy założyć (0 = poczta niedostępna). */
  skrzynki: number;
  wersjonowanie: number;
  synchronizacja: number;
}

export interface PlanInfo {
  kod: string;
  nazwa: string;
  opis: string;
  bezplatny: boolean;
  znacznik: string;
  zawartosc: string[];
  /** Kredyty dopisywane do konta na każdy okres rozliczeniowy. */
  kredyty_okresowo: number;
  /** Dni bez opłaty na początku planu (0 = plan płatny od pierwszego dnia). */
  okres_probny_dni: number;
  /** Zakres obowiązujący w okresie próbnym — węższy niż zakres opłaconego planu. */
  probny: ZakresProbny;
  /** Przestrzeń konta w MB, wspólna dla plików, chmury i poczty. */
  przestrzen_mb: number;
  /** Ile skrzynek pocztowych obejmuje plan (0 = poczta poza planem). */
  skrzynki_poczty: number;
  /** Ile stron wolno mieć opublikowanych naraz; -1 albo brak — bez limitu (bramka wyłączona). */
  strony?: number;
  wersjonowanie: boolean;
  synchronizacja: boolean;
  limity: LimityPlanu;
  cena_miesiac_gr: number;
  cena_rok_gr: number;
  /** Grupa: do opłaty za plan dochodzi cena za każde miejsce (użytkownika), co najmniej `miejsca_min`. */
  oplata_za_miejsce?: boolean;
  cena_miejsca_miesiac_gr?: number;
  cena_miejsca_rok_gr?: number;
  miejsca_min?: number;
  do_kupienia: Record<Okres, boolean>;
}

/** Cennik publiczny Nexus Home: plany i kwoty bez danych konta. */
export interface CennikPubliczny {
  waluta: string;
  sprzedaz_aktywna: boolean;
  plany: PlanInfo[];
  /** Kwoty przedłużenia dostępu w groszach — tylko te przyjmuje kasa. */
  doladowania_gr?: number[];
}

/** Stan planu według Nexus Home (`GET /api/platnosci/subskrypcja`): plan i limity, które Nexus stosuje. */
export interface SubskrypcjaInfo {
  plan: string;
  nazwa_planu: string;
  status: string;
  /** Okres próbny planu — limity węższe niż w opłaconym planie. */
  probny: boolean;
  limity: LimityPlanu;
}

/** Wykorzystanie dostępu (`GET /api/platnosci/kredyty`) — interfejs pokazuje pasek, nie liczby. */
export interface KredytyInfo {
  /** Udział zużycia od 0 do 1. */
  zuzycie: number;
  stan: "w_porzadku" | "konczy_sie" | "wyczerpany";
  wyczerpane: boolean;
  /** Konto bez żadnego przydziału: dostęp startowy przyjdzie z pierwszym zadaniem. */
  start_dostepny?: boolean;
  /** Członek grupy: pasek pokazuje wspólny zakres pracy, który przedłuża założyciel. */
  grupa?: { czlonek: boolean } | null;
}

/** Plan z opłatą także za każdego użytkownika (Grupa) — przy cenie planu stoi dopisek za osobę. */
export const PLAN_ZA_UZYTKOWNIKA = "zespol";

export const platnosciApi = {
  kredyty: () => apiRequest<KredytyInfo>("GET", "/api/platnosci/kredyty"),
  subskrypcja: () => apiRequest<SubskrypcjaInfo>("GET", "/api/platnosci/subskrypcja"),
  /** Publiczny cennik Nexus Home dla strony produktu. */
  cennikPubliczny: () => apiRequest<CennikPubliczny>("GET", "/api/platnosci/cennik"),
};

export const WALUTA_DOMYSLNA = "pln";
const FORMATY = new Map<string, Intl.NumberFormat>();

/** Formater kwot dla waluty podanej przez serwer; nieznany kod wraca do złotych. */
function formater(waluta: string, pelne: boolean): Intl.NumberFormat {
  const kod = (waluta || WALUTA_DOMYSLNA).toUpperCase();
  const klucz = `${kod}:${pelne}`;
  const gotowy = FORMATY.get(klucz);
  if (gotowy) return gotowy;
  const opcje: Intl.NumberFormatOptions = { style: "currency", currency: kod };
  if (pelne) opcje.maximumFractionDigits = 0;
  let format: Intl.NumberFormat;
  try {
    format = new Intl.NumberFormat("pl-PL", opcje);
  } catch {
    format = new Intl.NumberFormat("pl-PL", { ...opcje, currency: WALUTA_DOMYSLNA.toUpperCase() });
  }
  FORMATY.set(klucz, format);
  return format;
}

/** Kwota w groszach jako cena w walucie serwera (pełne jednostki bez końcówki „,00”). */
export function kwota(groszy: number, waluta: string = WALUTA_DOMYSLNA): string {
  return formater(waluta, groszy % 100 === 0).format(groszy / 100);
}

/** Data w zapisie polskim (pusta wartość → myślnik). */
export function data(wartosc: string | null): string {
  if (!wartosc) return "—";
  return new Date(wartosc).toLocaleDateString("pl-PL", { dateStyle: "long" });
}

export const OPISY_STATUSU: Record<string, string> = {
  brak: "Bez wykupionego planu",
  probna: "Okres próbny",
  aktywna: "Aktywna",
  zalegla: "Zaległa płatność",
  anulowana: "Zakończona",
  niepelna: "Płatność niedokończona",
};

/** Cena planu za wybrany okres (w groszach). */
export function cenaPlanu(plan: PlanInfo, okres: Okres): number {
  return okres === "rok" ? plan.cena_rok_gr : plan.cena_miesiac_gr;
}

/** Ile procent taniej wychodzi płatność roczna (0 = brak korzyści albo brak ceny). */
export function oszczednoscRoczna(plan: PlanInfo): number {
  if (plan.cena_miesiac_gr <= 0 || plan.cena_rok_gr <= 0) return 0;
  const pelny = plan.cena_miesiac_gr * 12;
  return Math.max(0, Math.round(((pelny - plan.cena_rok_gr) / pelny) * 100));
}

/** Przestrzeń tak, jak mówi o niej człowiek: „100 MB”, „1 GB”, „10 GB”. */
export function opisPrzestrzeni(mb: number): string {
  if (mb < 1024) return `${mb} MB`;
  const gb = mb / 1024;
  return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(1)} GB`;
}

/** Wylicza z zakresu próbnego, czego przez te dni nie ma; kolejność jak na liście planu. */
function brakiOkresuProbnego(zakres: ZakresProbny): string[] {
  const braki: string[] = [];
  if (!zakres.skrzynki) braki.push("poczty");
  if (!zakres.synchronizacja) braki.push("synchronizacji");
  if (!zakres.wersjonowanie) braki.push("wersji plików");
  return braki;
}

/** Łączy wyliczenie po polsku: „a”, „a i b”, „a, b i c”. */
function wyliczenie(czesci: string[]): string {
  if (czesci.length < 2) return czesci.join("");
  return `${czesci.slice(0, -1).join(", ")} i ${czesci[czesci.length - 1]}`;
}

/** Zdanie o okresie próbnym planu; plan bez okresu próbnego nie dostaje żadnego.
 *
 * Zdanie podaje zakres tych dni, a nie samą ich liczbę: okres próbny jest węższy niż
 * plan (mniej miejsca, bez poczty), a lista obok pokazuje zakres docelowy. Bez tego
 * użytkownik czyta „1 GB”, po czym przy 100 MB dostaje odmowę przyjęcia pliku.
 */
export function opisOkresuProbnego(plan: PlanInfo): string {
  if (plan.okres_probny_dni <= 0) return "";
  const zakres = plan.probny;
  const braki = brakiOkresuProbnego(zakres);
  // Bez liczby kredytów: to jednostka rozliczeniowa między nami a dostawcą modelu, nie
  // towar, który klient kupuje. Zdanie ma powiedzieć, ile pracy się mieści i czego w tych
  // dniach nie ma — resztę i tak widać paskiem wykorzystania w aplikacji.
  const obejmuje =
    `Pierwsze ${plan.okres_probny_dni} dni bez opłaty obejmują ${opisZakresuProbnego(zakres)} ` +
    `i ${opisPrzestrzeni(zakres.przestrzen_mb)} miejsca`;
  const zastrzezenie = braki.length > 0 ? `, bez ${wyliczenie(braki)}` : "";
  return `${obejmuje}${zastrzezenie}. Kartę podajesz od razu — po tym czasie plan przechodzi w płatny i dostajesz pełny zakres planu.`;
}

/** Ile pracy mieści się w okresie próbnym – słowami. Pomiaru koszyka zadań jeszcze nie ma
 * (docs/platnosci/pomiar-koszyka.md), więc dla każdego poziomu jest ta sama, nieliczbowa obietnica. */
function opisZakresuProbnego(_zakres: PlanInfo["probny"]): string {
  return "kilka pierwszych zadań";
}

/** Zakres pracy planu jako obietnica, bez jednostek rozliczeniowych.
 *
 * Plan Osobisty (`jednostka`) jest punktem odniesienia: plan z jego wielokrotnością zakresu
 * mówi „5 razy więcej pracy niż w planie Osobistym”. Bez jednostki opis nie podaje liczby.
 * Plan z opłatą za miejsce (Grupa) ma zakres wspólny dla całej grupy, więc opis to mówi –
 * inaczej krotność czytałaby się jak przydział dla każdej osoby.
 */
export function opisZakresuPracy(plan: PlanInfo, jednostka?: PlanInfo): string {
  const zadania = zadaniaNaraz(plan.limity.zadania_rownolegle);
  const baza = jednostka?.kredyty_okresowo ?? 0;
  const krotnosc = baza > 0 ? plan.kredyty_okresowo / baza : 0;
  const wspolny = plan.oplata_za_miejsce === true;
  const dopisek = wspolny ? ", wspólnej dla całej grupy" : "";
  let ile: string;
  if (Number.isInteger(krotnosc) && krotnosc > 1) ile = `${krotnosc} razy więcej pracy niż w planie Osobistym${dopisek}`;
  else if (plan.kredyty_okresowo >= 10_000) ile = `Więcej pracy w miesiącu${dopisek}`;
  else ile = wspolny ? "Wspólny miesięczny zakres pracy" : "Miesięczny zakres pracy";
  return `${ile} · ${zadania}`;
}

/** Publikacja stron w planie („do 5 stron naraz”); pusty tekst, gdy limitu nie ma (bramka wyłączona). */
export function opisPublikacjiStron(strony: number | undefined): string {
  if (typeof strony !== "number" || strony < 0) return "";
  if (strony === 0) return "Strony WWW bez publikacji — szkic z podglądem";
  return `Publikacja do ${strony} ${strony === 1 ? "strony" : "stron"} naraz`;
}

/** „jedno zadanie naraz”, „4 zadania naraz”, „8 zadań naraz” — liczebnik w polskiej odmianie. */
export function zadaniaNaraz(liczba: number): string {
  if (liczba <= 1) return "jedno zadanie naraz";
  const jednosci = liczba % 10;
  const setki = liczba % 100;
  const forma = jednosci >= 2 && jednosci <= 4 && (setki < 12 || setki > 14) ? "zadania" : "zadań";
  return `${liczba} ${forma} naraz`;
}

/** Dopisek do ceny planu z opłatą za miejsca, np. „+ 49 zł za osobę (min. 2)”; pusty dla pozostałych. */
export function dopisekMiejsc(plan: PlanInfo, okres: Okres, waluta: string = WALUTA_DOMYSLNA): string {
  if (!plan.oplata_za_miejsce) return "";
  const groszy = okres === "rok" ? (plan.cena_miejsca_rok_gr ?? 0) : (plan.cena_miejsca_miesiac_gr ?? 0);
  if (groszy <= 0) return "";
  return `+ ${kwota(groszy, waluta)} za osobę (min. ${plan.miejsca_min ?? 2})`;
}

/** Kwoty w jednym zdaniu, np. „20, 50, 100, 150 albo 200 zł”; pusta lista daje pusty napis. */
export function wyliczenieKwot(groszy: readonly number[], waluta: string = WALUTA_DOMYSLNA): string {
  if (groszy.length === 0) return "";
  const ostatnia = kwota(groszy[groszy.length - 1], waluta);
  if (groszy.length === 1) return ostatnia;
  const liczby = groszy.slice(0, -1).map((gr) => (gr / 100).toLocaleString("pl-PL"));
  return `${liczby.join(", ")} albo ${ostatnia}`;
}
