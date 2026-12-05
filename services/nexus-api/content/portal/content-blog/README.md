<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/content/portal/content-blog/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Materiały bloga portalu

Pliki `NN-adres.md`; tytuł bierze się z nagłówka `# `, reszta jest treścią. Wczytanie:

```
deploy/nexus-cli.sh materialy-portalu --katalog services/nexus-api/content/portal/content-blog --rodzaj blog --opublikuj
```

Bez `--opublikuj` pozycje lądują jako szkice do przejrzenia na `/portal/admin`.
Wczytanie jest powtarzalne – pozycja o tym samym adresie zostaje zaktualizowana.

Z `--synchronizuj` katalog jest jedynym źródłem prawdy dla swojego rodzaju: pozycje,
których nie ma wśród plików, znikają z portalu. Bez tej opcji wycofany materiał zostaje
w bazie, choć w repozytorium już go nie ma.

Blog opisuje **pracę z Nexusem i zmiany w produkcie** (tak brzmi podpis sekcji w portalu):
co się zmieniło, co stanęło w portalu i dlaczego produkt jest zbudowany tak, a nie inaczej.
Instrukcji „jak to zrobić dobrze” tu nie piszemy – te idą do centrum wiedzy.
Dokumentacja modułów mieszka osobno, w `services/nexus-api/content/portal/content-starter`, a poradniki
i odpowiedzi na częste pytania w `services/nexus-api/content/portal/content-knowledge` – te trzy działy nie mogą
powtarzać tych samych pozycji, bo czytelnik trafia wtedy trzy razy na to samo.

## Cel

Materiały bloga portalu: zmiany w produkcie i praca z Nexusem; instrukcje „jak to zrobić dobrze” należą do centrum wiedzy.

## Kto korzysta

Zespół Nexusa; pliki wczytuje polecenie materialy-portalu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `01-wydanie-2026-09-21.md` | Wydanie z 21 września 2026 | zespół (git) | tak |
| `02-prywatnosc-i-dane.md` | Prywatność w Nexusie: gdzie leżą Twoje pliki | zespół (git) | tak |
| `03-katalog-narzedzi.md` | Katalog narzędzi agenta otwarty w portalu | zespół (git) | tak |
| `05-plany-nexusa.md` | Plany platformy Nexus i co je różni | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
