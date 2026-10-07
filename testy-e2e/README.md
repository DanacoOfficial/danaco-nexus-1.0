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

## Kto korzysta

`wydania/wypchnij.sh` po teście dymnym przedsionka (zielony wynik jest warunkiem promocji na produkcję)
i operator wydań ręcznie:

```bash
wydania/e2e.sh przedsionek     # albo produkcja
```

Konto testowe: `nexus-home/<etap>/konfiguracja/dym-konto.env`, hasło bramy przedsionka:
`/etc/danaco/nexus-one/przedsionek-konto-testowe.env`. Pliki czyta root, więc `e2e.sh` z konta bez roota
uruchamia testy przez `sudo -n`. Kod wyjścia: 0 — zielone (pominięte nie psują wyniku), 1 — błąd, 2 — złe
użycie albo brak danych konta.

Logikę testów (bez żywego etapu) sprawdza bramka repozytorium: `testy/` na atrapie usług.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `e2e_platformy.py` | uruchomienie testów etapu, test Nexus One, raport i kod wyjścia | człowiek | tak |
| `nexus_przegladarka.mjs` | test Nexusa w przeglądarce (Playwright z `/danaco/programy`) | człowiek | tak |
| `testy/` | testy jednostkowe logiki na atrapie Home, Nexus One Account i Sync | człowiek | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych: testy nie zapisują zrzutów ani raportów, a testy jednostkowe piszą
tylko w katalogach tymczasowych pytest.
