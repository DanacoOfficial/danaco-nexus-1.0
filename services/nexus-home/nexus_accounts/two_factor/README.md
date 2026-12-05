<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_accounts/two_factor/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# two_factor

## Cel

Drugi składnik logowania programu kont: aplikacja uwierzytelniająca (TOTP, RFC 6238) z kodami zapasowymi oraz klucze dostępu (WebAuthn) z własnym dekoderem CBOR. Opis działania i ograniczeń: `docs/architecture/nexus/drugi-skladnik.md`. Pakiet przeniesiony z `nexus_home/dwuetapowe/` (P1 krok 4c).

## Kto korzysta

`nexus_accounts/api/two_factor.py` (trasy drugiego składnika), `nexus_accounts/api/account.py` i `nexus_accounts/api/sso.py` (wyzwanie po haśle i po koncie zewnętrznym), `nexus_accounts/accounts.py` (usunięcie danych konta), `nexus_accounts/admin.py` (zdjęcie drugiego składnika), `nexus_accounts/data_export.py` (eksport konta), `nexus_home/cli.py` (klucz szyfrujący), testy `services/nexus-api/tests/test_two_step.py`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | opis pakietu | zespół (git) | tak |
| `cbor.py` | dekoder CBOR (RFC 8949) w zakresie potrzebnym WebAuthn | zespół (git) | tak |
| `secret.py` | szyfrowanie sekretów TOTP w bazie (AES-256-GCM, klucz z pliku konfiguracji etapu) (dawniej `sekret.py`) | zespół (git) | tak |
| `totp.py` | generowanie i sprawdzanie kodów TOTP (HMAC-SHA1, 6 cyfr, krok 30 s) | zespół (git) | tak |
| `services.py` | logika drugiego składnika: włączenie, kody zapasowe, klucze dostępu, wyzwania logowania (dawniej `uslugi.py`) | zespół (git) | tak |
| `webauthn.py` | weryfikacja rejestracji i asercji WebAuthn po stronie serwera | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
