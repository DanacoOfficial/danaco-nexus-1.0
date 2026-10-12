# Umowy powierzenia i instrumenty przekazania poza EOG

| | |
|---|---|
| **Status** | Model przyjęty decyzją właściciela z 12.10.2026: standardowe umowy powierzenia dostawców przyjmuje użytkownik polem wyboru przy zakładaniu konta w Nexus Home. Pole i zapis akceptacji prowadzi Nexus Home; wersje umów i instrumenty przekazania do wpisania po wdrożeniu pola (rozdz. 2) |
| **Data** | 2026-10-12 |
| **Dokument nadrzędny** | [Rejestr czynności](REJESTR-CZYNNOSCI.md) — „przekazanie treści do modelu”, „sprzedaż planów”, „powiadomienia”, „rozmowa głosowa” |
| **Zasada** | Tu zapisujemy model akceptacji umów, wersję i datę umowy oraz instrument przekazania poza EOG, bez poufnych treści umów |

## 1. Model akceptacji

1. Dostawcy z rozdz. 2 — Anthropic, Google, Stripe i OVH — świadczą usługi na standardowych warunkach, w tym na
   standardowej umowie powierzenia przetwarzania danych (art. 28 RODO). Danaco nie negocjuje z żadnym z nich
   odrębnej umowy.
2. Użytkownik przyjmuje te standardowe umowy polem wyboru przy zakładaniu konta w Nexus Home, w ramach akceptacji
   warunków świadczenia usługi. Rejestracja z aplikacji Nexus Mail jest tą samą rejestracją konta Home, więc pole
   jest jedno dla całej platformy; Nexus konta nie zakłada.
3. Akceptację zapisuje Nexus Home przy koncie. Nexus nie przechowuje jej i nie sprawdza, bo dostęp do usług daje
   mu Home (decyzja Home o koncie).
4. Wykaz dostawców opisują: polityka prywatności i regulamin w Nexus Home (rozdział o podmiotach przetwarzających),
   rejestr czynności i ten dokument. Tekst pola i dokumenty prawne prowadzi Nexus Home.
5. Wykaz dostawców zmienia się razem z rejestrem czynności; nowy dostawca zewnętrzny to nowy wiersz w rozdz. 2,
   zmiana tekstu pola w Home i nowa akceptacja użytkowników.

## 2. Stan umów

| Dostawca | Rola wobec Danaco | Co przetwarza (czynność) | Umowa przyjmowana przez użytkownika | Wersja i data | Instrument przekazania poza EOG | Stan |
|---|---|---|---|---|---|---|
| Anthropic PBC | podmiot przetwarzający | treść bieżącego zadania, wyniki narzędzi, historia rozmowy; treść SMS i ekranu, jeśli użytkownik je wyśle („szkice SMS”, „zawartość ekranu telefonu”) | standardowa umowa powierzenia Anthropic właściwa dla rodzaju konta, na którym działa silnik (rozdz. 3) | wersja standardowa dostawcy obowiązująca w dniu akceptacji; zapisuje ją Home | wynika z umowy dostawcy (standardowe klauzule umowne albo decyzja o odpowiednim stopniu ochrony); wpisać dosłownie z umowy | model przyjęty; pole w Home — do wdrożenia |
| Google (Cloud Speech-to-Text i Text-to-Speech) | podmiot przetwarzający | nagranie wypowiedzi i tekst czytany na głos, gdy na serwerze jest klucz Google Cloud | standardowa umowa powierzenia usług Google Cloud dla projektu, z którego pochodzi klucz | jak wyżej | jak wyżej (z umowy Google Cloud) | model przyjęty; pole w Home — do wdrożenia |
| Stripe | podmiot przetwarzający przy obsłudze płatności | dane zakupu i rozliczenia planu (płatności prowadzi Nexus Home; Nexus nie rozmawia ze Stripe — umowa dotyczy platformy) | standardowa umowa powierzenia Stripe w ramach umowy o świadczenie usług płatniczych | jak wyżej | jak wyżej (z umowy Stripe) | model przyjęty; pole w Home — do wdrożenia |
| OVH SAS (serwer ns341156 i strefy DNS) | podmiot przetwarzający (hosting) | wszystkie dane zapisane na serwerze; strefy DNS domen platformy (rekordy domen, nie treści użytkownika) | standardowa umowa powierzenia OVH w warunkach usługi serwera | jak wyżej | serwer: nie dotyczy — stoi we Francji ([LOKALIZACJA-SERWERA.md](LOKALIZACJA-SERWERA.md), trasa pakietów z 29.09.2026; nazwę centrum danych potwierdza właściciel) | model przyjęty; pole w Home — do wdrożenia |
| Usługi powiadomień przeglądarek (np. Google, Mozilla, Apple, Microsoft) | odbiorca techniczny | adres punktu odbioru i zaszyfrowana treść powiadomienia | nie dotyczy — usługę wybiera przeglądarka użytkownika | — | zależnie od przeglądarki | opis w rejestrze wystarcza (do potwierdzenia przez radcę) |

Kolumny „Wersja i data” oraz „Instrument” uzupełnia się z umów dostawców po wdrożeniu pola wyboru w Nexus Home
i po odczytaniu wersji obowiązującej w dniu uruchomienia; wtedy instrument trafia też do rejestru czynności i do
polityki prywatności zamiast zdania ogólnego. Do tego czasu dokumenty nie podają wersji ani instrumentu.

## 3. Silnik: rodzaj konta rozstrzyga o umowie

Stan z 28.09.2026 (fakty, bez oceny): silnik pracuje na kilku kontach subskrypcyjnych z przełączaniem na kolejne
konto po limicie (`backend/nexus/agent/konta.py`, tokeny w `claude-profil/oauth-tokeny/`, wydanie `755c39e`).
Warunki kont subskrypcyjnych i warunki komercyjnego dostępu przez klucz API to różne umowy; od rodzaju konta
zależy, czy obowiązuje umowa powierzenia i czy przekazane treści mogą posłużyć do rozwoju modeli. Rozstrzygnięcie
należy do właściciela (wybór rodzaju konta dla silnika; zadanie wykreślone z planu napraw 28.09.2026) i pozostaje
otwarte: pole wyboru w Home przyjmuje umowę właściwą dla konta, na którym silnik faktycznie działa.

## 4. Stan spraw pozostałych

| Sprawa | Stan |
|---|---|
| Inspektor ochrony danych | Nie wyznaczono. Stan bez zmiany (rozstrzygnięcie właściciela z 12.10.2026): dokumenty nie twierdzą ani że inspektor jest, ani że nie jest wymagany. Kontakt w sprawach danych: support@danaco-nexus.pl |
| Ocena skutków dla ochrony danych (art. 35 RODO) | Bez rozstrzygnięcia: czy przeprowadzić dla pracy agenta na materiałach użytkownika („praca agenta na materiałach”, „przekazanie treści do modelu”), wizerunku i zawartości ekranu telefonu, i kto ją wykona |
| Rodzaj konta silnika | Bez rozstrzygnięcia (rozdz. 3) |
| Pole wyboru w Nexus Home | Do wdrożenia przez Nexus Home; Nexus potrzebuje od Home: tekstu pola z listą czterech dostawców, miejsca zapisu wersji i daty akceptacji oraz decyzji, czy Home udostępnia akceptację w odpowiedzi o dostępie konta (dziś Nexus jej nie odczytuje) |
