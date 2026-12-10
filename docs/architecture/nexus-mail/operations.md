<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/operations.md -->
<!-- Responsibility:   Documents operations.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Runbook operacyjny

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Runbook operacyjny |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Opisuje codzienną obsługę instalacji Nexus Mail: stan, alerty, rotację sekretów, zadania portalu, kwarantannę, skrzynki współdzielone i dane osób. |
| **Zakres** | sprawdzanie stanu, alerty, rotacja kluczy i sekretów, zmiana planu Stalwarta, zadania administracyjne, limity, kwarantanna, skrzynki współdzielone, usunięcie konta, programy pocztowe, doręczalność, dane osób |
| **Poza zakresem** | wdrożenie i aktualizacje — [Wdrożenie](deployment.md); powrót wersji — [Powrót wersji i skutki braku kopii](dr.md); instalacja od zera — [Instalacja od zera](installation-from-zero.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Wdrożenie](deployment.md) · [Powrót wersji i skutki braku kopii](dr.md) · [Instalacja od zera](installation-from-zero.md) · [Architektura](architecture/README.md) · [API](api.md) |
| **Źródła normatywne** | `tools/nexus-mail-stack/compose` · `tools/nexus-mail-stack/scripts/maintenance.sh` · [README serwera](server-overview.md) |
| **Zasada nadrzędna** | Gdy polecenie z tego dokumentu i skrypt różnią się, rozstrzyga skrypt. |

---

## Spis treści

1. [Zasady użycia](#1-zasady-użycia)
2. [Stan i zdrowie](#2-stan-i-zdrowie)
3. [Alerty](#3-alerty)
4. [Rotacja kluczy i sekretów](#4-rotacja-kluczy-i-sekretów)
5. [Zmiana planu Stalwarta](#5-zmiana-planu-stalwarta)
6. [Zadania administracyjne w portalu](#6-zadania-administracyjne-w-portalu)
7. [Limity wysyłki](#7-limity-wysyłki)
8. [Kwarantanna](#8-kwarantanna)
9. [Skrzynki współdzielone](#9-skrzynki-współdzielone)
10. [Konto usunięte w Nexus Home](#10-konto-usunięte-w-nexus-home)
11. [Programy pocztowe bez OpenID Connect](#11-programy-pocztowe-bez-openid-connect)
12. [Doręczalność i zbieranie raportów](#12-doręczalność-i-zbieranie-raportów)
13. [Dane osób](#13-dane-osób)
14. [Aktualizacje aplikacji desktop](#14-aktualizacje-aplikacji-desktop)
15. [Kopie zapasowe](#15-kopie-zapasowe)
16. [Aktualizacje wersji](#16-aktualizacje-wersji)

---

## 1. Zasady użycia

Dokument opisuje codzienną obsługę instalacji Compose (`tools/nexus-mail-stack/compose`). Na serwerze produkcyjnym stos etapu uruchamia jednostka
`danaco-nexus-mail@<etap>` ([stos etapu](../../../tools/nexus-mail-stack/README.md)), a serwer poczty to usługa hosta `danaco-poczta`. Polecenia wydaje się
z katalogu `infrastruktura`; `dc` oznacza `docker compose -f compose/compose.yaml`.

---

## 2. Stan i zdrowie

| Pytanie | Polecenie lub miejsce |
|---|---|
| Czy wszystko działa? | `dc ps` (kolumna health); Grafana, tablica „Nexus Mail — stan usług” |
| Czy poczta przychodzi? | alert `MailPortDown`; `openssl s_client -starttls smtp -connect mail.<domena>:25` |
| Gdzie utknęła wiadomość? | portal administratora, ślad wiadomości (płaszczyzna sterowania, webhook Stalwarta) |
| Logi usługi | `dc logs --since 1h <usługa>`; Loki: `{service="<usługa>", level="error"}` |
| Kolejka wychodząca | WebUI Stalwarta: port 8080 kontenera `stalwart` nie jest publikowany — tunel SSH do jego adresu w sieci `internal` |

Logi są w JSON, bez treści wiadomości i danych osobowych (identyfikatory, kody, czasy).

---

## 3. Alerty

Reguły są w `compose/observability/alerts.yml` (Prometheus).

| Alert | Pierwsza reakcja |
|---|---|
| `ServiceDown` | `dc ps`, `dc logs <usługa>`; najczęściej brak bazy lub sekretu — usługa kończy się przy starcie z listą błędów konfiguracji |
| `MailPortDown` | `dc logs stalwart`; sprawdzić certyfikat i wolne miejsce na wolumenie |
| `CertificateExpiresSoon` | odnowić certyfikat SMTP i IMAP (`compose/tls`), `dc restart stalwart` |
| `ScrapeFailing` | eksporter metryk Stalwarta lub Caddy; nie wpływa na pocztę |
| `SlowHealth` | obciążenie hosta (`docker stats`), baza (`pg_stat_activity`) |

Alarmy o awariach trafiają na adres `support@danaco-nexus.pl`.

---

## 4. Rotacja kluczy i sekretów

| Zadanie | Postępowanie |
|---|---|
| Klucz API Stalwarta | `dc up -d --force-recreate stalwart-init control-plane`; inicjalizator tworzy nowy klucz przy każdym uruchomieniu |
| Klucz tokenów serwera poczty | obecny `mail_token_signing_key` przenieść do `MAIL_TOKEN_PREVIOUS_KEY` (publikowany w JWKS), nowy zapisać w `mail_token_signing_key`, odtworzyć `control-plane`; poprzedni usunąć po co najmniej 10 minutach (5 minut tokenu i 5 minut pamięci kluczy Stalwarta) |
| Pozostałe sekrety | nowy plik w `compose/secrets/<nazwa>`, `dc up -d --force-recreate <usługi>` |
| Klucz aplikacji `home_app_key` | nowy klucz w Home (`nexus-home-cli klucz-aplikacji nexus-mail`), plik w `compose/secrets/home_app_key`, odtworzenie `control-plane` i `admin-api` |
| Sekrety dla Nexus Home (`home_service_token`, `home_event_secret`) | nowa wartość w pliku etapu i równocześnie w plikach Home (`sekrety/nexus-mail-sekret-usluga`, `sekrety/zdarzenia-mail`) |
| Klucze DKIM domeny systemowej | `POST /v1/domains/{domena}/dkim/rotate`, publikacja nowych rekordów DNS; po propagacji zadanie `advance-dkim` uaktywnia nowe klucze i wycofuje stare ([README serwera](server-overview.md), „Rotacja kluczy DKIM domen systemowych”) |

---

## 5. Zmiana planu Stalwarta

Plan serwera (antyspam, domeny systemowe, rozmiar wiadomości) zmienia się zmiennymi w `compose/.env`, a potem `dc up -d --force-recreate stalwart-init stalwart`.
Ręczne zmiany w WebUI zostaną nadpisane przy następnym starcie — to zamierzone: plan jest jedynym źródłem konfiguracji.

---

## 6. Zadania administracyjne w portalu

| Zadanie | Gdzie i kto | Uwagi |
|---|---|---|
| Nowy administrator portalu | Role, nadanie roli w organizacji (owner, admin, helpdesk, auditor) | każda zmiana w audycie; właściciele platformy: `PLATFORM_OWNERS` ([wdrożenie](deployment.md), rozdział „Instalacja Compose”) |
| Konto przejęte albo spam z konta | Użytkownicy, Skrzynki, „Wstrzymaj wysyłkę” (helpdesk lub wyżej) | zapis w audycie; właściciel zmienia hasło i wylogowuje obce urządzenia w panelu konta Nexus Home (drugi składnik logowania to zakres Home); zakładka „Ślad wiadomości” pokazuje, co wyszło |
| Grupa (lista dystrybucyjna) w domenie organizacji | Domeny, „Grupy” przy domenie (admin lub owner) | tylko domeny zweryfikowane (rekordy DNS na miejscu) |
| Blokada prawna (legal hold) | Użytkownicy, Skrzynki, „Zabezpiecz (legal hold)” (admin lub owner, `policies.write`) | skrzynki i jej poczty nie da się usunąć, także przy usunięciu konta (reszta konta jest wtedy usunięta, a skrzynka znika po zdjęciu blokady), do zdjęcia blokady |
| Retencja poczty | Zasady, „Retencja poczty (dni, puste = bez limitu)” | dobowe zadanie `apply-retention` usuwa wiadomości starsze niż N dni ze skrzynek domen organizacji; skrzynki pod blokadą pomija ([ADR-0028](../../adr/nexus-mail/0028-retention-mail.md)); usunięcie jest nieodwracalne |
| Aliasy skrzynki | Użytkownicy, Skrzynki, „Aliasy” (adresy po przecinku) | płaszczyzna sterowania odrzuca adres zajęty albo w domenie niezweryfikowanej |
| Zasady logowania | Nexus Home | portal ich nie zmienia ([ADR-0031](../../adr/nexus-mail/0031-accounts-nexus-home.md)) |

Przydziału miejsca skrzynki w portalu nie ma — poczta jest bez limitów zależnych od planu i bez przydziałów ([ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)).

---

## 7. Limity wysyłki

Limitów wysyłania, odbierania i korzystania ze skrzynki nie ma, także w planie bezpłatnym ([ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)).

| Element | Stan |
|---|---|
| Portal | bez formularzy limitów |
| Płaszczyzna sterowania | bez tras `…/limits` i bez zadania `apply-limits` |
| Plan Stalwarta | bez progów na konto i bez progu nowych kont; kolejne nałożenie planu usuwa dawne zasady |
| Zabezpieczenia przed nadużyciem, które zostają | 429 na trasach HTTP, rozmiar wiadomości 50 MiB i 100 odbiorców (protokół), bany po błędach logowania, filtr spamu, wstrzymanie skrzynki (`suspended`) przez administratora |
| Rozgrzewanie adresu IP | operator może ustawić dzienny pułap całego serwera zmienną `WARMUP_DAILY_LIMIT` (domyślnie wyłączony) |
| Miejsce | bez przydziałów jedynym ograniczeniem jest dysk hosta — obserwuje go monitoring hosta |

---

## 8. Kwarantanna

Zakładka „Kwarantanna” w portalu pokazuje wiadomości z folderów Junk skrzynek organizacji: datę, skrzynkę, nadawcę, temat i wynik spamu; treści nie widać
([ADR-0029](../../adr/nexus-mail/0029-quarantine.md)).

| Akcja | Kto | Skutek |
|---|---|---|
| Zwolnij | owner, admin, helpdesk | wiadomość trafia do Odebranych i dostaje znacznik nie-spam |
| Usuń | owner, admin | kasuje nieodwracalnie; w skrzynce pod blokadą prawną portal odmawia (409) |

Komunikat o skrzynkach bez odpowiedzi oznacza błąd serwera poczty dla części skrzynek; lista jest wtedy niepełna. Każdy odczyt i każda akcja trafia do audytu (`organization.quarantine.*`).

---

## 9. Skrzynki współdzielone

Zakładka „Skrzynki współdzielone” w portalu ([ADR-0030](../../adr/nexus-mail/0030-mailboxes-shared.md)).

| Akcja | Działanie |
|---|---|
| Utwórz skrzynkę | zakłada adres w zweryfikowanej domenie organizacji (nazwy ról, na przykład `biuro` i `kontakt`, są dozwolone w domenach klienta); skrzynka nie ma hasła ani właściciela |
| Nadaj dostęp | przyjmuje adres skrzynki użytkownika tej samej organizacji i uprawnienia „odczyt” albo „odczyt i wysyłka”; ponowne nadanie zmienia uprawnienia |
| Odbierz dostęp | zdejmuje uprawnienia ze wszystkich folderów |
| Usuń skrzynkę | kasuje nieodwracalnie (pod blokadą prawną odmowa 409); adres pozostaje zarezerwowany na okres karencji |

Użytkownik widzi skrzynkę w webmailu jako konto udostępnione (przełącznik kont, „Wszystkie skrzynki”). Helpdesk i audytor widzą listę, zmiany wykonują owner i admin
(`shared.write`); każda zmiana trafia do audytu (`organization.shared.*`).

Uwagi eksploatacyjne:

| Uwaga | Postępowanie |
|---|---|
| Folder założony w skrzynce współdzielonej po nadaniu dostępu „odczyt” nie jest widoczny dla członków | ponowne „Nadaj dostęp” z tymi samymi uprawnieniami rozszerza je na nowe foldery |
| Pierwsze nadanie na świeżo założonej skrzynce może skończyć się błędem 409, jeśli serwer poczty nie utworzył jeszcze folderów konta grupowego | ponowić po chwili (niesprawdzone na działającym Stalwarcie) |
| „Odczyt i wysyłka” czyni członka członkiem konta grupowego Stalwarta (`memberGroupIds`): członek ma w swoim koncie tożsamość z adresem skrzynki i pełny dostęp do jej folderów, także nowych (zakładanie i usuwanie folderów i wiadomości; zakres przyjęty decyzją, ADR-0030) — nadawać tylko osobom, które mogą zarządzać całą skrzynką | wysyłka jako skrzynka: tożsamość z adresem skrzynki w koncie członka; przy samym „odczycie” serwer odrzuca nadawcę (`501 5.5.4`); test `tests/nexus-mail-server/integration/shared-mailbox.test.ts` |
| Wstrzymanie wysyłki i blokadę prawną skrzynki współdzielonej ustawia operator platformy (`PUT /v1/mailboxes/{id}/…` płaszczyzny sterowania), nie portal | — |

---

## 10. Konto usunięte w Nexus Home

Po usunięciu konta Home wysyła do Nexus Mail zdarzenie `konto_usuniete`, a Nexus Mail usuwa dane osoby od razu ([ADR-0102](../../adr/nexus-mail/0102-deletion-accounts-home.md)).

| Pozycja | Zapis |
|---|---|
| Zakres usunięcia | skrzynki z pocztą, kolejka wychodząca, konta zewnętrzne, grupy i domeny własne, zgoda rezerwacji, klucze WKD, urządzenia powiadomień, wpisy audytu, śladu i dziennika bezpieczeństwa o koncie |
| Rezerwacja adresu | adres usuniętego konta jest zarezerwowany przez 365 dni (sam adres i data), potem wraca do puli |
| Blokada prawna | zostaje tylko skrzynka pod blokadą (odpowiedź 409), reszta konta jest usunięta; Home ponawia zdarzenie, aż administrator zdejmie blokadę, wtedy skrzynka znika ([ADR-0110](../../adr/nexus-mail/0110-lock-legal-at-deletion-accounts.md)) |
| Zabezpieczenie | zadanie `sync-accounts` (co godzinę) usuwa dane kont, których Home już nie zna; wynik zawiera liczbę usuniętych skrzynek (`removed`) i kont, których skrzynka pod blokadą zostaje (`held`); zadanie zwalnia też rezerwacje adresów po upływie karencji |
| Poza usunięciem | sesje BFF w Valkey wygasają same; dzienniki procesów i członkostwo adresu na cudzych listach dystrybucyjnych zostają |

---

## 11. Programy pocztowe bez OpenID Connect

Dotyczy Thunderbirda, Apple Mail i telefonu przez IMAP. Konto nie ma hasła na serwerze poczty (katalog OIDC jest domyślny), więc osoba tworzy w webmailu „Hasła aplikacji”,
podaje nazwę programu i dostaje hasło pokazane raz. Odwołanie hasła w tym samym panelu działa od razu.

| Protokół | Ustawienie |
|---|---|
| IMAP | `mail.<domena>:993` (TLS) |
| SMTP | `mail.<domena>:465` (TLS) albo `587` (STARTTLS) |
| POP3 | `mail.<domena>:995` |
| Użytkownik | adres e-mail |

---

## 12. Doręczalność i zbieranie raportów

| Temat | Postępowanie |
|---|---|
| Adres na liście DNSBL | sprawdzić ślad wiadomości (źródło spamu), wstrzymać konto, złożyć wniosek o usunięcie z listy; do czasu usunięcia użyć przekaźnika (`OUTBOUND_RELAY=host:port` w `.env`) |
| Raporty DMARC i TLS-RPT | zadanie `collect-reports` (co godzinę) pobiera załączniki ze skrzynek `dmarc@` i `tlsrpt@`, parsuje je (RFC 7489, RFC 8460), zapisuje zestawienia w bazie `control` i oznacza wiadomości kluczem `$processed`; `purge-reports` usuwa sparsowane raporty starsze niż `REPORT_DATA_RETENTION_DAYS`; zestawienia: `GET /v1/reports/dmarc` i `GET /v1/reports/tls`, w portalu trasy raportów domeny |
| Raport, którego nie da się sparsować | wiadomość zostaje w skrzynce bez oznaczenia i trafia do dziennika zadania |
| Kolejka wychodząca | `GET /v1/queue` (lista wiadomości z liczbą prób i ostatnim błędem), `GET /v1/queue/summary`, `DELETE /v1/queue/{id}`; portal udostępnia je rolom platformy `queue.read` i `queue.write` jako `/v1/platform/queue` |
| Monitoring | `GET /v1/platform/monitoring` w admin-api (stan usług, ważność certyfikatów z `MONITOR_CERTIFICATE_TARGETS`, rozmiar kolejki); sondy hosta poczty należą do konfiguracji środowiska |

---

## 13. Dane osób

Administratorem danych jest użytkownik, a Danaco podmiotem przetwarzającym.

| Potrzeba | Sposób |
|---|---|
| Eksport poczty | `GET /v1/me/mailboxes/{id}/export` zwraca skrzynkę w formacie mboxrd (RFC 4155); folder i słowa kluczowe są w nagłówkach `X-Nexus-Folder` i `X-Nexus-Keywords`; wiadomość większa niż `EXPORT_MAX_MESSAGE_BYTES` nie jest pobierana w całości; jednocześnie trwa jeden eksport skrzynki (409 `export-in-progress`); eksport trafia do audytu (`mailbox.export`) |
| Eksport kalendarzy, zadań i kontaktów | standardowe protokoły CalDAV i CardDAV albo eksport ICS i vCard w kliencie |
| Klucze publiczne WKD | `GET /v1/me/openpgp-keys` |
| Usunięcie | usunięcie konta w Nexus Home ([Konto usunięte w Nexus Home](#10-konto-usunięte-w-nexus-home)) |
| Wylogowanie z Nexus Home | odbiornik `POST /v1/auth/backchannel-logout` ([ADR-0040](../../adr/nexus-mail/0040-logout-with-nexus-home.md)) zapisuje unieważnienie sesji; `userinfo` odrzuca tokeny poczty wystawione przed nim |

---

## 14. Aktualizacje aplikacji desktop

Manifest `latest.json` (`version`, `notes`, `pub_date`, `platforms.<platforma>.url` i `.signature`) leży w katalogu `data/desktop-releases` etapu. Bez niego trasa
`/desktop-releases/` odpowiada 404 ([ADR-0079](../../adr/nexus-mail/0079-route-updates-desktop.md)). Podpis pakietów składa krok wydania desktopu kluczem właściciela.

---

## 15. Kopie zapasowe

Production nie ma kopii zapasowych: [powrót wersji i skutki braku kopii](dr.md). Nieodwracalne są zwłaszcza retencja poczty, usunięcie skrzynki i usunięcie konta.
Dysk serwera nie jest szyfrowany; szyfrowanie poczty włącza osoba ([ADR-0082](../../adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md)).

---

## 16. Aktualizacje wersji

Procedura: [wdrożenie](deployment.md), rozdział „Aktualizacje”.

---

*Koniec dokumentu. Runbook operacyjny — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
