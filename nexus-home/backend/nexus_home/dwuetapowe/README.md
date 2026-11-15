# dwuetapowe

## Cel

Drugi składnik logowania: aplikacja uwierzytelniająca (TOTP, RFC 6238) z kodami zapasowymi oraz klucze dostępu (WebAuthn) z własnym dekoderem CBOR. Opis działania i ograniczeń: `dokumentacja/drugi-skladnik.md`.

## Kto korzysta

`api/dwuetapowe.py` (trasy drugiego składnika), `nexus_accounts/api/account.py` i `nexus_accounts/api/sso.py` (wyzwanie po haśle i po koncie zewnętrznym), `nexus_accounts/accounts.py` (usunięcie danych konta), `administracja_kont.py` (zdjęcie drugiego składnika), testy `backend/tests/test_dwuetapowe.py`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | opis pakietu | zespół (git) | tak |
| `cbor.py` | dekoder CBOR (RFC 8949) w zakresie potrzebnym WebAuthn | zespół (git) | tak |
| `sekret.py` | szyfrowanie sekretów TOTP w bazie (AES-256-GCM, klucz z pliku konfiguracji etapu) | zespół (git) | tak |
| `totp.py` | generowanie i sprawdzanie kodów TOTP (HMAC-SHA1, 6 cyfr, krok 30 s) | zespół (git) | tak |
| `uslugi.py` | logika drugiego składnika: włączenie, kody zapasowe, klucze dostępu, wyzwania logowania | zespół (git) | tak |
| `webauthn.py` | weryfikacja rejestracji i asercji WebAuthn po stronie serwera | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
