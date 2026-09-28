// Treści portalu z eksportu aplikacji (nexus-cli eksport-tresci-portalu, format wersja 1).
//
// Plik wskazuje zmienna TRESCI_PORTALU (wydania/zbuduj.sh podaje świeży eksport); bez niej budowa
// bierze migawkę z repozytorium (tresci/tresci-portalu.json). Kolejność pozycji jest kolejnością
// spisu z aplikacji i tak zostaje na listach.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderuj, tekst } from "./markdown.js";

export const RODZAJE = {
  blog: { sciezka: "/portal/blog", nazwa: "Blog", nazwaPozycji: "Wpis", opis: "Nowości, wydania i zmiany w Danaco Nexus." },
  wiedza: { sciezka: "/portal/wiedza", nazwa: "Centrum wiedzy", nazwaPozycji: "Poradnik", opis: "Poradniki: jak zlecać Nexusowi zadania, żeby wynik był od razu dobry." },
  dokumentacja: { sciezka: "/portal/dokumentacja", nazwa: "Dokumentacja", nazwaPozycji: "Rozdział", opis: "Jak działa aplikacja Nexus: pierwsze uruchomienie, zlecanie zadań, pliki, poczta, praca głosem i urządzenia." },
  strona: { sciezka: "/portal/s", nazwa: "Strony", nazwaPozycji: "Strona", opis: "" },
};

const ADRES = /^[a-z0-9][a-z0-9-]{0,119}$/;

function wczytaj() {
  const plik = resolve(process.cwd(), process.env.TRESCI_PORTALU || "tresci/tresci-portalu.json");
  const dane = JSON.parse(readFileSync(plik, "utf8"));
  if (dane.wersja !== 1) throw new Error(`Eksport treści w nieznanej wersji ${dane.wersja} (${plik})`);
  const wynik = {};
  for (const rodzaj of Object.keys(RODZAJE)) {
    const pozycje = dane.rodzaje?.[rodzaj];
    if (!Array.isArray(pozycje)) throw new Error(`Eksport treści bez rodzaju „${rodzaj}” (${plik})`);
    wynik[rodzaj] = pozycje.map((p) => {
      if (!ADRES.test(p.slug)) throw new Error(`Niepoprawny adres pozycji ${rodzaj}/${p.slug}`);
      const { html, naglowki } = renderuj(p.body);
      const czysty = tekst(p.body);
      return {
        rodzaj,
        adres: p.slug,
        sciezka: `${RODZAJE[rodzaj].sciezka}/${p.slug}`,
        tytul: p.title,
        zajawka: p.excerpt || czysty.slice(0, 200),
        autor: p.author || "",
        znaczniki: p.tags ?? [],
        opublikowano: p.published_at || p.created_at,
        zmieniono: p.updated_at || p.published_at || p.created_at,
        seo: p.seo ?? {},
        html,
        naglowki,
        slowa: czysty ? czysty.split(" ").length : 0,
      };
    });
  }
  return wynik;
}

let pamiec;
/** Wszystkie treści, pogrupowane według rodzaju (wczytane raz na budowę). */
export function tresci() {
  pamiec ??= wczytaj();
  return pamiec;
}

export const pozycje = (rodzaj) => tresci()[rodzaj];

/** Najnowsze pozycje rodzaju według daty publikacji. */
export function najnowsze(rodzaj, ile) {
  return [...pozycje(rodzaj)].sort((a, b) => b.opublikowano.localeCompare(a.opublikowano)).slice(0, ile);
}

/** Wszystkie pozycje wszystkich rodzajów (mapa witryny, kanały). */
export const wszystkie = () => Object.values(tresci()).flat();

/** Czy pozycja ma być pominięta przez roboty (SEO z panelu aplikacji). */
export const bezIndeksu = (p) => Boolean(p.seo?.noindex);

const MIESIACE = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];

/** Data po polsku: 24 września 2026 (strefa Europe/Warsaw). */
export function data(iso) {
  const czesci = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)).split("-");
  return `${Number(czesci[2])} ${MIESIACE[Number(czesci[1]) - 1]} ${czesci[0]}`;
}

/** Data w formacie atrybutu datetime (RRRR-MM-DD, strefa Europe/Warsaw). */
export const dataMaszynowa = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** Szacowany czas czytania w minutach (200 słów na minutę, co najmniej 1). */
export const czasCzytania = (p) => Math.max(1, Math.round(p.slowa / 200));
