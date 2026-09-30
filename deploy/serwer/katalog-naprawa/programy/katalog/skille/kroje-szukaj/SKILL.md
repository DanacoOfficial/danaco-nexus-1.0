---
name: kroje-szukaj
description: Wyszukiwanie krojów pisma w lokalnym indeksie serwera (Google Fonts, Fontshare, Velvetyne, Fontsource, polskie kroje GUST) z filtrem kompletu polskich znaków ąćęłńóśźż, kategorią, krojem zmiennym i licencją komercyjną. Sięgaj po to polecenie przy doborze fontu do strony lub aplikacji, zanim pobierzesz coś z internetu.
---

# kroje-szukaj – kroje pisma z polskimi znakami

Karta jednego polecenia. Mapa wszystkich bibliotek zasobów, licencje i przepisy są w skillu `biblioteki-zasobow`.

## 3.1. Kroje – `kroje-szukaj` i indeks TSV

```bash
kroje-szukaj --kategoria serif --pl                 # szeryfowe z kompletem ąćęłńóśźż
kroje-szukaj --kategoria sans --pl --zmienny -n 60  # zmienne bezszeryfowe
kroje-szukaj --kategoria mono --pl                  # do kodu
kroje-szukaj --zrodlo GUST                          # polskie kroje GUST
kroje-szukaj --zrodlo Fontsource --pl               # kroje spoza Google z Fontsource
kroje-szukaj "Space Grotesk" --pliki                # każdy plik rodziny ze ścieżką
kroje-szukaj inter --json                           # dla skryptów
```

Bez polecenia (awk po TSV):

```bash
I=/danaco/programy/zasoby/kroje/indeks-rodzin.tsv
awk -F'\t' '$2=="handwriting" && $3=="tak"' $I | cut -f1,7,9 | head -50
awk -F'\t' '$1 ~ /Grotesk/ && $3=="tak" && $4=="tak"' $I
```

Szczegóły rodziny Google Fonts: `web/kroje/google/ofl/<rodzina>/METADATA.pb` (projektant, osie,
podzbiory, data dodania), `DESCRIPTION.en_us.html`. Rozpoznanie kroju ze zrzutu:
`rozpoznaj-kroj`; wolny zamiennik kroju komercyjnego: `kroj-zastepczy`.
