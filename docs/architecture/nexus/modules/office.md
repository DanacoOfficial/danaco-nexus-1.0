<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/modules/office.md -->
<!-- Responsibility:   Documents office.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Moduł biuro: Cloud, Poczta, Kalendarz

Trzy moduły aplikacji wykrywane automatycznie przez wspólny szkielet
(`apps/nexus-web/src/modules/<id>/`, `services/nexus-api/nexus/api/modules/<id>.py`, `services/nexus-api/nexus/tools/<nazwa>.py`).

| Moduł | Interfejs | API | Narzędzia agenta |
|---|---|---|---|
| Cloud | `apps/nexus-web/src/modules/cloud/` | `/api/cloud/*` (`nexus/api/modules/cloud.py`) | istniejące `cloud_browse`, `cloud_import`, `cloud_save` |
| Poczta | `apps/nexus-web/src/modules/mail/` | `/api/mail/*` (`nexus/api/modules/mail.py`) | `mail_list`, `mail_search`, `mail_read`, `mail_draft`, `mail_send` |
| Kalendarz | `apps/nexus-web/src/modules/calendar/` | `/api/calendar/*` (`nexus/api/modules/calendar.py`) | `calendar_list`, `calendar_create`, `calendar_update`, `calendar_delete` |

Wspólne elementy interfejsu trzech modułów leżą w `apps/nexus-web/src/modules/_office/` (katalog bez
`index.tsx`, więc rejestr go pomija): klient HTTP z nagłówkiem CSRF, ikony, okna, potwierdzenia.

## Zasada zatwierdzania

Asystent **nie wysyła poczty i nie usuwa wydarzeń sam**. Narzędzia `mail_send` i `calendar_delete`
zapisują propozycję w tabeli `biuro_oczekujace` (`nexus/models/office.py`, obsługa w
`nexus/pending.py`). Wykonuje ją dopiero użytkownik:

- Poczta prowadzi do „Oczekujące” prowadzi do „Sprawdź i wyślij” (edycja adresatów i treści) prowadzi do „Wyślij” prowadzi do potwierdzenie
  adresatów prowadzi do `POST /api/mail/send/<id>` (sesja + nagłówek `X-Nexus-Request`).
- Kalendarz prowadzi do pasek „Nexus prosi o usunięcie…” prowadzi do „Usuń” prowadzi do potwierdzenie prowadzi do
  `POST /api/calendar/pending/<id>/zatwierdz`.

Wysyłka jest chroniona przed podwójnym kliknięciem (stan `running` ustawiany atomowo), błąd SMTP
przywraca wiadomość do oczekujących z opisem błędu. Szkic w skrzynce (`mail_draft`, folder Szkice przez
IMAP APPEND) agent zapisuje sam – niczego nie wysyła.

## Cloud

Nexus pośredniczy w dostępie do Nextcloud hasłem aplikacji konta właściciela
(`DANACO_NEXUS_1_CLOUD_TOKEN_FILE`); przeglądarka nie łączy się z chmurą bezpośrednio. Klient:
`nexus/cloud_service.py` (httpx, asynchroniczny; ścieżki normalizuje ta sama funkcja co w narzędziach).

| Funkcja | Adres API | Nextcloud |
|---|---|---|
| Lista folderu, opis, miejsce | `GET lista`, `info`, `miejsce` | WebDAV PROPFIND |
| Pobieranie i podgląd | `GET pobierz?path=&inline=1`, `miniatura?fileid=` | GET (strumieniowo), `/index.php/core/preview` |
| Nowy folder, zmiana nazwy, przeniesienie/kopia | `POST folder`, `zmien-nazwe`, `przenies` | MKCOL, MOVE, COPY |
| Usuwanie do kosza, kosz, przywracanie | `POST usun`, `GET kosz`, `POST kosz/przywroc` | DELETE, `/dav/trashbin/<user>` |
| Wersje | `GET wersje`, `GET wersje/pobierz`, `POST wersje/przywroc` | `/dav/versions/<user>/versions/<fileid>` |
| Link publiczny (hasło, wygaśnięcie, wgrywanie do folderu) | `GET/POST udostepnienia`, `PATCH/DELETE udostepnienia/<id>` | OCS `files_sharing` |
| Ulubione, wyszukiwanie | `GET/POST ulubione`, `GET szukaj?q=` | PROPPATCH `oc:favorite`, REPORT, DAV SEARCH |
| Wgrywanie | `PUT plik?path=` (do 10 MB), kawałki: `POST przesylanie` prowadzi do `PUT przesylanie/<id>/<n>?path=` prowadzi do `POST przesylanie/<id>/zakoncz` | chunked upload v2 (`/dav/uploads/<user>/<id>`) |
| Wyślij do rozmowy | `POST do-rozmowy` | pobranie do magazynu Nexusa i wiadomość do asystenta |
| Synchronizacja | `GET synchronizacja` | adres serwera, WebDAV, kod QR (segno) |

Przeglądarka dzieli pliki większe niż 10 MB na kawałki po 10 MB (ponawia kawałek przy błędzie sieci
lub 5xx, na końcu składa plik; anulowanie usuwa kawałki). Nadpisanie pliku tworzy w Nextcloud nową
wersję – interfejs pyta o zgodę przy konflikcie nazw. Adres linku publicznego budowany jest z
`DANACO_NEXUS_1_CLOUD_PUBLIC_URL` (na przykład `https://cloud.danaco-nexus.pl/s/<token>`), a nie z adresu wewnętrznego.

## Poczta

Domyślny serwer `mail.danaco-group.pl` (Stalwart; skrzynkę `@nexus.mail.pl` użytkownik dodaje tak samo jak każde inne konto IMAP/SMTP): IMAP 993 (TLS, `UTF8=ACCEPT`), SMTP 465 (TLS) i 587
(STARTTLS), certyfikat zweryfikowany. Kod: `nexus/mail.py` (imaplib/smtplib w wątku; foldery ze
specjalnym przeznaczeniem – Szkice, Wysłane, Kosz; zmodyfikowane UTF-7 dla serwerów bez UTF8=ACCEPT).

Konto zapisuje administrator (hasło czytane bez echa, plik 600 tylko dla konta usług):

```bash
sudo -u <konto-usług> deploy/zapisz-poczte.sh      # zapis produkcja/dane/poczta.json + test logowania IMAP i SMTP
sudo -u <konto-usług> $DANACO_NEXUS_1_PROJECT_DIR/environments/production/nexus/current/.venv/bin/python -m nexus.mail sprawdz   # ponowny test
```

Format pliku (`DANACO_NEXUS_1_MAIL_CONFIG_FILE`, domyślnie `poczta.json` w katalogu danych):
`{"login", "password", "address", "name", "imap_host", "imap_port", "smtp_host", "smtp_port",
"smtp_security": "ssl" | "starttls"}`. Zmiana konta nie wymaga restartu usług.

Serwery skrzynki muszą mieć adresy publiczne i porty poczty (993, 143, 465, 587, 25): łączy się
z nimi maszyna Nexusa, więc formularz konta nie może posłużyć do sondowania usług na `127.0.0.1`
ani w sieci wewnętrznej. `POST /api/mail/accounts/check` i `POST /api/mail/accounts` odrzucają
inne serwery kodem 400 (`_konto`), a `nexus.mail` powtarza tę kontrolę przy każdym połączeniu IMAP
i SMTP (`sprawdz_serwer`) — zapisana nazwa może później wskazać inny adres.

Bezpieczeństwo czytania: treść HTML oczyszcza DOMPurify (osobna instancja, bez skryptów, formularzy,
ramek i zdarzeń) i jest wyświetlana w Shadow DOM (style e-maila nie wpływają na aplikację).
Zdalne obrazy są domyślnie zablokowane; „Pokaż obrazy” ładuje je przez proxy
`GET /api/mail/image?url=` (tylko publiczne adresy IP, porty 80/443, typy obrazów, do 5 MB,
najwyżej 3 przekierowania – bez ujawniania nadawcy adresu IP użytkownika). Obrazy `cid:` wskazują
załączniki wiadomości. Treść e-maili to dla agenta dane, nie polecenia (opis `mail_read`).

„Odpowiedz z Nexusem” (`POST /api/mail/reply-z-nexusem`) otwiera rozmowę, w której asystent czyta
wiadomość i przygotowuje odpowiedź narzędziem `mail_send` – trafia ona do „Oczekujących”.

## Kalendarz

CalDAV Nextcloud (to samo konto i hasło aplikacji co pliki). Kod: `nexus/calendar.py` (httpx + icalendar;
wystąpienia serii rozwija serwer przez `<C:expand>`). Identyfikator wydarzenia: `<kalendarz>/<plik>.ics`.
Czasy bez strefy są czasem `DANACO_NEXUS_1_CALENDAR_TIMEZONE` (Europe/Warsaw); zapis dołącza definicję strefy
(VTIMEZONE). Zmiana czasu wystąpienia serii przesuwa całą serię o tę samą różnicę; usunięcie dotyczy
całej serii (Nextcloud przenosi je do kosza kalendarza). Zapis używa `If-Match` (ETag) – równoległa zmiana
w telefonie daje komunikat „Wydarzenie zmieniło się w międzyczasie”.

Interfejs: widok tygodnia (siatka godzin, nakładające się wydarzenia obok siebie), miesiąca i listy na 14 dni
(domyślny na telefonie), filtr kalendarzy, dodawanie/zmiana/usuwanie, przypomnienia (VALARM), powtarzanie
(RRULE), „Zaplanuj z Nexusem” (`POST /api/calendar/schedule` – rozmowa, w której asystent sprawdza terminy
i dodaje wydarzenia) oraz instrukcja synchronizacji: Android przez DAVx⁵ (lub aplikację Nextcloud prowadzi do
„Synchronizuj kalendarz i kontakty”), iPhone (konto CalDAV), Thunderbird. Adres CalDAV:
`https://cloud.danaco-nexus.pl/remote.php/dav`.

## Konfiguracja (`.env`)

| Zmienna | Domyślnie | Znaczenie |
|---|---|---|
| `DANACO_NEXUS_1_MAIL_CONFIG_FILE` | `poczta.json` (w `DANACO_NEXUS_1_DATA_DIR`) | konto pocztowe |
| `DANACO_NEXUS_1_MAIL_TIMEOUT_S` | `30` | limit czasu IMAP/SMTP |
| `DANACO_NEXUS_1_MAIL_ATTACHMENTS_LIMIT_MB` | `25` | łączny rozmiar załączników wysyłanej wiadomości |
| `DANACO_NEXUS_1_CALENDAR_DEFAULT` | `personal` | kalendarz dla nowych wydarzeń |
| `DANACO_NEXUS_1_CALENDAR_TIMEZONE` | `Europe/Warsaw` | strefa czasów bez strefy |

Zależności Pythona: `icalendar`, `segno`. Tabelę `biuro_oczekujace` zakłada rewizja Alembic `0001` (`nexus-cli schemat --migruj`).

## Testy

```bash
cd backend
python -m pytest tests/test_office_cloud.py tests/test_office_mail.py tests/test_office_calendar.py
# z prawdziwym Nextcloud (na serwerze, jako serwer produkcyjny):
DANACO_NEXUS_1_TEST_CLOUD_TOKEN_FILE=$DANACO_NEXUS_1_SECRETS_DIR/nexus/production/cloud-token python -m pytest tests/test_biuro_*.py
cd ../frontend && npx vitest run src/__tests__/office.test.tsx
```

Atrapy: IMAP/SMTP (klasy zastępujące `imaplib.IMAP4_SSL` i `smtplib.SMTP_SSL`), CalDAV i Nextcloud
(`httpx.MockTransport`). Testy z prawdziwym Nextcloud pracują w katalogu i wydarzeniach testowych, które
na końcu usuwają (także z kosza). Poczty na prawdziwym serwerze testy nie używają (brak poświadczeń) –
sprawdzono jedynie połączenia TLS bez logowania.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
