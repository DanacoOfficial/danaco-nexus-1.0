---
seo_tytul: Dyktowanie i rozmowa głosowa w Nexusie – Danaco Nexus
seo_opis: Jak podyktować wiadomość i prowadzić z Nexusem rozmowę na głos na komputerze i w telefonie, jak wybrać głos i co zrobić, gdy mikrofon nie działa.
zajawka: Dyktowanie wiadomości, rozmowa głosowa, wybór głosu i najczęstsze przyczyny, dla których mikrofon nie rusza.
znaczniki: głos, dyktowanie
autor: Dariusz Naharnowicz
opublikowano: 2026-09-21
zmieniono: 2026-10-01
---
<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/content-starter/08-praca-glosem.md -->
<!-- Responsibility:   Documents 08-praca-glosem.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Praca głosem

Głosem da się zrobić dwie różne rzeczy: podyktować wiadomość, którą przed wysłaniem przeczytasz, albo prowadzić rozmowę, w której Nexus odpowiada na głos. Jedno i drugie działa na komputerze i w telefonie – jak dodać Nexusa do telefonu, opisuje [pierwsze uruchomienie](/portal/dokumentacja/pierwsze-uruchomienie).

## Dyktowanie wiadomości

Przy polu wiadomości stoi przycisk **Dyktuj wiadomość** z ikoną mikrofonu. Naciśnij go i mów. U góry pola wiadomości pojawia się wtedy zdanie „Słucham – mów, a potem naciśnij mikrofon jeszcze raz”.

Drugie naciśnięcie kończy nagranie. Rozpoznany tekst dopisuje się do tego, co już jest w polu, więc możesz go poprawić, dopisać resztę i dopiero wysłać. Dyktowanie niczego nie wysyła.

W czasie pracy agenta przycisk mikrofonu znika – najpierw zatrzymaj bieżące zadanie.

## Rozmowa głosowa

Rozmowę na głos otwiera przycisk **Rozmowa głosowa** przy polu wiadomości albo pozycja **Głos** na pasku modułów, zaraz pod **Czat** (w telefonie na dolnym pasku). Nie jest to osobny ekran: tryb głosowy przykrywa bieżącą rozmowę, a po zakończeniu do niej wracasz.

Okno rozmowy pokazuje jeden stan naraz:

- **Przygotowuję mikrofon…** – Nexus czeka na zgodę przeglądarki i otwiera urządzenie wejściowe.
- **Słucham…** – mów naturalnie; po chwili ciszy Nexus uznaje wypowiedź za skończoną.
- **Rozpoznaję…** – zamienia nagranie na tekst.
- **Myślę…** – pracuje nad odpowiedzią.
- **Mówię – możesz przerwać** – czyta odpowiedź na głos.

Odpowiedź przerwiesz dotknięciem kuli na środku ekranu albo po prostu zaczynając mówić. Słuchanie wstrzymuje bez zamykania okna przycisk **Wycisz mikrofon**, a z trybu głosowego wychodzi **Zakończ rozmowę**.

## Wybór głosu

Głos, którym Nexus czyta odpowiedzi, wybierasz w module **Ustawienia** ([opis ustawień](/portal/dokumentacja/ustawienia-okna)), w sekcji **Rozmowa głosowa**, w wierszu **Głos**. Próbkę odtwarza przycisk **Posłuchaj**. Ten sam głos słyszysz w oknie rozmowy głosowej.

## Kiedy mikrofon nie rusza

Okno rozmowy nazywa przyczynę i mówi, co poprawić:

- **„Brak zgody na mikrofon”** – zezwól przeglądarce na nagrywanie dla tej witryny i naciśnij **Spróbuj ponownie**.
- **„Mikrofon działa tylko przez HTTPS…”** – nagrywanie działa tylko przez połączenie szyfrowane; otwórz Nexusa pod adresem `https://app.danaco-nexus.pl/`.
- **„Mikrofon jest zajęty przez inny program”** – zamknij program, który trzyma mikrofon, na przykład komunikator ze spotkaniem, i naciśnij **Spróbuj ponownie**.
- **„Nie znaleziono mikrofonu”** – podłącz mikrofon albo wybierz inne wejście w ustawieniach systemu i naciśnij **Spróbuj ponownie**.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
