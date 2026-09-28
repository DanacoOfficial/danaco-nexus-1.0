// Wartości pochodne cennika: kwoty, liczby kredytów i opisy przestrzeni liczone z src/dane/cennik.json.
// Żadna strona nie wpisuje kwoty ani liczby kredytów ręcznie — inaczej zmiana ceny wymagałaby
// szukania jej po układzie.

import cennik from "../dane/cennik.json" with { type: "json" };

const TWARDA_SPACJA = " ";

/** Liczba z odstępem tysięcy jak w polskim zapisie: 4 000, 20 000 (od 1000 wzwyż). */
export function liczba(wartosc) {
  const tekst = String(Math.round(wartosc));
  if (Math.abs(wartosc) < 1000) return tekst;
  return tekst.replace(/\B(?=(\d{3})+(?!\d))/g, TWARDA_SPACJA);
}

/** Forma liczebnika: 1 kredyt, 2–4 kredyty, 5+ kredytów (z wyjątkiem 12–14). */
export function odmiana(wartosc, [jeden, kilka, wiele]) {
  const n = Math.abs(Math.round(wartosc));
  if (n === 1) return jeden;
  const jednosci = n % 10;
  const setki = n % 100;
  if (jednosci >= 2 && jednosci <= 4 && !(setki >= 12 && setki <= 14)) return kilka;
  return wiele;
}

export const zl = (kwota) => `${liczba(kwota)}${TWARDA_SPACJA}zł`;
export const kredyty = (n) => `${liczba(n)}${TWARDA_SPACJA}${odmiana(n, ["kredyt", "kredyty", "kredytów"])}`;
export const osoby = (n) => `${n}${TWARDA_SPACJA}${odmiana(n, ["osoba", "osoby", "osób"])}`;
export const uzytkownicy = (n) => `${n}${TWARDA_SPACJA}${odmiana(n, ["użytkownik", "użytkowników", "użytkowników"])}`;

export const PLANY = cennik.plany;
export const WALUTA = cennik.waluta;
export const DOLADOWANIE = cennik.doladowanie;
export const plan = (kod) => PLANY.find((p) => p.kod === kod);

/** Czy plan ma opłatę za każdego użytkownika (Grupa). */
export const zaUzytkownika = (p) => typeof p.cenaZaUzytkownika === "number";

/** Miesięczna kwota planu dla podanej liczby użytkowników (dla planów bez opłaty za osobę — cena planu). */
export function cenaMiesieczna(p, ileOsob = p.minUzytkownikow ?? 1) {
  return zaUzytkownika(p) ? p.cena + p.cenaZaUzytkownika * ileOsob : p.cena;
}

/** Najniższa możliwa kwota miesięczna planu (Grupa: przy minimalnej liczbie użytkowników). */
export const cenaOd = (p) => cenaMiesieczna(p, p.minUzytkownikow ?? 1);

/** „1 GB” albo „2 GB wspólne dla grupy”. */
export function przestrzen(p) {
  const gb = `${liczba(p.przestrzenGb)}${TWARDA_SPACJA}GB`;
  return p.wspolneDlaGrupy ? `${gb} wspólne dla grupy` : gb;
}

/** Krótki opis okresu próbnego albo pusty napis. */
export function okresProbny(p) {
  if (!p.okresProbny) return "";
  return `${p.okresProbny.dni} dni próbnych z przydziałem ${kredyty(p.okresProbny.kredyty)}`;
}

/** Pakiety doładowania: kwota i liczba kredytów. */
export function pakiety() {
  return DOLADOWANIE.kwoty.map((kwota) => ({ kwota, kredyty: kwota * DOLADOWANIE.kredytowZaZlotowke }));
}

/** Zdanie o przestrzeni kont we wszystkich planach — do pytań i sekcji prywatności. */
export function przestrzenPlanow() {
  const czesci = PLANY.map((p) => {
    const gb = `${liczba(p.przestrzenGb)}${TWARDA_SPACJA}GB`;
    return p.wspolneDlaGrupy ? `${gb} wspólne dla całej grupy ${p.wPlanie}` : `${gb} ${p.wPlanie}`;
  });
  return czesci.length > 1 ? `${czesci.slice(0, -1).join(", ")} i ${czesci.at(-1)}` : czesci[0];
}

/** Zdanie o cenach wszystkich planów — do pytań i opisów. */
export function cenyPlanow() {
  return PLANY.map((p) => {
    if (zaUzytkownika(p)) {
      return `${p.nazwa} — ${zl(p.cena)} miesięcznie oraz ${zl(p.cenaZaUzytkownika)} za każdego użytkownika (co najmniej ${p.minUzytkownikow})`;
    }
    return `${p.nazwa} — ${zl(p.cena)} miesięcznie`;
  }).join(", ");
}
