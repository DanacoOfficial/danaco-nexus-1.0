# Skrypty infrastruktury

## Cel

Skrypty kluczy deweloperskich, konserwacji i testu dymnego.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dev-keys.sh` | lokalny urząd certyfikacji, certyfikat serwera poczty i klucze DKIM dla instalacji deweloperskiej lub testowej | zespół (git) | tak |
| `maintenance.sh` | zadania okresowe płaszczyzny sterowania (`serwer/README.md`, „Zadania okresowe”): godzinowe, dobowe i pętla `loop` w Compose | zespół (git) | tak |
| `smoke.sh` | test dymny: stos Compose zdrowy na izolowanym projekcie (bez publikowanych portów) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
