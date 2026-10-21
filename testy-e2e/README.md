# Testy end-to-end platformy

## Cel

Stały zestaw testów E2E całego Nexus 1.0 na żywym etapie: jedno konto testowe Nexus Home loguje się
do aplikacji tak, jak robi to klient. Testy tylko logują się i czytają; każdą sesję, którą założyły,
na końcu zamykają.

| Aplikacja | Co sprawdza |
|---|---|
| Nexus | przeglądarka (Playwright, Chromium): logowanie kontem Home, sesja `/api/auth/me` 200, wylogowanie (401), wylogowanie z Home |
| Nexus One | API tokenów jak przeglądarka Nexus One: logowanie w Home, kod PKCE klienta `nexus-one-desktop`, sesja Nexus One Account, token Sync, `userinfo`, serwer Sync przyjmuje token; na końcu unieważnienie tokenów i wylogowanie |
| Nexus Mail | pominięty do wdrożenia Nexus Mail |

Scenariusze platformy (umowa planów i dostępu z 07.10.2026: wejście do aplikacji wyłącznie z kontem Nexus Home):

| Scenariusz | Co sprawdza | Stan |
|---|---|---|
| `zaloz-konto-z-nexusa` | `nexus.` → „Załóż konto” → zakładanie konta Home z parametrem `next` → logowanie → powrót do aplikacji | oczekuje na wydanie |
| logowanie istniejącym kontem → aplikacja | pokrywa go test `nexus` (przeglądarka: Home → powrót do aplikacji, sesja, wylogowanie) | działa |
| `cennik` | strona Nexusa i strona platformy pokazują te same plany i kwoty co `GET /api/konto/platnosci/cennik` Home; cennik Home zgodny z umową (plany, kolejność, ceny netto, usługa `agent`, krotność, brak pól okresu próbnego i opłaty za miejsce) | oczekuje na wydanie |
| `konto-bez-asystenta` | konto na planie bez asystenta dostaje w aplikacji 402 `wymagany_plan_z_asystentem` i odesłanie do `danaco-nexus.pl/konto/plany` | oczekuje na wydanie i na konto testowe |
| `platnosc-plan` | konto testowe w Home → podpisane zdarzenie Stripe `customer.subscription.created` (cena `nexus_premium_month`) na webhook Home → plan `premium`, `nexus_plan` i `nexus_krotnosc_agenta` 1 w `/api/dostep/ja` i `id_token`, asystent w Nexusie bez 402; na końcu `customer.subscription.deleted` i usunięcie konta. Tylko przedsionek, na produkcji pominięty | oczekuje na wydanie Home przedsionka z sekretem webhooka |
| `wyprobuj-zamkniete` | `/wyprobuj` nie otwiera aplikacji bez konta i nie zakłada sesji | oczekuje na wydanie |
| `linki-prawne` | linki regulaminu, polityki, cookies i kontaktu na stronie platformy, w formularzu zakładania konta, na stronie Nexusa i w aplikacji prowadzą do `danaco-nexus.pl` i dają 200 | oczekuje na wydanie |
| `tabela-domen` | `danaco-nexus.pl`, `www.`, `nexus.`, `app.` (poza indeksem), `one.`, `poczta.`, `api.` i przedsionki `test-*` (bez hasła 401, z hasłem 200 albo 302) zgodnie z `platforma/caddy/README.md` | działa, tylko odczyt |

Scenariusz zależny od niewydanych zmian jest w pełni napisany, ale ma w rejestrze (`SCENARIUSZE` w
`scenariusze_platformy.py`) powód w polu `oczekuje`: raport pokazuje stan `OCZEKUJE` z powodem, wynik
zostaje zielony. Po wydaniu zmiany usuwa się powód z rejestru. Wymuszenie przed wydaniem:
`wydania/e2e.sh przedsionek --oczekujace`; wybór scenariuszy bez testów Nexusa i Nexus One:
`wydania/e2e.sh przedsionek --tylko tabela-domen,cennik` (scenariusze `cennik`, `tabela-domen` i
`wyprobuj-zamkniete` tylko czytają; pozostałe logują się i na końcu zamykają sesje).

Konto bez asystenta (`konto-bez-asystenta`): hasło i login jak konto dymne, z pliku
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/<production|staging>/smoke-account-without-assistant.env` (`NEXUS_SMOKE_LOGIN`, `NEXUS_SMOKE_PASSWORD`; inny plik:
`E2E_PLIK_KONTA_BEZ_ASYSTENTA`) albo ze zmiennych `E2E_EMAIL_BEZ_ASYSTENTA`, `E2E_HASLO_BEZ_ASYSTENTA`.
Konto musi leżeć na planie Nexus Free i nie może być kontem własnym ani kontem z planem `bez_limitu`.

Płatność planu (`platnosc-plan`) nie używa kluczy Stripe: podpisuje zdarzenia sekretem webhooka przedsionka z pliku
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/staging/secrets/stripe-webhook-secret` (inny plik: `E2E_PLIK_SEKRETU_WEBHOOKA`; czyta go
root, więc przez `e2e.sh`). Konto testowe zakłada i usuwa sam scenariusz (adres `e2e-platnosc-…@test.invalid`);
w bazie Home zostają wpisy dziennika zdarzeń i rekord subskrypcji z identyfikatorami `cus_e2e_…`/`sub_e2e_…`.

## Kto korzysta

`wydania/wypchnij.sh` po teście dymnym przedsionka (zielony wynik jest warunkiem promocji na produkcję)
i operator wydań ręcznie:

```bash
wydania/e2e.sh przedsionek     # albo produkcja; opcje: --tylko scenariusze, --oczekujace
```

Konto testowe: `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/<production|staging>/smoke-account.env`, hasło przedsionka:
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/staging-test-account.env`. Pliki czyta root, więc `e2e.sh` z konta bez roota
uruchamia testy przez `sudo -n`. Kod wyjścia: 0 — zielone (pominięte nie psują wyniku), 1 — błąd, 2 — złe
użycie albo brak danych konta.

Logikę testów (bez żywego etapu) sprawdza kontrola repozytorium: `testy/` na atrapie usług.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `e2e_platformy.py` | uruchomienie testów etapu, test Nexus One, raport i kod wyjścia | człowiek | tak |
| `nexus_przegladarka.mjs` | test Nexusa w przeglądarce (Playwright z `/danaco-nexus/danaco-programs`) | człowiek | tak |
| `scenariusze_platformy.py` | scenariusze platformy, rejestr z powodami oczekiwania na wydanie, tabela domen | człowiek | tak |
| `platforma_przegladarka.mjs` | części przeglądarkowe scenariuszy: wyrenderowana strona, „Załóż konto” → logowanie → aplikacja, linki w aplikacji | człowiek | tak |
| `testy/` | testy jednostkowe logiki na atrapie Home, Nexus One Account i Sync oraz na atrapie klienta HTTP dla scenariuszy platformy | człowiek | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych: testy nie zapisują zrzutów ani raportów, a testy jednostkowe piszą
tylko w katalogach tymczasowych pytest.
