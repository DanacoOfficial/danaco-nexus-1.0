<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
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

Stan według przebiegu `wydania/e2e.sh staging --oczekujace` z 15.11.2026 (staging: Nexus `nr-27`, Nexus Home
`nr-18`).

| Scenariusz | Co sprawdza | Stan |
|---|---|---|
| `zaloz-konto-z-nexusa` | `nexus.` → „Załóż konto” → zakładanie konta Home z parametrem `next` → logowanie → powrót do aplikacji | działa |
| logowanie istniejącym kontem → aplikacja | pokrywa go test `nexus` (przeglądarka: Home → powrót do aplikacji, sesja, wylogowanie) | działa |
| `cennik` | cennik Home `GET /api/konto/platnosci/cennik` zgodny z umową (plany, kolejność, ceny netto, ceny brutto z VAT 23%, usługa `agent`, krotność, brak pól okresu próbnego i opłaty za miejsce); strona Nexusa i strona platformy pokazują każdy plan i jego cenę netto za miesiąc z Home (pozostałe kwoty raport wymienia bez wymagania: strona Nexusa podaje tylko kwoty netto) | działa, tylko odczyt |
| `konto-bez-asystenta` | konto na planie bez asystenta dostaje w aplikacji 402 `wymagany_plan_z_asystentem` i odesłanie do `danaco-nexus.pl/konto/plany` | działa |
| `platnosc-plan` | konto testowe w Home (ze zgodą na regulamin) → podpisane zdarzenie Stripe `customer.subscription.created` (cena `nexus_premium_month`) na webhook Home → plan `premium` i krotność 1 w `/api/dostep/ja`; `id_token` niesie tylko tożsamość (`sub`, adres, nazwa), bez pól `nexus_*` (decyzja D3: plan, limity i dostęp są przy koncie); asystent w Nexusie bez 402; na końcu `customer.subscription.deleted` i usunięcie konta. Tylko staging, na production pominięty | oczekuje na wydanie: Home z tokenem tylko tożsamości oraz Nexus stagingu ze schematem konta zgodnym z kodem |
| `wyprobuj-zamkniete` | `/wyprobuj` nie otwiera aplikacji bez konta i nie zakłada sesji; strona Nexusa może przekierować `/wyprobuj` na aplikację (301 na `app.`) | działa, tylko odczyt |
| `linki-prawne` | linki regulaminu, polityki, cookies i kontaktu na stronie platformy, w formularzu zakładania konta, na stronie Nexusa i w aplikacji prowadzą do `danaco-nexus.pl` i dają 200; kotwice sekcji tej samej strony (np. `#prywatnosc`) nie są linkami prawnymi | działa |
| `tabela-domen` | `danaco-nexus.pl`, `www.`, `nexus.`, `app.` (poza indeksem), `one.`, `poczta.`, `api.` i stagingi `test-*` (bez hasła 401, z hasłem 200 albo 302) zgodnie z `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/caddy/README.md` | działa, tylko odczyt |

Scenariusz zależny od niewydanych zmian jest w pełni napisany, ale ma w rejestrze (`SCENARIUSZE` w
`scenariusze_platformy.py`) powód w polu `oczekuje`: raport pokazuje stan `OCZEKUJE` z powodem, wynik
zostaje zielony. Po wydaniu zmiany usuwa się powód z rejestru. Wymuszenie przed wydaniem:
`wydania/e2e.sh staging --oczekujace`; wybór scenariuszy bez testów Nexusa i Nexus One:
`wydania/e2e.sh staging --tylko tabela-domen,cennik` (scenariusze `cennik`, `tabela-domen` i
`wyprobuj-zamkniete` tylko czytają; `platnosc-plan` zakłada i usuwa konto testowe; pozostałe logują się i na
końcu zamykają sesje).

Konto bez asystenta (`konto-bez-asystenta`): hasło i login jak konto dymne, z pliku
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/<production|staging>/smoke-account-without-assistant.env` (`NEXUS_SMOKE_LOGIN`, `NEXUS_SMOKE_PASSWORD`; inny plik:
`E2E_PLIK_KONTA_BEZ_ASYSTENTA`) albo ze zmiennych `E2E_EMAIL_BEZ_ASYSTENTA`, `E2E_HASLO_BEZ_ASYSTENTA`.
Konto musi leżeć na planie Nexus Free i nie może być kontem własnym ani kontem z planem `bez_limitu`.

Płatność planu (`platnosc-plan`) nie używa kluczy Stripe: podpisuje zdarzenia sekretem webhooka stagingu z pliku
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/staging/secrets/stripe-webhook-secret` (inny plik: `E2E_PLIK_SEKRETU_WEBHOOKA`; czyta go
root, więc przez `e2e.sh`). Konto testowe zakłada i usuwa sam scenariusz (adres `e2e-platnosc-…@test.invalid`);
w bazie Home zostają wpisy dziennika zdarzeń i rekord subskrypcji z identyfikatorami `cus_e2e_…`/`sub_e2e_…`.

## Kto korzysta

`wydania/wypchnij.sh` po teście dymnym stagingu (zielony wynik jest warunkiem promocji na production)
i operator wydań ręcznie:

```bash
wydania/e2e.sh staging     # albo production; opcje: --tylko scenariusze, --oczekujace
```

Konto testowe: `/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/<production|staging>/smoke-account.env`, hasło stagingu:
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/staging-test-account.env`. Pliki czyta root, więc `e2e.sh` z konta bez roota
uruchamia testy przez `sudo -n`. Kod wyjścia: 0 — zielone (pominięte nie psują wyniku), 1 — błąd, 2 — złe
użycie albo brak danych konta.

Logikę testów (bez żywego etapu) sprawdza kontrola repozytorium: `testy/` na mocku usług
(`pytest -n 4 testy-e2e/testy` z katalogu `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `e2e_platformy.py` | uruchomienie testów etapu, test Nexus One, raport i kod wyjścia | człowiek | tak |
| `nexus_przegladarka.mjs` | test Nexusa w przeglądarce (Playwright z `/danaco-nexus/danaco-programs`) | człowiek | tak |
| `scenariusze_platformy.py` | scenariusze platformy, rejestr z powodami oczekiwania na wydanie, tabela domen | człowiek | tak |
| `platforma_przegladarka.mjs` | części przeglądarkowe scenariuszy: wyrenderowana strona, „Załóż konto” → logowanie → aplikacja, linki w aplikacji | człowiek | tak |
| `testy/` | testy jednostkowe logiki na mocku Home, Nexus One Account i Sync oraz na mocku klienta HTTP dla scenariuszy platformy | człowiek | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych: testy nie zapisują zrzutów ani raportów, a testy jednostkowe piszą
tylko w katalogach tymczasowych pytest.
