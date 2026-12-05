---
seo_tytul: Moduły Poczta i Kalendarz: opis ekranów – Danaco Nexus
seo_opis: Opis modułów Poczta i Kalendarz: skrzynki, foldery, odpowiedzi przygotowane przez Nexusa, wydarzenia, planowanie i synchronizacja z telefonem.
zajawka: Ekrany modułów Poczta i Kalendarz: podłączenie skrzynki, praca w skrzynce, odpowiedzi z Nexusem, wydarzenia i synchronizacja z telefonem.
znaczniki: poczta, kalendarz
autor: Dariusz Naharnowicz
opublikowano: 2026-09-21
zmieniono: 2026-10-01
---
<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/content-starter/06-poczta-i-kalendarz.md -->
<!-- Responsibility:   Documents 06-poczta-i-kalendarz.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Moduły Poczta i Kalendarz: opis ekranów

Ta strona opisuje ekrany modułów. Jak przygotować hasło aplikacji i dane serwerów przed podłączeniem, podpowiada poradnik [„Jak podłączyć pocztę i kalendarz”](/portal/wiedza/poczta-i-kalendarz).

Nexus czyta i pisze w Twojej skrzynce, a terminy trzyma w kalendarzu chmury osobistej. Skrzynkę podłączasz raz, a kalendarz Nexus zakłada przy pierwszym użyciu.

## Podłączenie skrzynki

Bez podłączonego konta moduł **Poczta** pokazuje ekran **„Poczta nie jest jeszcze podłączona”**. Pod nim stoi przycisk **Podłącz skrzynkę**. Formularz pyta o adres e-mail, hasło skrzynki i nazwę nadawcy widoczną u odbiorcy. Dalej idą serwer odbioru IMAP, serwer wysyłki SMTP, port i szyfrowanie.

Dla Gmaila, Outlooka, Onetu i Interii adresy serwerów i port uzupełniają się automatycznie po podaniu adresu e-mail. Gmail i Outlook wymagają hasła aplikacji, a nie hasła do konta.

Połączenie ze skrzynką możesz sprawdzić przed zapisaniem konta, przyciskiem **Sprawdź połączenie**. Kolejne konto dokładasz w module **Poczta**: przycisk **Skrzynki i ustawienia** otwiera formularz **Dodaj kolejną skrzynkę**, który zapisujesz przyciskiem **Podłącz skrzynkę**. Do modułu Poczta prowadzi też skrót **Skrzynki pocztowe** w module **Ustawienia**, w sekcji **Pozostałe ustawienia**.

## Praca w skrzynce

Po lewej są adres skrzynki (albo lista kont, gdy masz ich kilka), przyciski **Nowa wiadomość** i **Skrzynki i ustawienia** oraz foldery, w tym **Oczekujące**. Nad listą wiadomości jest pole wyszukiwania. Na telefonie lewej kolumny nie ma: folder wybierasz z listy obok pola wyszukiwania, a konto (gdy jest ich kilka) z listy nad nim. Kliknięcie otwiera wiadomość po prawej; na telefonie zajmuje ona cały ekran, a przycisk **Wróć do listy** cofa do spisu.

Przycisk **Nowa wiadomość** otwiera okno z polami adresata, **DW (kopia)**, **UDW (ukryta kopia)**, tematem i treścią.

Kropka przed nadawcą oznacza wiadomość nieprzeczytaną. W otwartej wiadomości przycisk z gwiazdką (**Oznacz jako ważne**) wyróżnia ją gwiazdką na liście, a ponowne kliknięcie (**Usuń oznaczenie ważne**) cofa wyróżnienie.

## Odpowiedź przygotowana przez Nexusa

W otwartej wiadomości stoi przycisk **Odpowiedz z Nexusem**. Pole **Wskazówki (opcjonalnie)** przyjmuje zdanie w rodzaju „Potwierdź rezerwację i zaproponuj późniejsze zameldowanie”. Nexus pisze odpowiedź, ale jej nie wysyła.

Gotowe odpowiedzi czekają w folderze **Oczekujące**. Każda ma znacznik **Przygotował Nexus** albo **Zapisana przez Ciebie**. Przed wysyłką Nexus pyta **Wysłać wiadomość?**. Przycisk **Odrzuć** po potwierdzeniu wycofuje wiadomość: nie zostanie wysłana i zniknie z listy **Oczekujące**. Odrzucona wersja zostaje na serwerze jeszcze 30 dni jako historia, potem jest kasowana.

O odpowiedź możesz też poprosić na czacie. Nexus odkłada ją wtedy do folderu **Oczekujące** albo zapisuje jako szkic w folderze szkiców Twojej skrzynki. Niczego nie wysyła bez Twojego kliknięcia.

## Kalendarz

Moduł **Kalendarz** działa w chmurze osobistej. Jeżeli kalendarz w chmurze nie jest jeszcze dostępny, moduł pokazuje ekran **„Kalendarz nie jest jeszcze podłączony”**.

Widok przełączasz między **Listą**, **Tygodniem** i **Miesiącem**. Strzałki **Poprzedni okres** i **Następny okres** przesuwają zakres. Na szerokim ekranie obok kalendarza jest panel boczny z częściami **Co przed Tobą** i **Zleć Nexusowi**. **Co przed Tobą** pokazuje do ośmiu najbliższych, jeszcze niezakończonych terminów z okresu, który właśnie oglądasz.

## Wydarzenia

Przycisk **Dodaj** (na telefonie tylko znak plusa) otwiera okno **Nowe wydarzenie** z polami **Tytuł**, **Początek**, **Koniec**, **Miejsce** i **Opis**. Gdy masz więcej niż jeden kalendarz, do którego możesz zapisywać, dochodzi pole **Kalendarz**. Pole **Powtarzanie** ma gotowe rytmy: codziennie, w dni robocze, co tydzień, co miesiąc, co rok. Pole **Przypomnienie** ustawia wyprzedzenie sygnału.

Usunięcie wydarzenia wymaga potwierdzenia w oknie **Usunąć wydarzenie?**. Bez potwierdzenia wydarzenie zostaje w kalendarzu. Gdy o usunięcie prosi Nexus, nad kalendarzem pojawia się pasek **Nexus prosi o usunięcie** z przyciskami **Zostaw** i **Usuń**. Przy wydarzeniu cyklicznym usunięcie obejmuje całą serię.

## Planowanie z Nexusem

Zadanie na podstawie widocznych terminów zlecasz przyciskiem **Zaplanuj z Nexusem**: w oknie opisujesz je w polu **Co zaplanować?** i klikasz **Zaplanuj**. Na szerokim ekranie możesz też skorzystać z części **Zleć Nexusowi** w panelu bocznym. Są tam gotowe polecenia, na przykład „Znajdź wolne dwie godziny na spotkanie w tym tygodniu” i „Przypomnij, do czego muszę się przygotować przed najbliższymi spotkaniami”. Kliknięte polecenie od razu trafia do Nexusa. Własne zlecenie wpisujesz w pole pod nimi i wysyłasz przyciskiem **Zleć**.

## Kalendarz w telefonie

W planach Professional i Ultra AI ([porównanie planów](/portal/cennik)) przycisk **Synchronizacja z telefonem** pokazuje adres CalDAV Twojego kalendarza i nazwę Twojego konta w chmurze, a adres kopiuje przyciskiem **Kopiuj adres CalDAV**. Ten adres wpisujesz w aplikacji kalendarza na telefonie albo na komputerze. Terminy dodane tam pojawiają się w Nexusie i odwrotnie. W pozostałych planach przycisk mówi, gdzie synchronizacja jest dostępna – terminy widzisz i dodajesz wtedy w module Kalendarz.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
