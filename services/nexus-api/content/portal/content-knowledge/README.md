<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/content-knowledge/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Materiały centrum wiedzy

Pliki `NN-adres.md`; tytuł bierze się z nagłówka `# `, reszta jest treścią. Wczytanie:

```
deploy/nexus-cli.sh materialy-portalu --katalog services/nexus-api/content/portal/content-knowledge --rodzaj wiedza --opublikuj
```

Bez `--opublikuj` pozycje lądują jako szkice do przejrzenia na `/portal/admin`.
Wczytanie jest powtarzalne – pozycja o tym samym adresie zostaje zaktualizowana.
Z `--synchronizuj` katalog jest jedynym źródłem prawdy dla swojego rodzaju: pozycje,
których nie ma wśród plików, znikają z portalu.

Spis centrum wiedzy idzie numerami z nazw plików, nie datą publikacji – numer ustala
kolejność czytania: od podstaw do spraw szczegółowych. Adres pozycji bierze się z części
nazwy po numerze, więc przenumerowanie pliku zmienia kolejność w spisie, a nie adres.
Zmiana części po numerze to już nowy adres: stara pozycja zostaje w bazie, dopóki
nie wczytasz katalogu z `--synchronizuj`.

Kolejność, jaka tu stoi: od formułowania poleceń, przez sześć zadań opisanych krok
po kroku (skany, nagrania, tłumaczenia, znak firmowy, strona, poczta z kalendarzem),
po formaty, wejścia do aplikacji i granice pracy Nexusa.

Centrum wiedzy to **opracowania, poradniki i odpowiedzi na częste pytania** (tak brzmi
podpis sekcji w portalu): rzeczy, po które czytelnik sięga, gdy chce się czegoś nauczyć,
a nie gdy szuka opisu jednego ekranu.

Podział działów, żeby się nie dublowały:

| Dział | Czym jest | Katalog |
|---|---|---|
| Dokumentacja | opis ekranów i modułów – „gdzie to jest i co robi” | `services/nexus-api/content/portal/content-starter` |
| Centrum wiedzy | poradniki i odpowiedzi – „jak to zrobić dobrze” | `services/nexus-api/content/portal/content-knowledge` |
| Blog | praca z Nexusem i zmiany w produkcie – „co nowego i po co” | `services/nexus-api/content/portal/content-blog` |

## Cel

Materiały centrum wiedzy: poradniki i odpowiedzi na częste pytania o pracę z Nexusem.

## Kto korzysta

Zespół Nexusa; pliki wczytuje polecenie materialy-portalu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `01-jak-formulowac-polecenia.md` | Jak formułować polecenia | zespół (git) | tak |
| `02-skany-na-dane.md` | Jak przepisać stos skanów na dane | zespół (git) | tak |
| `03-nagranie-na-notatke.md` | Jak zrobić notatkę ze spotkania z nagrania | zespół (git) | tak |
| `04-tlumaczenie-dokumentow.md` | Jak przetłumaczyć umowę z zachowaniem układu | zespół (git) | tak |
| `05-projekt-logo.md` | Jak zlecić projekt logo | zespół (git) | tak |
| `06-strona-od-opisu-do-publikacji.md` | Jak zbudować i opublikować stronę | zespół (git) | tak |
| `07-poczta-i-kalendarz.md` | Jak podłączyć pocztę i kalendarz | zespół (git) | tak |
| `08-formaty-i-limity.md` | Obsługiwane formaty i limity | zespół (git) | tak |
| `09-wejscia-do-nexusa.md` | Które wejście do Nexusa wybrać | zespół (git) | tak |
| `10-zakres-pracy.md` | Co Nexus robi bez pytania, co po zatwierdzeniu, a co zostaje Tobie | zespół (git) | tak |
| `11-agent-ai-co-to.md` | Agent AI – co to jest i czym różni się od czatu | zespół (git) | tak |
| `12-nagranie-z-dyktafonu-na-tekst.md` | Jak przepisać nagranie z dyktafonu na tekst | zespół (git) | tak |
| `13-tlumaczenie-pdf-z-angielskiego.md` | Jak przetłumaczyć PDF z angielskiego na polski bez utraty układu | zespół (git) | tak |
| `14-jak-dziala-danaco-nexus.md` | Jak działa Danaco Nexus | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
