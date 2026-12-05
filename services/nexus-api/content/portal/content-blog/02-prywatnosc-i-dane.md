---
seo_tytul: Prywatność w Nexusie: gdzie leżą Twoje pliki – Danaco Nexus
seo_opis: Gdzie są konto, rozmowy i pliki, co wychodzi poza serwer przy zadaniu, jak długo trzymamy dane i jak je usunąć. Streszczenie zasad Danaco Nexus.
zajawka: Co zostaje na serwerze, co trafia do silnika przy wykonaniu zadania, które funkcje dotykają danych osób trzecich i jak usunąć konto.
znaczniki: prywatność, bezpieczeństwo, dane
autor: Dariusz Naharnowicz
opublikowano: 2026-09-21
zmieniono: 2026-10-01
---
<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/content-blog/02-prywatnosc-i-dane.md -->
<!-- Responsibility:   Documents 02-prywatnosc-i-dane.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Prywatność w Nexusie: gdzie leżą Twoje pliki

Konto, rozmowy, pliki i wyniki pracy leżą na serwerze w Unii Europejskiej, a na Twoim urządzeniu
zostaje tylko interfejs. Poza serwer wychodzi to, czego wymaga bieżące zadanie, a także dane
potrzebne do płatności, do wiadomości z portalu (na przykład przy odzyskiwaniu hasła)
i do powiadomień w przeglądarce, jeśli je włączysz. Poniżej streszczenie zasad; wiążące
brzmienie, z pełnym wykazem odbiorców, zawiera [polityka prywatności](https://danaco-nexus.pl/privacy).

## Praca po stronie serwera

Praca na serwerze rozstrzyga o dwóch rzeczach naraz. To samo konto otwiera się
z komputera, telefonu i tabletu bez przenoszenia plików. Zadanie liczy się dalej, gdy
zamkniesz okno, bo nie liczy się na Twoim sprzęcie.

Cenę tego rozwiązania mówimy wprost: pliki, z którymi pracujesz, muszą trafić na serwer.
Dlatego zakres przekazywanych danych opisujemy poniżej, zamiast zbywać go ogólnym zdaniem
o bezpieczeństwie.

## Zakres przekazywany do silnika

Do silnika prowadzącego rozmowę trafia tylko to, czego wymaga bieżące zadanie: treść polecenia, historia bieżącej rozmowy, wyniki narzędzi i te fragmenty plików, które agent musi przeczytać. Reszta plików, baza wiedzy, hasła i dane rozliczeniowe zostają na Twoim koncie. Pełny wykaz odbiorców danych podaje polityka prywatności.

Wynikiem narzędzia bywa fragment pliku (także znaleziony w bazie wiedzy), treść wiadomości e-mail, wydarzenie z kalendarza albo wypis katalogu w chmurze. Pełna treść plików, których zadanie nie dotyczy, zostaje na Twoim koncie.

Agent pracuje w obrębie Twojego konta. Granicy konta pilnuje piaskownica
systemowa, a nie treść instrukcji – instrukcję da się obejść zdaniem, piaskownicy nie.

## Funkcje obejmujące dane osób trzecich

Dane osób innych niż Ty trafiają do usługi przede wszystkim przez pocztę. Gdy podłączysz
skrzynkę, moduł Poczta i agent czytają nadawców, adresatów, treść wiadomości i załączniki.
Podłączenie skrzynki opisuje poradnik
[„Jak podłączyć pocztę i kalendarz”](/portal/wiedza/poczta-i-kalendarz). Poza pocztą robią
to cztery funkcje.

- Rozpoznawanie twarzy na Twoich zdjęciach.
- Odczyt treści stron przez dodatek do przeglądarki.
- Szkice odpowiedzi na wiadomości SMS w aplikacji na Androida.
- Przekazanie zawartości ekranu telefonu do rozmowy.

W aplikacji na Androida szkice odpowiedzi na SMS i przekazanie ekranu telefonu startują
wyłączone, wymagają osobnej zgody systemowej i działają wyłącznie na Twoje polecenie.
Dodatek do przeglądarki domyślnie czyta stronę dopiero wtedy, gdy klikniesz jego ikonę
albo naciśniesz skrót. Rozpoznawanie twarzy nie ma osobnego wyłącznika. To narzędzie
agenta: działa na zdjęciach z Twojego konta i nie ustala tożsamości, pokazuje tylko,
które twarze są do siebie podobne. Żadna z tych funkcji nie czyta danych w tle. Ich zasięg
omawia materiał
[„Co Nexus robi bez pytania, co po zatwierdzeniu, a co zostaje Tobie”](/portal/wiedza/zakres-pracy). Podstawy
prawne przetwarzania danych konta, rozmów, plików, poczty i kalendarza opisuje polityka
prywatności. Za podstawę przetwarzania danych osób trzecich zawartych w materiałach, które
przekazujesz agentowi, odpowiadasz Ty; tak stanowi regulamin w rozdziale „Zasady korzystania”.

## Poświadczenia i klucze

Hasła do skrzynek pocztowych trzymamy na serwerze w pliku dostępnym tylko dla usługi
Nexusa i nigdy nie odsyłamy ich do przeglądarki. Każde urządzenie łączy się własnym
kluczem, a klucz unieważniasz pojedynczo przyciskiem „Cofnij” w module Sprzęt
(z Ustawień prowadzi tam skrót „Urządzenia”).

## Usuwanie

Rozmowy i pliki usuwasz pojedynczo. Konto usuwasz w Nexus Home, w ustawieniach konta.
Nexus kasuje wtedy od razu wszystkie dane konta: rozmowy, pliki, bazę wiedzy, strony,
projekty, chmurę i wpisy dziennika działań. Dane rozliczeniowe, które muszą być
przechowywane niezależnie od konta, prowadzi Nexus Home. Aplikacja nie robi kopii
zapasowych, więc usuniętych danych nie ma skąd odtworzyć, a operacji nie da się cofnąć.
Najpierw pobierz to, co chcesz zachować.

Gdy opłata subskrypcji nie przejdzie, dane zostają przez 30 dni i do tego dnia możesz
opłacić zaległość. Po 30 dniach Nexus usuwa dane funkcji płatnych: rozmowy asystenta,
zadania, bazę wiedzy i pliki ponad przydział planu bezpłatnego. Konto zostaje i przechodzi
na plan bezpłatny.

## Co z tego wynika w praktyce

[Załóż konto Nexus Home](/api/auth/home/create-account) i sprawdź to na własnym pliku, zanim wgrasz cokolwiek wrażliwego. Połączone
urządzenia i ich klucze przejrzysz później w module Sprzęt, a dane konta w Ustawieniach.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
