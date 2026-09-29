# Słownik wezwań do działania

| | |
|---|---|
| **Zasada** | Jedno działanie — jedno brzmienie: w aplikacji, w portalu, na stronie produktu i na witrynie |
| **Źródło** | Audyt lejka, raport 03, rozdz. 4.5 (plan lejka S31) |
| **Data** | 2026-09-29 |
| **Kontrola** | `frontend/src/__tests__/wezwania.test.ts` — brzmienia wycofane nie mogą wrócić do kodu |

## 1. Brzmienia

| Działanie | Brzmienie | Dokąd prowadzi | Gdzie |
|---|---|---|---|
| Wejście bez rejestracji | „Wypróbuj bez rejestracji” (w nagłówku skrót „Wypróbuj”) | `/wyprobuj` | przyciski i odsyłacze strony produktu i portalu, menu, stopka |
| Zakup — gość | „Wybierz plan Osobisty” / „Wybierz plan Pro” / „Wybierz plan Grupa” | rejestracja z planem, potem kasa (`adresZakupu`) | karty planów na stronie produktu i w cenniku portalu |
| Zakup — zalogowany | „Wybierz plan …” | `/m/platnosci` z wybranym planem | karty planów, pasek planu |
| Rejestracja | „Załóż konto” | `/portal/konto?widok=rejestracja` | ekran logowania, pasek konta próbnego, nagłówek portalu |
| Logowanie | „Zaloguj się” | `/zaloguj` | nagłówek, strona konta portalu |
| Wejście zalogowanego do okna | „Otwórz aplikację” | `/czat` | nagłówek po zalogowaniu |
| Instalacja okna | „Zainstaluj aplikację” | monit instalacji | sekcja „Instalacja”, aplikacja po zalogowaniu |
| Rozliczenia | „Twój plan” | `/m/platnosci` | nawigacja, pomoc, strona konta |
| Doładowanie | „Doładuj” (przy wyczerpaniu: „Doładuj od 20 zł”) | ekran doładowania | pasek i komunikat wyczerpania |
| Zmiana planu | „Zmień plan” | wybór planu | pasek i komunikat wyczerpania |
| Kontakt | „Napisz do nas” | `/portal/kontakt` | stopka, pytania |

## 2. Brzmienia wycofane

„Wejdź bez rejestracji”, „Otwórz aplikację bez rejestracji”, „Wejdź na /wyprobuj” (jako odsyłacz),
„Kup w aplikacji”, „Zaloguj się do portalu”. Test treści pilnuje pierwszych czterech w kodzie aplikacji.

## 3. Wyjątki

- **„Przepisz pierwszy skan”** (główna portalu) — wezwanie kontekstowe do konkretnego zadania; zostaje, a po S34
  (pierwsze uruchomienie z gotowymi plikami) otwiera rozmowę z przykładowym skanem.
- **Zdania opisowe z adresem**, np. „Wejdź na /wyprobuj i zleć jedno własne zadanie…” (Funkcje, Narzędzia w portalu),
  gdy tuż pod nimi stoi przycisk „Wypróbuj bez rejestracji” — to objaśnienie, nie drugie wezwanie.
- **Przycisk instalacji w nagłówku strony produktu** — skrót „Zainstaluj” (szerokość paska na telefonie).
- **Wezwania zależne od stanu**: „Zaloguj się” / „Otwórz aplikację” na stronie produktu wybiera `sladLogowania.ts`
  (ślad wcześniejszego logowania w tej przeglądarce).

## 4. Witryna

Witryna stosuje ten sam słownik (plan lejka S30, inne repozytorium). Źródłem brzmień jest ta tabela.
