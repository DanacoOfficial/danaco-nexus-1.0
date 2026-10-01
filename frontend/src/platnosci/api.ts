// Klient API sprzedaży: cennik, zakup planu, portal rozliczeniowy, faktury i kupony.
// Klient nigdy nie przekazuje kwoty – wyłącznie kod planu i okres rozliczeniowy.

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

export type TonStanu = "informacja" | "sukces" | "uwaga" | "blad";
export type DzialanieStanu = "brak" | "wybierz_plan" | "portal" | "zaplac_fakture";

/** Stan sprzedaży rozstrzygnięty przez serwer: co się dzieje i co zrobić dalej. */
export interface StanSprzedazy {
  kod: string;
  tytul: string;
  komunikat: string;
  dzialanie: DzialanieStanu;
  etykieta_dzialania: string;
  ton: TonStanu;
}

/** Plan Grupa, na którym pracuje członek opłaconej grupy — opłaca go założyciel. */
export interface PlanGrupyInfo {
  /** Nazwa grupy (bywa pusta). */
  nazwa: string;
  zalozyciel: string;
  zalozyciel_email: string;
  plan: string;
  nazwa_planu: string;
  okres_do: string | null;
}

export interface SubskrypcjaInfo {
  stan: StanSprzedazy;
  /** Członek opłaconej grupy: plan, na którym pracuje; pozostałe pola opisują jego własną subskrypcję. */
  grupa?: PlanGrupyInfo | null;
  faktura_do_zaplaty: FakturaInfo | null;
  ma_platny_plan: boolean;
  /** Konto miało już subskrypcję — okres próbny się nie powtórzy (przy włączonej zasadzie jednej próby). */
  probny_wykorzystany?: boolean;
  plan: string;
  nazwa_planu: string;
  status: string;
  okres: string;
  okres_od: string | null;
  okres_do: string | null;
  anuluj_na_koniec: boolean;
  ma_konto_stripe: boolean;
  limity: LimityPlanu;
}

/** Cennik publiczny: te same plany co w module, bez danych konta. */
export interface CennikPubliczny {
  waluta: string;
  sprzedaz_aktywna: boolean;
  plany: PlanInfo[];
  /** Kwoty przedłużenia dostępu w groszach — tylko te przyjmuje kasa. */
  doladowania_gr?: number[];
}

export interface CennikInfo extends CennikPubliczny {
  subskrypcja: SubskrypcjaInfo;
  /** Przejście na plan Grupa i z niego w aplikacji, z podglądem kosztu (przełącznik serwera). */
  zmiana_grupy?: boolean;
  /** Pola przed kasą (przełącznik akceptacji regulaminu); brak pola — starszy serwer, bez pól. */
  zgody_kasy?: ZgodyKasy;
}

/** Pola przed kasą: wymóg, wersja regulaminu i brzmienie obu pól — serwer zapisuje dokładnie ten tekst. */
export interface ZgodyKasy {
  wymagana: boolean;
  wersja: string;
  data: string;
  /** Akceptacja regulaminu z numerem i datą wersji. */
  regulamin: string;
  /** Żądanie rozpoczęcia usługi przed upływem terminu odstąpienia. */
  wykonanie: string;
}

/** Zaznaczone pola przed kasą, wysyłane razem z zakupem. */
export interface ZgodyZakupu {
  akceptacja_regulaminu: boolean;
  natychmiastowe_wykonanie: boolean;
}

/** Koszt zmiany planu z Grupą według podglądu faktury Stripe (kwoty w groszach). */
export interface PodgladZmiany {
  plan: string;
  nazwa_planu: string;
  okres: Okres;
  miejsca: number;
  /** Chwila rozliczenia z podglądu — wraca przy potwierdzeniu, więc faktura zgadza się z podglądem. */
  znacznik: number;
  /** Rozliczenie pozostałych dni okresu: dodatnie — dopłata, ujemne — zwrot na poczet faktury. */
  kwota_zmiany_gr: number;
  /** Opłata za kolejny okres w nowym planie. */
  kwota_odnowienia_gr: number;
  kwota_faktury_gr: number;
  waluta: string;
  /** Kiedy Stripe wystawi fakturę z rozliczeniem zmiany (koniec bieżącego okresu). */
  data_rozliczenia: string | null;
  /** Przejście z Grupy rozwiązuje grupę: tylu członków wróci do własnych planów. */
  odlaczeni_czlonkowie: number;
}

export interface WynikZmiany {
  plan: string;
  nazwa_planu: string;
  okres: Okres;
  miejsca: number;
  odlaczeni_czlonkowie: number;
}

/** Tryb rozpoczęcia zakupu: nowa płatność albo zmiana planu w portalu rozliczeniowym. */
export interface ZakupInfo {
  url: string;
  tryb: "checkout" | "portal";
  plan: string;
  okres: Okres;
}

export interface FakturaInfo {
  id: string;
  numer: string;
  kwota_gr: number;
  waluta: string;
  status: string;
  pdf_url: string;
  strona_url: string;
  wystawiona_at: string | null;
  oplacona_at: string | null;
}

export interface KuponInfo {
  kod: string;
  rabat_procent: number;
  rabat_gr: number;
  waluta: string;
  opis: string;
  wygasa_at: string | null;
}

/** Zdarzenie w historii dostępu — co się wydarzyło, bez wartości.
 *
 * Liczby kredytów nie wychodzą poza serwer: użytkownik kupuje dostęp, nie sztuki
 * jednostek rozliczeniowych, więc historia mówi „praca agenta”, a nie „−437”.
 */
export interface ZdarzenieDostepu {
  powod: string;
  opis: string;
  kiedy: string;
}

/** Warunki przedłużenia dostępu podane przez serwer (kwoty w groszach). */
export interface WarunkiDoladowania {
  minimum_gr: number;
  maksimum_gr: number;
  kwoty_szybkie_gr: number[];
  sprzedaz: boolean;
}

export interface KredytyInfo {
  /** Udział zużycia od 0 do 1 — z tego interfejs rysuje pasek. */
  zuzycie: number;
  stan: "w_porzadku" | "konczy_sie" | "wyczerpany";
  wyczerpane: boolean;
  /** Konto bez żadnego przydziału: dostęp startowy przyjdzie z pierwszym zadaniem. */
  start_dostepny?: boolean;
  historia: ZdarzenieDostepu[];
  doladowanie: WarunkiDoladowania;
  /** Członek opłaconej grupy: pasek pokazuje wspólny zakres pracy, który przedłuża założyciel. */
  grupa?: PlanGrupyInfo | null;
}

/** Opis powodu zmiany salda w języku użytkownika. */
export const POWODY: Record<string, string> = {
  start: "Dostęp na start",
  plan: "Dostęp z planu",
  zakup: "Przedłużenie dostępu",
  odnowienie: "Odnowienie planu",
  przebieg: "Praca agenta",
  "konto-testowe": "Dostęp konta testowego",
};

/** Plan z opłatą także za każdego użytkownika (Grupa) — przy cenie planu stoi dopisek za osobę. */
export const PLAN_ZA_UZYTKOWNIKA = "zespol";

/** Kto opłaca plan członka, w postaci do zdania: nazwa konta założyciela, jego adres albo „grupy”. */
export function zalozycielGrupy(grupa: PlanGrupyInfo): string {
  return grupa.zalozyciel || grupa.zalozyciel_email || "grupy";
}

/** Grupa w zdaniu: „w grupie „Kancelaria”” albo, bez nazwy, samo „w grupie”. */
export function wGrupie(grupa: PlanGrupyInfo): string {
  return grupa.nazwa ? `w grupie „${grupa.nazwa}”` : "w grupie";
}

/** Członek grupy widziany w panelu: adres, nazwa konta i rola. */
export interface CzlonekGrupy {
  uzytkownik_id: string;
  email: string;
  nazwa: string;
  rola: "zalozyciel" | "czlonek";
  to_ja: boolean;
}

export interface GrupaInfo {
  id: string;
  nazwa: string;
  jestem_zalozycielem: boolean;
  miejsca: number;
  czlonkowie: CzlonekGrupy[];
  zaproszenia: Array<{ email: string; wygasa: string }>;
}

export interface OdpowiedzGrupy {
  grupa: GrupaInfo | null;
  miejsca?: number;
}

/** Parametr adresu z tokenem zaproszenia; odsyłacz buduje serwer (`grupy.odsylacz_zaproszenia`). */
export const PARAMETR_ZAPROSZENIA = "zaproszenie";

/** Zaproszenie widziane przez zaproszonego przed przyjęciem. */
export interface PodgladZaproszenia {
  grupa: string;
  zalozyciel: string;
  zalozyciel_email: string;
  email: string;
  wygasa: string;
}

/** Grupa: wspólna pula dostępu kupiona przez założyciela. */
export const grupaApi = {
  moja: () => apiRequest<OdpowiedzGrupy>("GET", "/api/grupa"),
  zaloz: (nazwa: string) => apiRequest<OdpowiedzGrupy>("POST", "/api/grupa", { nazwa }),
  zapros: (email: string) =>
    apiRequest<OdpowiedzGrupy & { odsylacz: string }>("POST", "/api/grupa/zaproszenia", { email }),
  podglad: (token: string) =>
    apiRequest<{ zaproszenie: PodgladZaproszenia }>("POST", "/api/grupa/podglad", { token }),
  przyjmij: (token: string) => apiRequest<OdpowiedzGrupy>("POST", "/api/grupa/przyjmij", { token }),
  usun: (uzytkownikId: string) =>
    apiRequest<OdpowiedzGrupy>("DELETE", `/api/grupa/czlonkowie/${uzytkownikId}`),
  przekaz: (uzytkownikId: string) =>
    apiRequest<OdpowiedzGrupy>("POST", "/api/grupa/zalozyciel", { uzytkownik_id: uzytkownikId }),
  rozwiaz: () => apiRequest<OdpowiedzGrupy>("DELETE", "/api/grupa"),
};

export const platnosciApi = {
  kredyty: () => apiRequest<KredytyInfo>("GET", "/api/platnosci/kredyty"),
  /** Przedłużenie dostępu kwotą podaną przez użytkownika (w groszach). */
  doladowanie: (kwotaGr: number) =>
    apiRequest<{ url: string; tryb: string }>("POST", "/api/platnosci/doladowanie/checkout", {
      kwota_gr: kwotaGr,
    }),
  cennik: () => apiRequest<CennikInfo>("GET", "/api/platnosci/plany"),
  cennikPubliczny: () => apiRequest<CennikPubliczny>("GET", "/api/platnosci/cennik"),
  subskrypcja: () => apiRequest<SubskrypcjaInfo>("GET", "/api/platnosci/subskrypcja"),
  faktury: (odswiez = false) =>
    apiRequest<FakturaInfo[]>("GET", `/api/platnosci/faktury${odswiez ? "?odswiez=1" : ""}`),
  kupon: (kod: string) => apiRequest<KuponInfo>("POST", "/api/platnosci/kupon", { kod }),
  zakup: (plan: string, okres: Okres, kupon = "", zgody?: ZgodyZakupu) =>
    apiRequest<ZakupInfo>("POST", "/api/platnosci/checkout", { plan, okres, kupon, ...zgody }),
  /** Koszt przejścia na plan Grupa albo z niego — przed zmianą, bez żadnej zmiany w Stripe. */
  podgladZmiany: (plan: string, okres: Okres, miejsca: number) =>
    apiRequest<PodgladZmiany>("POST", "/api/platnosci/zmiana/podglad", { plan, okres, miejsca }),
  /** Zmiana planu z Grupą z rozliczeniem z podglądu (`znacznik`). */
  zmianaPlanu: (plan: string, okres: Okres, miejsca: number, znacznik: number) =>
    apiRequest<WynikZmiany>("POST", "/api/platnosci/zmiana", { plan, okres, miejsca, znacznik }),
  portal: () => apiRequest<{ url: string }>("POST", "/api/platnosci/portal"),
  rezygnacja: () => apiRequest<{ url: string }>("POST", "/api/platnosci/rezygnacja"),
  powrot: (sesja: string) => apiRequest<SubskrypcjaInfo>("POST", "/api/platnosci/powrot", { sesja }),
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

export const OPISY_FAKTURY: Record<string, string> = {
  paid: "Opłacona",
  open: "Do zapłaty",
  draft: "Szkic",
  void: "Anulowana",
  uncollectible: "Nieściągalna",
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

/** Nazwa okresu rozliczeniowego w zdaniu („rozliczenie roczne”). */
export function opisOkresu(okres: string): string {
  if (okres === "rok") return "rozliczenie roczne";
  if (okres === "miesiac") return "rozliczenie miesięczne";
  return "";
}

/** Kod planu, którego miesięczny zakres pracy jest punktem odniesienia krotności. */
export const KOD_PLANU_JEDNOSTKI = "osobisty";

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

/** Czy plan w danym okresie jest właśnie tym, który konto ma opłacony. */
export function planBiezacy(plan: PlanInfo, subskrypcja: SubskrypcjaInfo, okres: Okres): boolean {
  if (plan.kod !== subskrypcja.plan) return false;
  return !subskrypcja.ma_platny_plan || subskrypcja.okres === okres;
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
