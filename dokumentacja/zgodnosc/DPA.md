# Umowy powierzenia i instrumenty przekazania poza EOG

| | |
|---|---|
| **Status** | Tabela stanu — **żadna umowa nie jest dziś udokumentowana**. Akceptacja czeka na decyzję właściciela (rozdz. 3) |
| **Data** | 2026-10-12 |
| **Dokument nadrzędny** | [Rejestr czynności](REJESTR-CZYNNOSCI.md) — „przekazanie treści do modelu”, „sprzedaż planów”, „powiadomienia”, „rozmowa głosowa” |
| **Zasada** | Tu zapisujemy wersję i datę zaakceptowanej umowy oraz instrument przekazania poza EOG, bez poufnych treści umów |

Umowę powierzenia (art. 28 RODO) akceptuje właściciel w panelu albo w umowie z dostawcą — to działanie na koncie
zewnętrznym, poza zakresem prac zespołu. Po akceptacji uzupełnia się kolumny „Wersja i data” oraz „Instrument”,
a w rejestrze czynności i w polityce prywatności (rozdz. 7) wpisuje się instrument zamiast zdania ogólnego.

## 1. Stan umów

| Dostawca | Rola wobec Danaco | Co przetwarza (czynność) | Co zaakceptować | Wersja i data | Instrument przekazania poza EOG | Stan |
|---|---|---|---|---|---|---|
| Anthropic PBC | podmiot przetwarzający | treść bieżącego zadania, wyniki narzędzi, historia rozmowy; treść SMS i ekranu, jeśli użytkownik je wyśle („szkice SMS”, „zawartość ekranu telefonu”) | umowę powierzenia właściwą dla rodzaju konta, na którym działa silnik — patrz rozdz. 2 | — | do wpisania z umowy | **czeka na decyzję (rozdz. 3)** |
| Google (Cloud Speech-to-Text i Text-to-Speech) | podmiot przetwarzający | nagranie wypowiedzi i tekst czytany na głos, gdy na serwerze jest klucz Google Cloud | umowę powierzenia usług Google Cloud dla projektu, z którego pochodzi klucz (`dane/app/google-api-key`) | — | do wpisania z umowy (standardowe klauzule umowne albo decyzja o odpowiednim stopniu ochrony) | **czeka na decyzję (rozdz. 3)** |
| Stripe | podmiot przetwarzający przy obsłudze płatności | dane zakupu i rozliczenia planu (płatności prowadzi Nexus Home; Nexus nie rozmawia ze Stripe — umowa dotyczy platformy) | umowę powierzenia Stripe w ramach umowy o świadczenie usług płatniczych na koncie wspólnym z danaco-lex.pl i e-kancelaria.app | — | do wpisania z umowy | **czeka na decyzję (rozdz. 3)** |
| Dostawca serwera (ns341156) | podmiot przetwarzający (hosting) | wszystkie dane zapisane na serwerze | umowę powierzenia w warunkach dostawcy serwera | — | nie dotyczy — serwer stoi we Francji ([LOKALIZACJA-SERWERA.md](LOKALIZACJA-SERWERA.md), trasa pakietów z 29.09.2026; nazwę centrum danych potwierdza właściciel) | **czeka na decyzję (rozdz. 3)** — dostawcy serwera nie wymieniają dziś ani rejestr, ani polityka |
| Usługi powiadomień przeglądarek (np. Google, Mozilla, Apple, Microsoft) | odbiorca techniczny | adres punktu odbioru i zaszyfrowana treść powiadomienia | nie dotyczy — usługę wybiera przeglądarka użytkownika | — | zależnie od przeglądarki | opis w rejestrze wystarcza (do potwierdzenia przez radcę) |

## 2. Silnik: rodzaj konta rozstrzyga o umowie

Stan z 28.09.2026 (fakty, bez oceny): silnik pracuje na kilku kontach subskrypcyjnych z przełączaniem na kolejne
konto po limicie (`backend/nexus/agent/konta.py`, tokeny w `claude-profil/oauth-tokeny/`, wydanie `755c39e`).
Warunki kont subskrypcyjnych i warunki komercyjnego dostępu przez klucz API to różne umowy; od rodzaju konta
zależy, czy obowiązuje umowa powierzenia i czy przekazane treści mogą posłużyć do rozwoju modeli. Rozstrzygnięcie
należy do właściciela (wybór rodzaju konta dla silnika; zadanie wykreślone z planu napraw 28.09.2026).

## 3. Decyzje właściciela

1. Akceptacja umów powierzenia z rozdz. 1 — kto akceptuje i kiedy; po akceptacji wpis wersji i daty.
2. Powołanie inspektora ochrony danych albo zapis, dlaczego nie jest wymagany (art. 37 RODO).
3. Ocena skutków dla ochrony danych (art. 35 RODO) — czy przeprowadzić dla pracy agenta na materiałach
   użytkownika („praca agenta na materiałach”, „przekazanie treści do modelu”), wizerunku i zawartości ekranu telefonu, i kto ją wykona.
