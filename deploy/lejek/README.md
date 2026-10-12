# Pulpit lejka: pliki historyczne

## Cel

Opis plików pulpitu lejka sprzedażowego, które zostały w repozytorium po przeniesieniu kont i płatności do Nexus
Home (07.10.2026). Pulpit i widoki zestawień opisane w dawnej wersji tego pliku nie działają w Nexusie: widoki
czytały tabele kont, faktur, subskrypcji i księgi kredytów, które leżą w bazie Home, a generatora widoków
(`nexus.lejek.widoki`) i poleceń `nexus-cli lejek …` w kodzie nie ma. Nexus zapisuje tylko źródło wejścia konta
(`lejek_zrodla_wejscia`) i zdarzenia lejka zachodzące u niego (`lejek_zdarzenia`); zasady zapisu opisuje
[Parametry kampanii i pomiar lejka](../../dokumentacja/lejek/utm.md).

Raport marży planów (cotygodniowy e-mail) prowadzi Nexus Home (decyzja właściciela 56): Nexus nie ma widoku
`lejek_marza_tygodniowa` ani parametrów marży. Timer `danaco-nexus-raport-marzy.timer` (szablon w repozytorium
platformy) wywołuje w poniedziałek o 07:00 czasu polskiego polecenie z kodu wydania Nexus Home
(`nexus-home-cli produkcja marza --wyslij`) i jest włączany na serwerze produkcji: nie ma zakazu jego włączenia,
bo nie woła kodu Nexusa.

## Kto korzysta

Zespół Nexusa jako archiwum; plików z tego katalogu nie wykonuje się na produkcji ani na przedsionku. Odbudowa
zestawień lejka (w Home albo w Nexusie przez API Home) wymaga osobnej decyzji właściciela.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `widoki.sql` | historyczny plik widoków zestawień lejka i roli `lejek_analityka`; odwołuje się do tabel, których nie ma w bazie Nexusa; nie wykonywać | zespół (git) | do usunięcia przy odbudowie zestawień |

Pulpit w Metabase (`narzedzia/lejek/metabase_pulpit.py`) czyta te widoki, więc też jest historyczny.

## Sprzątanie

Plik `widoki.sql` i `narzedzia/lejek/metabase_pulpit.py` usuwa się razem (`rm`), gdy zapadnie decyzja o odbudowie
zestawień albo o ich porzuceniu; do tego czasu zostają jako opis dawnego stanu. Nowych plików do tego katalogu
się nie dopisuje.
