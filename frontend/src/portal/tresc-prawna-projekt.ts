// Projekt dokumentów prawnych w wersji 1.4 — DO AKCEPTACJI (prawnik i właściciel), NIEOPUBLIKOWANY.
//
// Żadna strona portalu go nie importuje: /portal/regulamin, /portal/prywatnosc i /portal/cookies
// pokazują wersję z `tresc-prawna.ts` (test `tresc-prawna-projekt.test.ts` pilnuje obu warunków).
// Projekt to lista zmian „stare → nowe” nakładanych na tekst wersji obowiązującej, więc czyta się
// go jak korektę: przy każdej zmianie stoi zadanie planu napraw i powód, a decyzje, na które czeka
// każda z nich, zbiera docs/zgodnosc/PROJEKT-1.4.md. Zmiana, której „stare” nie występuje w tekście
// dokładnie raz, zatrzymuje budowę projektu — tak wychodzi rozjazd z wersją obowiązującą.
//
// Publikacja po akceptacji: nowe brzmienie rozdziałów przenosi się do `tresc-prawna.ts` (plik bez
// importów — witryna wczytuje go w izolacji), WERSJA = "1.4" i OBOWIAZUJE_OD = data co najmniej
// 14 dni od zapowiedzi (regulamin § 14), te same wartości w REGULAMIN_WERSJA i REGULAMIN_DATA
// (backend/nexus/portal/korespondencja.py), potem `nexus-cli zmiana-dokumentow` i eksport do witryny.

import { COOKIES, POLITYKA_PRYWATNOSCI, REGULAMIN, type DokumentPrawny } from "./tresc-prawna";

export const WERSJA_PROJEKTU = "1.4";
/** Data wejścia w życie ustala właściciel po opinii prawnika — co najmniej 14 dni od zapowiedzi. */
export const OBOWIAZUJE_OD_PROJEKTU = "do ustalenia";

export type KodDokumentu = "regulamin" | "prywatnosc" | "cookies";

export interface ZmianaProjektu {
  dokument: KodDokumentu;
  /** Identyfikator rozdziału (kotwica) w wersji obowiązującej. */
  sekcja: string;
  /** Zadanie planu napraw, z którego wynika zmiana. */
  zadanie: string;
  powod: string;
  /** Fragment wersji obowiązującej — musi wystąpić w rozdziale dokładnie raz. */
  stare: string;
  nowe: string;
}

const OBOWIAZUJACE: Record<KodDokumentu, DokumentPrawny> = {
  regulamin: REGULAMIN,
  prywatnosc: POLITYKA_PRYWATNOSCI,
  cookies: COOKIES,
};

export const ZMIANY: ZmianaProjektu[] = [
  // --- Z37: akceptacja regulaminu, kasa, okres rozliczeniowy -----------------------------------
  {
    dokument: "regulamin",
    sekcja: "konto",
    zadanie: "Z37",
    powod:
      "Rejestracja wymaga zaznaczenia akceptacji regulaminu (pole w formularzu, zapis wersji w rejestrze zgód).",
    stare: "1. Umowa o prowadzenie Konta zostaje zawarta z chwilą poprawnej rejestracji.",
    nowe:
      "1. Rejestracja wymaga akceptacji regulaminu. Umowa o prowadzenie Konta zostaje zawarta z chwilą poprawnej rejestracji; Usługodawca zapisuje wersję zaakceptowanego regulaminu i datę akceptacji.",
  },
  {
    dokument: "regulamin",
    sekcja: "plany",
    zadanie: "Z37",
    powod:
      "Kasa Stripe zbiera akceptację regulaminu przed zapłatą (consent_collection) — wymaga wdrożenia w torze płatności i ustawienia adresu regulaminu w panelu Stripe (D17).",
    stare: "4. Ceny i limity planów rozstrzyga serwer. Cena widoczna w kasie płatności jest ceną wiążącą.",
    nowe:
      "4. Ceny i limity planów rozstrzyga serwer. Cena widoczna w kasie płatności jest ceną wiążącą. Przed zapłatą Użytkownik akceptuje w kasie płatności regulamin w wersji obowiązującej w dniu zakupu.",
  },
  {
    dokument: "regulamin",
    sekcja: "plany",
    zadanie: "Z37",
    powod: "Planu rocznego nie ma w sprzedaży (cena_rok_gr = 0, do_kupienia.rok = false) — tylko okres miesięczny do czasu S54.",
    stare: "6. Subskrypcję rozlicza się w okresie miesięcznym albo rocznym, z góry, w złotych, i odnawia automatycznie na kolejny okres.",
    nowe: "6. Subskrypcję rozlicza się w okresie miesięcznym, z góry, w złotych, i odnawia automatycznie na kolejny okres.",
  },
  {
    dokument: "regulamin",
    sekcja: "koncowe",
    zadanie: "Z37",
    powod: "Numer i data nowej wersji.",
    stare: `Regulamin obowiązuje od ${REGULAMIN.obowiazujeOd}, wersja ${REGULAMIN.wersja}.`,
    nowe: `Regulamin obowiązuje od ${OBOWIAZUJE_OD_PROJEKTU}, wersja ${WERSJA_PROJEKTU}.`,
  },
  {
    dokument: "prywatnosc",
    sekcja: "kategorie",
    zadanie: "Z37",
    powod: "Nowa tabela portal_zgody (rejestr zgód) — kategoria danych musi mieć odpowiednik w polityce.",
    stare:
      "| Konto klienta portalu | adres poczty, hasło wyłącznie jako skrót Argon2, imię lub nazwa, nazwa firmy, wybrany plan, daty założenia, zmiany i ostatniego logowania | formularz rejestracji i profil |",
    nowe:
      "| Konto klienta portalu | adres poczty, hasło wyłącznie jako skrót Argon2, imię lub nazwa, nazwa firmy, wybrany plan, daty założenia, zmiany i ostatniego logowania | formularz rejestracji i profil |\n| Akceptacja regulaminu | wersja zaakceptowanego regulaminu i polityki prywatności, brzmienie zaznaczonego pola, data akceptacji | formularz rejestracji, a przy zakupie planu — kasa płatności |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "podstawy",
    zadanie: "Z37",
    powod: "Cel i podstawa zapisu akceptacji regulaminu.",
    stare:
      "| Potwierdzenie, że adres poczty należy do Ciebie | adres poczty, skrót tokenu jednorazowego, daty | art. 6 ust. 1 lit. b RODO — wykonanie umowy |",
    nowe:
      "| Potwierdzenie, że adres poczty należy do Ciebie | adres poczty, skrót tokenu jednorazowego, daty | art. 6 ust. 1 lit. b RODO — wykonanie umowy |\n| Wykazanie, na jakich warunkach zawarto umowę | wersja zaakceptowanego regulaminu i polityki, brzmienie pola, data akceptacji | art. 6 ust. 1 lit. b RODO — zawarcie umowy oraz art. 6 ust. 1 lit. f RODO — prawnie uzasadniony interes w obronie przed roszczeniami |",
  },
  {
    dokument: "prywatnosc",
    sekcja: "okresy",
    zadanie: "Z37",
    powod: "Okres przechowywania zapisu akceptacji — dziś usuwany razem z kontem (konta.usun_konto).",
    stare:
      "| Token potwierdzenia adresu poczty | do użycia albo do wygaśnięcia (24 godziny) |",
    nowe:
      "| Token potwierdzenia adresu poczty | do użycia albo do wygaśnięcia (24 godziny) |\n| Zapis akceptacji regulaminu | do usunięcia konta; usunięcie konta kasuje także zapisy akceptacji |",
  },
];

function zastosuj(kod: KodDokumentu): DokumentPrawny {
  const dokument = OBOWIAZUJACE[kod];
  const sekcje = dokument.sekcje.map((sekcja) => ({ ...sekcja }));
  for (const zmiana of ZMIANY.filter((pozycja) => pozycja.dokument === kod)) {
    const sekcja = sekcje.find((pozycja) => pozycja.id === zmiana.sekcja);
    if (!sekcja) throw new Error(`Projekt 1.4 (${zmiana.zadanie}): brak rozdziału „${zmiana.sekcja}” w dokumencie ${kod}.`);
    const wystapienia = sekcja.tresc.split(zmiana.stare).length - 1;
    if (wystapienia !== 1) {
      throw new Error(
        `Projekt 1.4 (${zmiana.zadanie}): fragment „${zmiana.stare.slice(0, 60)}…” występuje w rozdziale ` +
          `„${zmiana.sekcja}” ${wystapienia} razy zamiast raz — wersja obowiązująca się zmieniła.`,
      );
    }
    sekcja.tresc = sekcja.tresc.replace(zmiana.stare, () => zmiana.nowe);
  }
  return { ...dokument, wersja: WERSJA_PROJEKTU, obowiazujeOd: OBOWIAZUJE_OD_PROJEKTU, sekcje };
}

export const REGULAMIN_PROJEKT = zastosuj("regulamin");
export const POLITYKA_PRYWATNOSCI_PROJEKT = zastosuj("prywatnosc");
export const COOKIES_PROJEKT = zastosuj("cookies");
