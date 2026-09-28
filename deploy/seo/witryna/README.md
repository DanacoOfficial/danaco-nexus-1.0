# Łatki do repozytorium witryny (`/danaco/nexus/witryna/repozytorium`)

Zmiany planu wdrożenia SEO po stronie witryny Astro, przygotowane i zbudowane na kopii
repozytorium witryny (37 stron, `astro build` bez błędów). Łatka jest w formacie `git am`.

| Łatka | Zadania planu | Co robi |
|---|---|---|
| `0001-SEO-przed-publikacj-…patch` | Z18, Z19, Z22, Z23, Z12, Z6, zasada 3.4 | katalog narzędzi `/portal/narzedzia` (ten sam adres co w aplikacji), strona `/zastosowania` z ośmioma scenariuszami i 301 z `/portal/zastosowania`, `{?query}` w przekierowaniach, `/404` z kodem 404 i bez `canonical`, tytuł i opis strony głównej z kategorią, liczba programów z rejestru aplikacji, bez hasła „serwer w Polsce” |
| `0002-Bramka-migracji-…patch` | Z28 | `narzedzia/kontrola/migracja.mjs` w `wydania/zbuduj.sh`: każdy z 39 adresów mapy aplikacji ma w wersji stronę albo jedno 301; mapa bez `noindex`, kanoniczne na siebie. Sprawdzone: obecna wersja przechodzi, wersja bez katalogu narzędzi — kod 1 |

Nałożenie i sprawdzenie:

```bash
git -C /danaco/nexus/witryna/repozytorium am /danaco/nexus/repozytorium/deploy/seo/witryna/0001-SEO-przed-publikacj-katalog-narz-dzi-zastosowania-pa.patch /danaco/nexus/repozytorium/deploy/seo/witryna/0002-Bramka-migracji-adres-w-w-budowie-wersji.patch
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

Poza łatką (decyzje właściciela): encja `Organization` z `legalName` (D3), robots.txt wobec robotów
AI (D2), wezwania do działania na hoście `app.` (po Z21), bramka SEO w `wydania/kontrola.sh` (Z28).
