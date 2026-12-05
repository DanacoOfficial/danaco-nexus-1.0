<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-home/documents/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# dokumenty

## Cel

Jedno źródło treści dokumentów platformy Danaco Nexus (regulamin, polityka prywatności, pliki cookie, kontakt) i generator statycznych stron `strona/terms.html`, `privacy.html`, `cookies.html`, `contact.html` oraz wykazu wersji `services/nexus-api/nexus_home/documents_versions.json`. Nowa wersja dokumentu obowiązuje od publikacji; zapowiedzi z wyprzedzeniem nie ma.

## Kto korzysta

Autorzy treści dokumentów (edycja `content.json`), wydanie strony (strony są plikami statycznymi), polecenie `nexus-home-cli zmiana-dokumentow` (wiadomość o zmianie dokumentów korzysta z wykazu wersji), test `services/nexus-api/tests/test_documents_platform.py` (pilnuje zgodności stron z danymi).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `content.json` | treść dokumentów w Markdown (akapity, listy, tabele), wersje i daty obowiązywania, dane administratora, kontakt | zespół (git) | tak |
| `generuj.py` | zapisuje strony do `strona/` i wykaz wersji do `services/nexus-api/nexus_home/`; `--sprawdz` kończy kodem 1, gdy pliki różnią się od danych | zespół (git) | tak |

## Sprzątanie

Brak plików tymczasowych. Po zmianie `content.json` należy uruchomić `python3 deploy/documents/generate.py` i zatwierdzić wygenerowane pliki razem z danymi.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
