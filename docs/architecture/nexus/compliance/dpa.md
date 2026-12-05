<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/compliance/dpa.md -->
<!-- Responsibility:   Documents dpa.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Umowy powierzenia i instrumenty przekazania poza EOG

| | |
|---|---|
| **Status** | Model przyjęty decyzją właściciela z 12.10.2026: standardowe umowy powierzenia Google, Stripe i OVH przyjmuje użytkownik polem wyboru przy zakładaniu konta w Nexus Home; umowa silnika (Anthropic) pozostaje do oceny radcy prawnego. Pole i zapis akceptacji prowadzi Nexus Home; wersje umów i instrumenty przekazania do wpisania po wdrożeniu pola (sekcja „Stan umów”) |
| **Data** | 2026-10-12 |
| **Dokument nadrzędny** | [Rejestr czynności](registry-activities.md) — „przekazanie treści do modelu”, „sprzedaż planów”, „powiadomienia”, „rozmowa głosowa” |
| **Zasada** | Tu zapisujemy model akceptacji umów, wersję i datę umowy oraz instrument przekazania poza EOG, bez poufnych treści umów |

## 1. Model akceptacji

1. Podstawą są standardowe umowy powierzenia przetwarzania danych (art. 28 RODO) dostawców z sekcji „Stan umów” —
   Google, Stripe i OVH. Silnik (Anthropic) działa bez zmian; dokument nie powołuje się na standardową umowę
   powierzenia Anthropic, a rodzaj umowy dla silnika pozostaje do oceny radcy prawnego (sekcja „Silnik: rodzaj konta rozstrzyga o umowie”).
2. Użytkownik przyjmuje te standardowe umowy polem wyboru przy zakładaniu konta w Nexus Home, w ramach akceptacji
   warunków świadczenia usługi. Rejestracja z aplikacji Nexus Mail jest tą samą rejestracją konta Home, więc pole
   jest jedno dla całej platformy; Nexus konta nie zakłada.
3. Akceptację ma zapisywać Nexus Home przy koncie (wpis `powierzenie`: wersja warunków i data; obejmuje Google, Stripe
   i OVH; Anthropic jest w regulaminie 1.7 i polityce 1.6 Home opisany jako dostawca modelu i podmiot przetwarzający,
   bez powołania na jego standardową umowę); dziś tego zapisu nie ma (sekcja „Stan spraw pozostałych”).
   Nexus nie przechowuje akceptacji i jej nie sprawdza — dostęp do usług daje mu decyzja Home o koncie.
4. Wykaz dostawców opisują: polityka prywatności i regulamin w Nexus Home (rozdział o podmiotach przetwarzających),
   rejestr czynności i ten dokument. Tekst pola i dokumenty prawne prowadzi Nexus Home.
5. Wykaz dostawców zmienia się razem z rejestrem czynności; nowy dostawca zewnętrzny to nowy wiersz w sekcji „Stan umów”,
   zmiana tekstu pola w Home i nowa akceptacja użytkowników.

## 2. Stan umów

| Dostawca | Rola wobec Danaco | Co przetwarza (czynność) | Umowa przyjmowana przez użytkownika | Wersja i data | Instrument przekazania poza EOG | Stan |
|---|---|---|---|---|---|---|
| Anthropic PBC | podmiot przetwarzający | treść bieżącego zadania, wyniki narzędzi, historia rozmowy; treść SMS i ekranu, jeśli użytkownik je wyśle („szkice SMS”, „zawartość ekranu telefonu”) | rodzaj umowy dla silnika do oceny radcy prawnego (sekcja „Silnik: rodzaj konta rozstrzyga o umowie”); pole wyboru jej nie obejmuje | — | — | silnik bez zmian; umowa i instrument do oceny radcy |
| Google (Cloud Speech-to-Text i Text-to-Speech) | podmiot przetwarzający | nagranie wypowiedzi i tekst czytany na głos, gdy na serwerze jest klucz Google Cloud | standardowa umowa powierzenia usług Google Cloud dla projektu, z którego pochodzi klucz | jak wyżej | jak wyżej (z umowy Google Cloud) | model przyjęty; pole w Home — do wdrożenia |
| Stripe | podmiot przetwarzający przy obsłudze płatności | dane zakupu i rozliczenia planu (płatności prowadzi Nexus Home; Nexus nie rozmawia ze Stripe — umowa dotyczy platformy) | standardowa umowa powierzenia Stripe w ramach umowy o świadczenie usług płatniczych | jak wyżej | jak wyżej (z umowy Stripe) | model przyjęty; pole w Home — do wdrożenia |
| OVH SAS (serwer i strefy DNS) | podmiot przetwarzający (hosting) | wszystkie dane zapisane na serwerze; strefy DNS domen platformy (rekordy domen, nie treści użytkownika) | standardowa umowa powierzenia OVH w warunkach usługi serwera | jak wyżej | serwer: nie dotyczy — stoi we Francji (LOKALIZACJA-SERWERA.md, trasa pakietów z 29.09.2026; nazwę centrum danych potwierdza właściciel) | model przyjęty; pole w Home — do wdrożenia |
| Usługi powiadomień przeglądarek (na przykład Google, Mozilla, Apple, Microsoft) | odbiorca techniczny | adres punktu odbioru i zaszyfrowana treść powiadomienia | nie dotyczy — usługę wybiera przeglądarka użytkownika | — | zależnie od przeglądarki | opis w rejestrze wystarcza (do potwierdzenia przez radcę) |

Kolumny „Wersja i data” oraz „Instrument” uzupełnia się z umów dostawców po wdrożeniu pola wyboru w Nexus Home
i po odczytaniu wersji obowiązującej w dniu uruchomienia; wtedy instrument trafia też do rejestru czynności i do
polityki prywatności zamiast zdania ogólnego. Do tego czasu dokumenty nie podają wersji ani instrumentu.

## 3. Silnik: rodzaj konta rozstrzyga o umowie

Stan (fakty, bez oceny): silnik pracuje na kilku kontach subskrypcyjnych z przełączaniem na kolejne
konto po limicie (`services/nexus-api/nexus/agent/accounts.py`, tokeny w `claude-profil/oauth-tokeny/`, wydanie `755c39e`).
Warunki kont subskrypcyjnych i warunki komercyjnego dostępu przez klucz API to różne umowy; od rodzaju konta
zależy, czy obowiązuje umowa powierzenia i czy przekazane treści mogą posłużyć do rozwoju modeli. Silnik zostaje bez
zmian (decyzja właściciela z 12.10.2026); rozstrzygnięcie, jaka umowa dotyczy silnika, należy do oceny radcy prawnego
i nie jest częścią pola wyboru w Home.

## 4. Stan spraw pozostałych

| Sprawa | Stan |
|---|---|
| Inspektor ochrony danych | Nie wyznaczono. Stan bez zmiany (rozstrzygnięcie właściciela z 12.10.2026): dokumenty nie twierdzą ani że inspektor jest, ani że nie jest wymagany. Kontakt w sprawach danych: support@danaco-nexus.pl |
| Ocena skutków dla ochrony danych (art. 35 RODO) | Bez rozstrzygnięcia: czy przeprowadzić dla pracy agenta na materiałach użytkownika („praca agenta na materiałach”, „przekazanie treści do modelu”), wizerunku i zawartości ekranu telefonu, i kto ją wykona |
| Umowa dla silnika (Anthropic) | Silnik bez zmian; rodzaj umowy do oceny radcy prawnego (sekcja „Silnik: rodzaj konta rozstrzyga o umowie”) |
| Pole wyboru w Nexus Home | Do wdrożenia przez Nexus Home; Nexus potrzebuje od Home: tekstu pola z listą trzech dostawców (Google, Stripe, OVH), miejsca zapisu wersji i daty akceptacji oraz decyzji, czy Home udostępnia akceptację w odpowiedzi o dostępie konta (dziś Nexus jej nie odczytuje) |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
