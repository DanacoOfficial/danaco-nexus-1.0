<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/dr.md -->
<!-- Responsibility:   Documents dr.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Powrót wersji i skutki braku kopii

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
| **Tytuł** | Powrót wersji i skutki braku kopii |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator |
| **Przeznaczenie** | Opisuje, co chroni powrót do poprzedniej wersji aplikacji, czego nie chroni brak kopii zapasowych i jak postąpić w typowych awariach. |
| **Zakres** | zabezpieczenia production, scenariusze awarii, zmiana decyzji o kopiach, test stosu |
| **Poza zakresem** | codzienna obsługa — [Runbook operacyjny](operations.md); wdrożenie — [Wdrożenie](deployment.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Runbook operacyjny](operations.md) · [Wdrożenie](deployment.md) · Rejestr blokad |
| **Źródła normatywne** | [ADR-0034](../../adr/nexus-mail/0034-without-helm-terraform-and-backup.md) · `deploy/release.conf` · `tools/nexus-mail-stack/scripts/smoke.sh` |
| **Zasada nadrzędna** | Production nie ma kopii zapasowych, a powrót wersji nie przywraca danych. |

---

## Spis treści

1. [Stan](#1-stan)
2. [Scenariusze](#2-scenariusze)
3. [Zmiana decyzji o kopiach](#3-zmiana-decyzji-o-kopiach)
4. [Test stosu](#4-test-stosu)

---

## 1. Stan

Production Nexus Mail nie ma kopii zapasowych ([ADR-0034](../../adr/nexus-mail/0034-without-helm-terraform-and-backup.md)). Nie ma więc celu punktu odtworzenia ani celu czasu odtworzenia z kopii: po utracie
danych production odtworzenie z kopii nie jest możliwe. Powrót do poprzedniej wersji aplikacji zapewnia punkt przywracania wydań (`sudo danaco-release rollback mail`), a nie dane.
Dysk serwera nie jest szyfrowany ([ADR-0082](../../adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md)).

| Co | Zabezpieczenie | Czego nie chroni |
|---|---|---|
| Wersja aplikacji | poprzednia wersja production zostaje do następnej zmiany; powrót jednym poleceniem | danych baz i poczty |
| Poczta przychodząca w czasie awarii | nadawcy ponawiają doręczenie do 5 dni (RFC 5321), MX wskazuje ten sam host | poczty już doręczonej i skrzynek |
| Konfiguracja serwera poczty | plan generowany generatorem z repozytorium (`tools/nexus-mail-server/render-host-plan.sh`) z pliku środowiska hosta w konfiguracji serwera, nakładany idempotentnie | wiadomości i kont zapisanych w serwerze |
| Domeny i klucze DKIM | klucze w `$DANACO_NEXUS_1_SECRETS_DIR`, rekordy w repozytorium DNS | — |

---

## 2. Scenariusze

| Zdarzenie | Postępowanie |
|---|---|
| Uszkodzenie wersji aplikacji | `sudo danaco-release rollback mail`; kontrola `mail-scenario.py --dym` |
| Utrata hosta lub danych serwera poczty | dane poczty i baz `control` i `admin` nie dają się odtworzyć; odbudowa: host z repozytorium, `nexus/deploy/poczta/zastosuj.sh --recovery`, `zaloz-etap.sh`, wydanie, ponowne założenie domen (`POST /v1/domains`) i skrzynek; użytkownicy synchronizują klientów od zera, a wiadomości z okna awarii dostarczą ponownie nadawcy; przy nowym adresie IP: rekordy A, AAAA i PTR oraz rozgrzewanie od początku ([wdrożenie](deployment.md), rozdział „Rozgrzewanie adresu IP”) |
| Wyciek sekretu | rotacja według [runbooku](operations.md); wyciek `mail_token_signing_key` wymaga nowego klucza bez `MAIL_TOKEN_PREVIOUS_KEY` (stare tokeny poczty przestają działać od razu) |

---

## 3. Zmiana decyzji o kopiach

Brak kopii oznacza przyjęcie ryzyka utraty poczty użytkowników po awarii dysku. Zmiana tej decyzji wymaga zatwierdzonej przez właściciela automatyzacji kopii
(osobna decyzja i zapis w rejestrze decyzji); repozytorium nie zawiera dziś żadnego narzędzia kopii ani testu odtworzenia.

---

## 4. Test stosu

`tools/nexus-mail-stack/scripts/smoke.sh` sprawdza na izolowanym projekcie Compose wyłącznie start stosu do zdrowia; nie dotyczy production.
Wynik z 30.09.2026: start stosu.

---

*Koniec dokumentu. Powrót wersji i skutki braku kopii — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
