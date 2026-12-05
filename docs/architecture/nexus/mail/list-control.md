<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/mail/list-control.md -->
<!-- Responsibility:   Documents list-control.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Korespondencja stała — lista kontrolna wiadomości Nexusa

| | |
|---|---|
| **Dotyczy** | 3 wiadomości z `services/nexus-api/nexus/portal/mail_templates` (`strony-wycofanie`, `kontakt-zespol`, `kontakt-potwierdzenie`); źródło: `tools/nexus/mail/content.py`, `system.py` |
| **Poza zakresem** | Wiadomości kont, płatności, grup i dokumentów prowadzi Nexus Home. W `content.py` mają `wdrozona=False`; ich lista kontrolna należy do dokumentacji Home |
| **Narzędzie** | `tools/nexus/mail/dispatch_sample.py` — kontrola treści i wysyłka próbna z przykładowymi zmiennymi |
| **Kiedy powtarzać** | po każdej zmianie w `tools/nexus/poczta/`, po zmianie `DANACO_NEXUS_1_PORTAL_COMPANY_*` albo nadawcy poczty |
| **Ostatnia próba** | kontrola treści i render w lokalnym mailpit z 29.09.2026 (wiadomości 25–27 dawnej listy: wynik OK); doręczenie do skrzynek zewnętrznych — do wykonania |

Polecenia uruchamia się interpreterem środowiska warstwy serwerowej (`$PY` — to samo, w którym działają testy,
na przykład `services/nexus-api/.venv/bin/python` po `uv sync`), bo narzędzie składa wiadomości kodem aplikacji.

## 1. Kontrola treści (bez wysyłki)

```
$PY tools/nexus/mail/dispatch_sample.py --sprawdz
python3 tools/nexus/mail/build.py --sprawdz
```

Pierwsze polecenie składa każdą wiadomość tym samym kodem co production (`korespondencja.zbuduj`) z przykładami
z `wiadomosci.json` i dla każdej sprawdza: brak resztek składni szablonu, odsyłacze wyłącznie `https://`
albo `mailto:`, dane firmy w stopce wersji tekstowej i HTML, brak zdań wycofanych. Kod 1, gdy którakolwiek
wiadomość ma usterkę. Drugie — że pakiet szablonów zgadza się ze źródłem. Test `services/nexus-api/tests/test_dispatch_sample.py`
robi to samo w kontroli wydań.

## 2. Render w lokalnym serwerze testowym (mailpit)

Wiadomości nie wychodzą poza serwer. Wolne porty dobrać przed startem (`ss -ltn`).

```
$DANACO_NEXUS_1_PROGRAMS_DIR/bin/mailpit --smtp 127.0.0.1:18025 --listen 127.0.0.1:18026 --database "$TMPDIR/mailpit-proba.db" &
$PY tools/nexus/mail/dispatch_sample.py --do proba@danaco-nexus.test --port 18025
curl -s http://127.0.0.1:18026/api/v1/messages | jq '.total'                 # oczekiwane: 3
curl -s http://127.0.0.1:18026/api/v1/message/<ID>/html-check | jq '.Total'  # zgodność z klientami poczty
```

Podgląd w przeglądarce: tunel na port 18026 i `http://127.0.0.1:18026/`. Sprawdzić: polskie znaki w temacie
i treści, obie wersje (HTML i tekst), przyciski i odsyłacze, stopkę z danymi spółki, tryb ciemny klienta.
Po próbie zatrzymać mailpit i usunąć bazę.

## 3. Doręczenie na stagingu — do wykonania przez operatora

Warunek: działająca poczta systemowa (`GET /api/portal/state` prowadzi do `poczta_dziala: true`) i `DANACO_NEXUS_1_PORTAL_COMPANY_*`
w konfiguracji stagingu. Wysyłka drogą production — kontem systemowym z konfiguracji środowiska — na skrzynkę
testową właściciela (zewnętrzną: Gmail albo Outlook):

```
sudo -u <konto-usług> bash -c 'set -a; . $DANACO_NEXUS_1_SECRETS_DIR/nexus/staging/nexus.env; \
  exec <venv stagingu>/bin/python tools/nexus/mail/dispatch_sample.py --do <skrzynka testowa> --przez-portal'
```

Dla każdej wiadomości zapisać: nagłówek `Authentication-Results` (spf, dkim, dmarc = pass), folder (odebrane
czy spam), polskie znaki, działające odsyłacze, dane spółki w stopce.

## 4. Lista wiadomości

Kolumny: kontrola treści i render — wynik próby z 29.09.2026 (w nawiasie odsetek właściwości HTML obsługiwanych
przez klientów poczty według kontroli mailpit); doręczenie — do wykonania według sekcji „Doręczenie na stagingu — do wykonania przez operatora”.

| Nr | Kod | Wiadomość | Zdarzenie wyzwalające | Nadawca | Treść | Render | Doręczenie |
|---|---|---|---|---|---|---|---|
| 1 | `strony-wycofanie` | Zapowiedź wycofania publikacji stron ponad limit planu | Pętla produkcyjna (`DANACO_NEXUS_1_LOOPS_PRODUCTION=1`, kontrola `DANACO_NEXUS_1_PAGES_LIMITS`): strony ponad limit planu dostają termin wycofania po karencji `DANACO_NEXUS_1_PAGES_GRACE_DAYS` — raz na termin. | Nexus | OK | OK (89,2%) | do wykonania |
| 2 | `kontakt-zespol` | Zgłoszenie z formularza kontaktowego — powiadomienie zespołu | Zgłoszenie z formularza kontaktowego (`POST /api/portal/contact`); odbiorca `DANACO_NEXUS_1_PORTAL_CONTACT_TEAM` (pusty = adres pomocy), Reply-To nadawcy. | Nexus | OK | OK (90,9%) | do wykonania |
| 3 | `kontakt-potwierdzenie` | Potwierdzenie przyjęcia wiadomości z formularza kontaktowego | To samo zgłoszenie; odbiorca — adres z formularza. Termin odpowiedzi tylko z `DANACO_NEXUS_1_PORTAL_CONTACT_TIME_REPLIES`. | Nexus | OK | OK (89,0%) | do wykonania |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
