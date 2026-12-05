---
seo_tytul: OCR po polsku: skan na tekst i arkusz – Danaco Nexus
seo_opis: Skany faktur, umów i pism zamień na tekst do wyszukiwania albo arkusz XLSX z datami i kwotami. OCR po polsku, sprawdzenie niepewnych pozycji, wynik w rozmowie.
zajawka: Stos skanów albo zdjęć z telefonu zamieniasz na tekst, PDF z warstwą tekstową albo arkusz gotowy do sumowania. OCR po polsku, bez przepisywania.
znaczniki: OCR, skany, faktury, arkusze
autor: Dariusz Naharnowicz
opublikowano: 2026-09-29
zmieniono: 2026-09-30
---
<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/content-pages/01-ocr-skan-na-tekst-i-arkusz.md -->
<!-- Responsibility:   Documents 01-ocr-skan-na-tekst-i-arkusz.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# OCR po polsku: skan na tekst i arkusz

Teczka faktur, umowy z ostatnich lat, pisma z urzędu. Papier leży w szafie, a Ty szukasz jednej
kwoty i tracisz na to wieczór. Nexus zamienia skany i zdjęcia z telefonu na tekst, którego można
szukać, oraz na arkusz, który można zsumować. Opisujesz jednym zdaniem, co ma powstać: data,
kontrahent, numer, kwota netto, VAT i brutto. Resztę robi agent, a gotowy plik odbierasz
w rozmowie. Niczego nie przepisujesz ręcznie, a pozycje, których nie da się odczytać pewnie,
trafiają na osobną listę do sprawdzenia. Poniżej zobaczysz to na fakturach testowych zespołu Danaco.

## Co dostajesz zamiast stosu papieru

- **Arkusz XLSX albo CSV** z jednym wierszem na dokument: data, kontrahent, numer, kwota netto,
  VAT i brutto – takie pola, jakie wskażesz w poleceniu.
- **PDF z warstwą tekstową**, który wygląda jak skan, a przeszukuje się jak zwykły dokument.
- **Wykaz terminów** wyciągnięty z umów: płatności, wygaśnięcia, wypowiedzenia.

Nie musisz dzielić stosu na osobne pliki. Jeden PDF z dwustoma stronami wystarczy – Nexus rozpoznaje
granice dokumentów i traktuje każdą fakturę jako osobną pozycję.

## Przykładowe polecenie

„Z tych skanów zrób arkusz: data wystawienia, kontrahent, numer faktury, kwota netto, VAT,
brutto. Pole nieczytelne zostaw puste i dopisz numer strony”.

Ostatnie zdanie oszczędza wieczór pracy: pozycje wątpliwe od razu widać na liście do
sprawdzenia, zamiast szukać ich w całym zestawieniu.

## Przykład: od zdjęcia faktury do arkusza

Trzy faktury testowe fikcyjnej firmy, sfotografowane telefonem, i arkusz, jaki dostajesz po jednym
poleceniu z listą pól: jedna tabela z sumą na dole. To materiał poglądowy zespołu Danaco.

<figure>
<img src="/examples/invoice-scan-before.webp" alt="Zdjęcie faktury z telefonu: kartka przechylona, z cieniem i ziarnem, tekst wyblakły" width="672" height="510" loading="lazy" decoding="async">
<figcaption style="color: var(--muted); text-align: center; font-size: 0.875rem">Przed: zdjęcie faktury z telefonu, przechylone, z cieniem i ziarnem.</figcaption>
</figure>

<figure>
<img src="/examples/summary-invoices-after.webp" alt="Arkusz z trzema fakturami: data, kontrahent, numer i kwota brutto, na dole suma 2 944,62 zł" width="720" height="217" loading="lazy" decoding="async">
<figcaption style="color: var(--muted); text-align: center; font-size: 0.875rem">Po: zestawienie z trzech faktur, z sumą 2 944,62 zł na dole.</figcaption>
</figure>

Pobierz pliki z przykładu: [arkusz XLSX](/examples/summary-invoices.xlsx), [tabela w wersji
CSV](/examples/summary-invoices.csv) i [faktury testowe w PDF](/examples/invoices-sample.pdf).
Dokumenty przygotował zespół Danaco; dane są fikcyjne, a NIP przykładowy (000-000-00-00).

## Dla kogo

Dla osoby, która prowadzi jednoosobową firmę i raz w miesiącu składa dokumenty dla księgowej.
Dla rodziny, która porządkuje rachunki, polisy i dokumenty po remoncie. Dla małego biura,
w którym skanuje się więcej, niż ktokolwiek zdąży przepisać.

## Uczciwie o granicach

Odczyt z papieru bywa omylny przy rękopisach, pieczątkach i tabelach bez ramek. Przelicz sumę
kontrolną na kilku pozycjach i porównaj z oryginałem – szczegóły w poradniku
[jak przepisać stos skanów na dane](/portal/wiedza/skany-na-dane).

## Sprawdź na własnym skanie

[Załóż konto Nexus Home](/api/auth/home/create-account), dołącz kilka skanów i poproś o arkusz. Gotowy
plik odbierzesz w tej samej rozmowie. Ile zadań pracuje naraz i ile miejsca dostajesz na pliki,
sprawdzisz w [cenniku](/portal/cennik). Inne sytuacje, w których Nexus zastępuje pół dnia pracy,
zebraliśmy w [zastosowaniach](/portal/zastosowania), a wszystkie programy, po które sięga agent –
w [katalogu narzędzi](/portal/narzedzia).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
