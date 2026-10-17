# Test E2E rozszerzenia

## Cel

Test end-to-end panelu rozszerzenia z atrapą panelu i stroną testową.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `deploy/wydania`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `atrapa-panelu.html` | atrapa panelu Nexusa do testu | zespół (git) | tak |
| `klucz_testowy.py` | Klucz urządzenia dla testowej bazy SQLite (testy e2e rozszerzenia) | zespół (git) | tak |
| `panel.e2e.mjs` | Test end-to-end rozszerzenia w Chromium (Playwright, rozpakowane rozszerzenie) | zespół (git) | tak |
| `strona-opinie.html` | strona testowa z opiniami | zespół (git) | tak |
| `uruchom.sh` | Testy e2e rozszerzenia na serwerze: budowa, serwer testowy Nexusa (SQLite, 127.0.0.1), | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
