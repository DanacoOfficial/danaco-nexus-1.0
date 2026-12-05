<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/seo/examples/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Pliki przykładowe witryny

Strona produktu i cztery strony zastosowań pokazują wyniki pracy Nexusa na materiałach
przygotowanych przez zespół Danaco: bez opinii klientów, bez zmyślonych klientów
i bez cytatów. Pliki leżą w `apps/nexus-web/public/examples/` i wchodzą do gita jako gotowe, małe
pliki (każdy do 300 kB). Wygenerowane są ręcznie skryptem z tego katalogu:

```
.venv/bin/python tools/nexus/seo/examples/generate.py
```

Generatora **nie** woła żaden hak `prebuild`/`pretest`: pakiet marki (`design/brand/nexus/`) leży poza gitem,
a budowa ma zostawiać drzewo czyste. Ponowne uruchomienie daje te same bajty PDF (`invariant=1`); DOCX niesie znacznik czasu zapisu, więc po ponownym uruchomieniu przywróć go z gita (`git checkout -- apps/nexus-web/public/examples/note-meetings.docx`), jeśli treść się nie zmieniła.
Skrypt kończy się kodem 1, gdy któryś plik przekracza 300 kB; test
`services/nexus-api/tests/test_materials_examples.py` pilnuje tego samego limitu i istnienia każdego pliku,
do którego prowadzi odnośnik `/przyklady/…` w treściach i w komponentach strony produktu.

## Cel

Generator i opis plików przykładowych witryny produktu: wyniki pracy Nexusa na materiałach przygotowanych przez zespół.

## Kto korzysta

Zespół Nexusa; generator uruchamia się ręcznie.

## Skąd biorą się materiały

| Plik | Źródło | Uwagi |
|---|---|---|
| `zdjecie-przed.webp`, `zdjecie-po.webp` | pakiet marki `landing/page/zasoby/babcia-stara.webp` i `babcia-ostra.webp` | ilustracje poglądowe zespołu Danaco (pakiet marki: „Pochodzenie obrazów”); zdjęcie „przed” to degradacja zdjęcia „po”, nie skan prawdziwej odbitki; podpisy na stronach mówią, że to przykład poglądowy |
| `card-birthday-a5.pdf` | zdjęcie „po” + tekst życzeń (reportlab, Lato) | A5 do druku, dane bez osób prywatnych |
| `invoices-sample.pdf` | reportlab | trzy faktury fikcyjnej firmy „Danaco Przykład Sp. z o.o.”, NIP przykładowy 000-000-00-00, kontrahenci „Kontrahent Przykładowy A/B/C” |
| `invoice-scan-before.webp` | pierwsza strona `invoices-sample.pdf` po zepsuciu (przechył, cień, ziarno, wyblaknięcie) | imitacja zdjęcia z telefonu |
| `summary-invoices-after.webp` | podgląd arkusza rysowany z tych samych danych | te same kwoty co w pliku XLSX |
| `summary-invoices.xlsx`, `summary-invoices.csv` | te same dane; XLSX składany bez zależności (openpyxl nie jest w środowisku), z formułami SUM; CSV ze średnikiem i BOM | sprawdzone otwarciem w LibreOffice |
| `card-en.pdf`, `card-pl.pdf`, `card-en.webp`, `card-pl.webp` | ten sam układ w dwóch językach (reportlab) | ilustruje zachowanie układu przy tłumaczeniu; treść fikcyjna |
| `note-meetings.docx` | python-docx | notatka z fikcyjnej rozmowy zespołu (role zamiast imion), streszczenie, ustalenia, zadania i fragment zapisu |

Faktury i notatka są pisane przez zespół; nie pochodzą od klientów i nie zawierają danych
osobowych. Nie dodawaj tu materiałów klientów ani opinii bez pisemnej zgody.

## Użycie w witrynie

- `apps/nexus-web/src/landing/sections.tsx` – „Jak to działa” (para „przed i po”) i „Zaufanie” (trzy pliki
  do pobrania); obrazy z `loading="lazy"`, `decoding="async"` i wymiarami (bez przesunięć układu).
- `services/nexus-api/content/portal/content-pages/01–04` – przykłady na stronach zastosowań.
- Pierwszy ekran strony nie pobiera żadnego z tych plików (kontrola: `media-przed-przewinieciem.js`
  z dopisanym wzorcem `/przyklady/`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `generuj.py` | generator plików z `apps/nexus-web/public/examples/` | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
