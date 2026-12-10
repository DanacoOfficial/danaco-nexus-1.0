<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-mail-server/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Skrypty serwera

## Cel

Skrypty środowiska deweloperskiego i testu E2E serwera.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `dev-environment.mjs` | zapisuje środowisko planu Stalwarta i rekordy DNS lokalnego stosu deweloperskiego | zespół (git) | tak |
| `dev-stack.sh` | lokalny stos serwera poczty do pracy i testów integracyjnych: Stalwart, autorytatywny DNS, odbiornik SMTP, ClamAV milter, wystawca zastępczy; `STALWART_DIR` wskazuje katalog z `stalwart` i `stalwart-cli` 0.16.24 | zespół (git) | tak |
| `dev-issuer.mjs` | wystawca zastępczy tokenów poczty na porcie płaszczyzny sterowania (`controlPlane` w `dev-ports.json`), gdy płaszczyzna tam nie działa: dokument wykrywania i zbiór kluczy dla kontroli katalogu OIDC przy przeładowaniu ustawień Stalwarta; uruchamia go `dev-stack.sh up` | zespół (git) | tak |
| `render-host-plan.sh` | generuje plan Stalwarta serwera produkcyjnego z pliku środowiska hosta `DANACO_NEXUS_1_MAIL_HOST_ENVIRONMENT` (dwa etapy; `--check` porównuje z plikami) | zespół (git) | tak |
| `e2e-stalwart.mjs` | przełączniki Stalwarta dla stosu testów end-to-end klientów (`aplikacja/tests/e2e/stack.sh`) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
