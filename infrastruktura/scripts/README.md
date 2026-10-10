# Skrypty infrastruktury

## Cel

Skrypty kluczy deweloperskich, konserwacji i testu dymnego.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz bramka wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dev-keys.sh` | Local CA, mail server certificate and DKIM keys for a development or test installation | zespół (git) | tak |
| `maintenance.sh` | Periodic maintenance calls of the control plane (nexus-mail-server README, "Zadania okresowe") | zespół (git) | tak |
| `smoke.sh` | F15 gate "compose healthy" and restore test on an isolated project (no published ports): | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
