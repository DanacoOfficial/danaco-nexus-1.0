// Mapa witryny: jedno źródło odsyłaczy paska, menu na telefonie, stopki i strony 404
// dla strony produktu i portalu. Adresy portalu idą z trasownika (`portal/trasy.ts`),
// więc zmiana ścieżki nie zostawia martwego odsyłacza w żadnym z tych miejsc.

import { sciezka } from "../portal/trasy";
import { SCIEZKA } from "../shell/route";

export interface Odsylacz {
  etykieta: string;
  adres: string;
}

/** Gdzie stoi pasek albo stopka: kotwice strony produktu działają w miejscu tylko na niej samej. */
export type Miejsce = "produkt" | "portal";

/** Kotwica sekcji strony produktu: w miejscu na niej samej, z każdej innej strony przez „/”. */
export function kotwica(id: string, miejsce: Miejsce): string {
  return miejsce === "produkt" ? `#${id}` : `/#${id}`;
}

/** Sekcje strony produktu w pasku: kolejność jak na stronie. */
export const SEKCJE_PRODUKTU = [
  { id: "przyklady", etykieta: "Przykłady" },
  { id: "funkcje", etykieta: "Funkcje" },
  { id: "jak-dziala", etykieta: "Jak działa" },
  { id: "prywatnosc", etykieta: "Prywatność" },
  { id: "instalacja", etykieta: "Instalacja" },
  { id: "cennik", etykieta: "Cennik" },
  { id: "pytania", etykieta: "Pytania" },
];

/** Strony portalu w pasku. */
export const STRONY_PORTALU: Odsylacz[] = [
  { etykieta: "Oferta", adres: sciezka("oferta") },
  { etykieta: "Funkcje", adres: sciezka("funkcje") },
  { etykieta: "Zastosowania", adres: sciezka("zastosowania") },
  { etykieta: "Narzędzia", adres: sciezka("narzedzia") },
  { etykieta: "Cennik", adres: sciezka("cennik") },
];

/** Materiały – w pasku portalu pod jednym rozwijanym przyciskiem. */
export const MATERIALY: Odsylacz[] = [
  { etykieta: "Dokumentacja", adres: sciezka("dokumentacja") },
  { etykieta: "Blog", adres: sciezka("blog") },
  { etykieta: "Centrum wiedzy", adres: sciezka("wiedza") },
  { etykieta: "Szukaj", adres: sciezka("szukaj") },
];

/** Dokumenty, do których gość musi trafić z każdej strony (RODO, art. 13). */
export const ODSYLACZE_PRAWNE: Odsylacz[] = [
  { etykieta: "Polityka prywatności", adres: sciezka("prywatnosc") },
  { etykieta: "Regulamin", adres: sciezka("regulamin") },
  { etykieta: "Pliki cookie", adres: sciezka("cookies") },
];

/** Kolumny stopki – te same na każdej stronie witryny i na stronie 404. */
export function kolumnyStopki(miejsce: Miejsce): { tytul: string; pozycje: Odsylacz[] }[] {
  return [
    {
      tytul: "Produkt",
      pozycje: [
        { etykieta: "Przykłady", adres: kotwica("przyklady", miejsce) },
        { etykieta: "Funkcje", adres: sciezka("funkcje") },
        { etykieta: "Jak działa", adres: kotwica("jak-dziala", miejsce) },
        { etykieta: "Zastosowania", adres: sciezka("zastosowania") },
        { etykieta: "Narzędzia", adres: sciezka("narzedzia") },
        { etykieta: "Instalacja", adres: kotwica("instalacja", miejsce) },
      ],
    },
    {
      tytul: "Plany i konto",
      pozycje: [
        { etykieta: "Cennik", adres: sciezka("cennik") },
        { etykieta: "Oferta", adres: sciezka("oferta") },
        { etykieta: "Konto klienta", adres: sciezka("konto") },
        { etykieta: "Panel klienta", adres: sciezka("panel") },
        { etykieta: "Wypróbuj bez rejestracji", adres: SCIEZKA.piaskownica },
        { etykieta: "Pytania", adres: kotwica("pytania", miejsce) },
      ],
    },
    {
      tytul: "Materiały",
      pozycje: [
        { etykieta: "Portal", adres: sciezka("glowna") },
        { etykieta: "Dokumentacja", adres: sciezka("dokumentacja") },
        { etykieta: "Centrum wiedzy", adres: sciezka("wiedza") },
        { etykieta: "Blog", adres: sciezka("blog") },
        { etykieta: "O Danaco Nexus", adres: sciezka("strona", "o-danaco-nexus") },
        { etykieta: "Szukaj", adres: sciezka("szukaj") },
      ],
    },
    {
      tytul: "Firma",
      pozycje: [
        { etykieta: "Danaco Group", adres: "https://danaco-group.pl" },
        { etykieta: "Kontakt", adres: sciezka("kontakt") },
        { etykieta: "Pomoc", adres: "mailto:support@danaco-nexus.pl" },
        { etykieta: "Kanał Atom", adres: "/portal/atom.xml" },
        { etykieta: "Mapa witryny", adres: "/sitemap.xml" },
      ],
    },
  ];
}
