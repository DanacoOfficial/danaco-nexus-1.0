// Przelicznik planów jako obietnica: ile więcej pracy daje wyższy plan i przedłużenie dostępu (karta 6.3).
//
// Klient widzi obietnicę względną („5 razy więcej pracy”, „+150% zakresu”), a nie opis rozliczeń.
// Liczby wynikają wyłącznie z księgi rozliczeń (`docs/platnosci/KREDYTY.md`) i z cennika serwera
// (`GET /api/platnosci/cennik`): zakres pracy planu, kwoty przedłużenia i ceny planów. Nic tu nie
// jest wpisane na sztywno poza jednym mnożnikiem, który pilnuje test
// (`__tests__/przelicznik.test.ts` czyta `backend/nexus/platnosci/kredyty.py`).
//
// Jednostką jest miesięczny zakres pracy planu Osobistego. Liczby bezwzględne (ile skanów, ile
// godzin nagrań) zależą od zmierzonego zużycia typowych zadań – pomiar koszyka zadań
// (`docs/platnosci/pomiar-koszyka.md`) jeszcze nie został wykonany, więc strona ich nie podaje.
//
// Słowo „kredyt” nie wychodzi do klienta: jednostka rozliczeniowa jest nasza, nie użytkownika.

import { kwota, type CennikPubliczny, type PlanInfo } from "../platnosci/api";

/** Ile jednostek zakresu pracy daje złotówka przedłużenia dostępu – lustro `KREDYTY_ZA_ZLOTOWKE` z modułu kredytów Nexus Home. */
export const ZAKRES_ZA_ZLOTOWKE = 30;

/** Plan, którego miesięczny zakres jest jednostką przelicznika. */
export const PLAN_JEDNOSTKI = "osobisty";
/** Plan, który ma zakres będący wielokrotnością jednostki. */
export const PLAN_WIEKSZY = "pro";

/** Liczba z przecinkiem dziesiętnym, bez zbędnego „,0”. */
export function liczbaPL(wartosc: number): string {
  const zaokraglona = Math.round(wartosc * 10) / 10;
  return String(zaokraglona).replace(".", ",");
}

export function planWedlugKodu(cennik: CennikPubliczny | null, kod: string): PlanInfo | undefined {
  return cennik?.plany.find((plan) => plan.kod === kod);
}

/** Ile razy zakres planu większego jest większy od zakresu planu Osobistego (tylko liczby całkowite). */
export function krotnoscZakresu(wiekszy: PlanInfo | undefined, jednostka: PlanInfo | undefined): number | null {
  if (!wiekszy || !jednostka || jednostka.kredyty_okresowo <= 0) return null;
  const krotnosc = wiekszy.kredyty_okresowo / jednostka.kredyty_okresowo;
  return Number.isInteger(krotnosc) && krotnosc > 1 ? krotnosc : null;
}

/** Ile razy cena planu większego jest wyższa od ceny planu Osobistego (null bez obu cen). */
export function stosunekCen(wiekszy: PlanInfo | undefined, jednostka: PlanInfo | undefined): number | null {
  if (!wiekszy || !jednostka || jednostka.cena_miesiac_gr <= 0 || wiekszy.cena_miesiac_gr <= 0) return null;
  return wiekszy.cena_miesiac_gr / jednostka.cena_miesiac_gr;
}

/** Jaką częścią miesięcznego zakresu planu Osobistego jest przedłużenie dostępu za `kwotaGr` (1 = cały zakres). */
export function udzialPrzedluzenia(kwotaGr: number, jednostka: PlanInfo | undefined): number | null {
  if (!jednostka || jednostka.kredyty_okresowo <= 0 || kwotaGr <= 0) return null;
  return (kwotaGr * ZAKRES_ZA_ZLOTOWKE) / 100 / jednostka.kredyty_okresowo;
}

/** Udział w procentach: „15%”, „150%” – powyżej stu procent to więcej niż jeden miesięczny zakres. */
export function opisUdzialu(udzial: number): string {
  return `${Math.round(udzial * 100)}%`;
}

/**
 * Zdanie reklamowe nad przelicznikiem: obietnica krotności z cennika serwera, bez opisu miary.
 * Pusty napis, gdy cennik nie pozwala policzyć całkowitej krotności.
 */
export function obietnicaPrzelicznika(cennik: CennikPubliczny | null): string {
  const wiekszy = planWedlugKodu(cennik, PLAN_WIEKSZY);
  const krotnosc = krotnoscZakresu(wiekszy, planWedlugKodu(cennik, PLAN_JEDNOSTKI));
  if (!wiekszy || !krotnosc) return "";
  return `Zacznij od planu Osobistego, a w planie ${wiekszy.nazwa} zrobisz ${razy(krotnosc)} więcej w każdym miesiącu. Gdy potrzebujesz więcej, przedłużysz dostęp w dowolnej chwili.`;
}

/** Krotność w zdaniu: „5 razy”, „2,8 raza”. */
export function razy(wartosc: number): string {
  const zaokraglona = Math.round(wartosc * 10) / 10;
  return Number.isInteger(zaokraglona) ? `${zaokraglona} razy` : `${liczbaPL(zaokraglona)} raza`;
}

/** Jedno zdanie o planie Pro: ile razy więcej pracy za ile razy wyższą cenę; pusty napis bez danych. */
export function zdanieOPlanieWiekszym(cennik: CennikPubliczny | null): string {
  const jednostka = planWedlugKodu(cennik, PLAN_JEDNOSTKI);
  const wiekszy = planWedlugKodu(cennik, PLAN_WIEKSZY);
  const krotnosc = krotnoscZakresu(wiekszy, jednostka);
  if (!krotnosc || !wiekszy) return "";
  const cena = stosunekCen(wiekszy, jednostka);
  const wCenie = cena ? ` za cenę wyższą ${razy(cena)}` : "";
  return `Plan ${wiekszy.nazwa} daje ${razy(krotnosc)} więcej pracy w miesiącu${wCenie}.`;
}

export interface WierszPrzelicznika {
  klucz: string;
  /** Co klient płaci: „89 zł miesięcznie”, „20–200 zł jednorazowo”. */
  cena: string;
  /** Co za to dostaje: obietnica względna wobec planu Osobistego. */
  zakres: string;
  /** Który plan albo która płatność. */
  podpis: string;
}

/**
 * Wiersze przelicznika: każdy plan i przedłużenie dostępu z odpowiednikiem liczbowym.
 * Pusta lista, gdy cennik nie zawiera planu Osobistego (nie ma wtedy jednostki).
 */
export function wierszePrzelicznika(cennik: CennikPubliczny | null): WierszPrzelicznika[] {
  const jednostka = planWedlugKodu(cennik, PLAN_JEDNOSTKI);
  if (!cennik || !jednostka || jednostka.kredyty_okresowo <= 0) return [];
  const waluta = cennik.waluta;
  const wiersze: WierszPrzelicznika[] = [];
  const cenaPlanu = (plan: PlanInfo) => (plan.cena_miesiac_gr > 0 ? `${kwota(plan.cena_miesiac_gr, waluta)} miesięcznie` : "");

  wiersze.push({
    klucz: jednostka.kod,
    podpis: `Plan ${jednostka.nazwa}`,
    cena: cenaPlanu(jednostka),
    zakres: "Pełny miesiąc pracy z Nexusem na start",
  });

  const wiekszy = planWedlugKodu(cennik, PLAN_WIEKSZY);
  const krotnosc = krotnoscZakresu(wiekszy, jednostka);
  if (wiekszy && krotnosc) {
    wiersze.push({
      klucz: wiekszy.kod,
      podpis: `Plan ${wiekszy.nazwa}`,
      cena: cenaPlanu(wiekszy),
      zakres: `${razy(krotnosc)} więcej pracy w każdym miesiącu`,
    });
  }

  const grupa = cennik.plany.find((plan) => plan.oplata_za_miejsce);
  if (grupa && wiekszy && krotnosc && grupa.kredyty_okresowo === wiekszy.kredyty_okresowo) {
    wiersze.push({
      klucz: grupa.kod,
      podpis: `Plan ${grupa.nazwa}`,
      cena: cenaPlanu(grupa),
      zakres: `${razy(krotnosc)} więcej pracy, wspólnej dla całej grupy`,
    });
  }

  const kwoty = [...(cennik.doladowania_gr ?? [])].sort((a, b) => a - b);
  if (kwoty.length > 0) {
    const najmniej = udzialPrzedluzenia(kwoty[0], jednostka);
    const najwiecej = udzialPrzedluzenia(kwoty[kwoty.length - 1], jednostka);
    if (najmniej !== null && najwiecej !== null) {
      wiersze.push({
        klucz: "przedluzenie",
        podpis: "Przedłużenie dostępu",
        cena: `${(kwoty[0] / 100).toLocaleString("pl-PL")}–${kwota(kwoty[kwoty.length - 1], waluta)} jednorazowo`,
        zakres: `Od +${opisUdzialu(najmniej)} do +${opisUdzialu(najwiecej)} zakresu pracy`,
      });
    }
  }
  return wiersze;
}

/** Najniższa miesięczna cena planu w sprzedaży, w groszach (null bez cennika, sprzedaży albo cen). */
export function najnizszaCenaMiesieczna(cennik: CennikPubliczny | null): number | null {
  if (!cennik?.sprzedaz_aktywna) return null;
  const ceny = cennik.plany.filter((plan) => !plan.bezplatny && plan.cena_miesiac_gr > 0).map((plan) => plan.cena_miesiac_gr);
  return ceny.length > 0 ? Math.min(...ceny) : null;
}

/**
 * Zdanie z kwotami wszystkich planów w sprzedaży, np. „Osobisty kosztuje 89 zł, Pro 249 zł, a Grupa
 * 249 zł za plan i 49 zł za każdą osobę (co najmniej 2) – najmniejsza grupa płaci 347 zł miesięcznie.”
 * Kwoty pochodzą z `GET /api/platnosci/cennik`; pusty napis, gdy sprzedaży albo cen nie ma.
 */
export function zdanieOCenachPlanow(cennik: CennikPubliczny | null): string {
  if (!cennik?.sprzedaz_aktywna) return "";
  const plany = cennik.plany.filter((plan) => !plan.bezplatny && plan.cena_miesiac_gr > 0);
  if (plany.length === 0) return "";
  const waluta = cennik.waluta;
  let najmniejszaGrupa = "";
  const czesci = plany.map((plan, indeks) => {
    const zaMiejsce = plan.cena_miejsca_miesiac_gr ?? 0;
    const poczatek = indeks === 0 ? `${plan.nazwa} kosztuje` : indeks === plany.length - 1 ? `a ${plan.nazwa}` : plan.nazwa;
    if (!plan.oplata_za_miejsce || zaMiejsce <= 0) return `${poczatek} ${kwota(plan.cena_miesiac_gr, waluta)}`;
    const najmniej = plan.miejsca_min ?? 1;
    const razem = plan.cena_miesiac_gr + zaMiejsce * najmniej;
    if (najmniej > 1) najmniejszaGrupa = ` – najmniejsza grupa płaci ${kwota(razem, waluta)} miesięcznie`;
    const minimum = najmniej > 1 ? ` (co najmniej ${najmniej})` : "";
    return `${poczatek} ${kwota(plan.cena_miesiac_gr, waluta)} za plan i ${kwota(zaMiejsce, waluta)} za każdą osobę${minimum}`;
  });
  return `${czesci.join(", ")}${najmniejszaGrupa}.`;
}
