# Łatki do repozytorium witryny (`/danaco/nexus/witryna/repozytorium`)

Zmiany planu wdrożenia SEO po stronie witryny Astro, przygotowane i zbudowane na kopii
repozytorium witryny (37 stron, `astro build` bez błędów). Łatka jest w formacie `git am`.
Pełna budowa z łatkami 0001–0007 (`wydania/zbuduj.sh --migawka`, 28.09.2026) przechodzi bramkę
cen, migracji (39 adresów) i odnośników (37 stron, 2275 odnośników) bez błędów; `wydania/kontrola.sh`:
vnu 0 błędów, axe 0 naruszeń, kontrast 0 poniżej AA, pa11y 0 błędów, przewijanie w poziomie 0 (po 0007), Lighthouse 99–100 we wszystkich
kategoriach na 8 stronach (telefon i komputer), CLS 0. Łatki 0001–0007 nakładają się czysto na
`ec6deeb` (dzisiejszy HEAD repozytorium witryny).

| Łatka | Zadania planu | Co robi |
|---|---|---|
| `0001-SEO-przed-publikacj-…patch` | Z18, Z19, Z22, Z23, Z12, Z6, zasada 3.4 | katalog narzędzi `/portal/narzedzia` (ten sam adres co w aplikacji), strona `/zastosowania` z ośmioma scenariuszami i 301 z `/portal/zastosowania`, `{?query}` w przekierowaniach, `/404` z kodem 404 i bez `canonical`, tytuł i opis strony głównej z kategorią, liczba programów z rejestru aplikacji, bez hasła „serwer w Polsce” |
| `0002-Bramka-migracji-…patch` | Z28 | `narzedzia/kontrola/migracja.mjs` w `wydania/zbuduj.sh`: każdy z 39 adresów mapy aplikacji ma w wersji stronę albo jedno 301; mapa bez `noindex`, kanoniczne na siebie. Sprawdzone: obecna wersja przechodzi, wersja bez katalogu narzędzi — kod 1 |
| `0003-Bramka-odno-nik-w-…patch` | Z24 | `narzedzia/kontrola/odnosniki.mjs`: ścieżki aplikacji (`/wyprobuj`, `/zaloguj`, `/m/…`, `/portal/konto`, `/portal/panel`) tylko pod `aplikacja.adres` z `witryna.json`, nigdy na domenie witryny. Po etapie 3 wystarczy wpisać `https://app.danaco-nexus.pl` i przebudować; wersja ze starym adresem daje 202 błędy |
| `0004-Bramka-cen-…patch` | Z25 | `narzedzia/kontrola/cennik.mjs` w `wydania/zbuduj.sh`: cena, cena za użytkownika, zakres pracy, zadania naraz, przestrzeń, okres próbny i kwoty przedłużenia zgodne z `GET /api/platnosci/cennik`. Pierwszy przebieg wykrył, że witryna podawała 1 i 4 zadania naraz (Osobisty, Pro), a aplikacja ma 4 i 8 — `cennik.json` poprawiony. Budowa bez sieci: `CENNIK_PLIK=zapisany.json` |
| `0005-Dane-strukturalne-…patch` | Z26 | jeden węzeł `Organization` o `@id` z serwisu grupy (`https://www.danaco-group.pl/#organization`), `legalName`, logo 180 px, marka z `@id` `https://danaco-nexus.pl/#marka`; 37 skryptów JSON-LD poprawnych, jeden `Organization` na stronę. `sameAs` po decyzji D5; serwis grupy musi mieć węzeł o tym samym `@id` (Z16) |
| `0006-robots.txt-…patch` | Z27 | `witryna.json` → `roboty`: `zablokowane` (np. roboty uczące modele) dostają `Disallow: /`, `osobneGrupy` — pełny zestaw zamkniętych ścieżek. Puste listy = dzisiejszy plik; decyzja D2 to wpisanie list i przebudowa |
| `0008-Tre-ci-portalu-odno-niki-…patch` | bramka odnośników przy świeżym eksporcie | `src/lib/markdown.js` przepisuje odnośniki treści aplikacji: przeniesione (`/portal/cennik`…) na stronę docelową, ścieżki aplikacji (`/wyprobuj`, `/portal/szukaj`…) na pełny adres aplikacji. Świeży eksport: 41 stron, 2601 odnośników, 0 błędów |
| `0007-Katalog-narzedzi-…patch` | poprawka do 0001 | kafle `/portal/narzedzia` nie poszerzają strony na telefonie (320–390 px); kontrola przewijania: 148 przebiegów, 0 z przewijaniem |
| `0009-Caddy-fragment-witryny-…patch` | Z29–Z30 (próba etapu 4 na przedsionku) | fragment Caddy witryny działa w ostatnim `handle` bloku adresu obok ścieżek aplikacji: bez `handle_errors` (strona błędu przez `file_server { status 404 }` dla `/404`, `/404.html` i ścieżek bez pliku — `/404` odpowiada 404), `narzedzia/caddy.mjs` odrzuca szablon z `handle_errors`, `wydania/zbuduj.sh` sprawdza fragment także w `handle`, plik klucza IndexNow w `public/`. Druga próba na przedsionku (wersja 20260928-224207-bced2b7): nagłówki aplikacji bez zmian, bez pętli `/s/…` |
| `0010-Tytu-strony-bez-podw-jn…patch` | po Z31 | tytuł bez podwójnej nazwy marki („… — Danaco Nexus — Danaco Nexus” w artykułach); wydanie witryny 20260928-231354-6f316db na przedsionku i produkcji (cofnięcie do 20260928-224207-bced2b7) |

Nałożenie i sprawdzenie:

```bash
git -C /danaco/nexus/witryna/repozytorium am /danaco/nexus/repozytorium/deploy/seo/witryna/0001-SEO-przed-publikacj-katalog-narz-dzi-zastosowania-pa.patch /danaco/nexus/repozytorium/deploy/seo/witryna/0002-Bramka-migracji-adres-w-w-budowie-wersji.patch /danaco/nexus/repozytorium/deploy/seo/witryna/0003-Bramka-odno-nik-w-wezwania-do-dzia-ania-pod-adresem-.patch /danaco/nexus/repozytorium/deploy/seo/witryna/0004-Bramka-cen-w-budowie-wersji-liczba-zada-naraz-jak-w-.patch /danaco/nexus/repozytorium/deploy/seo/witryna/0005-Dane-strukturalne-jedna-encja-sp-ki-wsp-lna-z-serwis.patch /danaco/nexus/repozytorium/deploy/seo/witryna/0006-robots.txt-z-decyzji-D2-roboty-blokowane-i-grupy-imi.patch /danaco/nexus/repozytorium/deploy/seo/witryna/0007-Katalog-narz-dzi-bez-przewijania-w-poziomie-na-telef.patch
```

```bash
cd /danaco/nexus/witryna/repozytorium && node narzedzia/przenies-narzedzia.mjs --ref main
```

Drugie polecenie odświeża `src/dane/narzedzia.json` i `src/dane/zastosowania.json` z gałęzi
`main` aplikacji (łatka niesie stan z gałęzi `seo/wdrozenie-planu`, commit `406ca9a`). Potem
zwykła ścieżka witryny: `wydania/zbuduj.sh` → `wydania/kontrola.sh` → przedsionek.

**Do sprawdzenia na przedsionku:** placeholder Caddy `{?query}` (znak „?” tylko przy niepustym
zapytaniu) — `curl -sI 'https://test.danaco-nexus.pl/portal/cennik?utm_source=test'` ma zwrócić
`location: /cennik?utm_source=test`, a bez zapytania `location: /cennik` (bez „?”).
Jeśli wersja Caddy go nie zna, zamień w `narzedzia/caddy.mjs` na `{uri}`-owy wariant z `@matcher`.

Poza łatką (decyzje właściciela): `sameAs` encji (D5), listy robotów w `roboty` (D2), przełączenie `aplikacja.adres` na `app.` (po DNS i Z21).
