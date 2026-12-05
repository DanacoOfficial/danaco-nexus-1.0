<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0024-cloud-storage-encryption-and-scanning.md -->
<!-- Responsibility:   Documents 0024-cloud-storage-encryption-and-scanning.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Szyfrowanie i skanowanie plików w usłudze Cloud (zastąpione)

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Szyfrowanie i skanowanie plików w usłudze Cloud (zastąpione) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) (2026-10-01): usługa plików Nexus One wycofana |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Zachowuje pierwotne decyzje projektowe usługi plików Nexus One: szyfrowanie segmentowe, wznawialne wysyłanie, skanowanie antywirusowe. |
| **Zakres** | pierwotne decyzje o szyfrowaniu, wysyłaniu i skanowaniu plików |
| **Poza zakresem** | obecna obsługa plików — [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) i [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) · [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) |
| **Źródła normatywne** | historia gałęzi repozytorium (usługa `chmura/` usunięta 2026-10-11) |
| **Zasada nadrzędna** | Pliki użytkownika przechowuje i skanuje usługa plików Nexusa; Nexus One nie ma własnego magazynu plików. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Pierwotne decyzje](#2-pierwotne-decyzje)
3. [Pierwotne uzasadnienie szyfrowania](#3-pierwotne-uzasadnienie-szyfrowania)
4. [Co zastąpiło decyzje](#4-co-zastąpiło-decyzje)

---

## 1. Kontekst i problem

Pierwotny projekt przewidywał usługę plików Nexus One w magazynie zgodnym z S3. Wymagania: wysyłanie wieloczęściowe
i wznawialne, pobieranie zakresów, szyfrowanie niezależne od dostawcy magazynu, skanowanie antywirusowe i limity planu.

---

## 2. Pierwotne decyzje

| Obszar | Wybór |
|---|---|
| Szyfrowanie | segmenty 64 KiB w AES-256-GCM z kluczem konta; losowy 8-bajtowy prefiks nonce, nonce segmentu `prefiks`, numer segmentu; dane dodatkowe z kluczem obiektu, numerem i znacznikiem ostatniego segmentu (konstrukcja STREAM wykrywa zamianę kolejności, przeniesienie i obcięcie); klucz danych konta zawinięty kluczem KEK |
| Wysyłanie | tus 1.0 na wieloczęściowym wysyłaniu S3: części od 5 MiB, reszta między żądaniami w bazie; długość rezerwowana w limicie planu przy tworzeniu wysyłania |
| Skanowanie | ClamAV (`INSTREAM`) po zakończeniu wysyłania; stany wersji `pending`, `clean`, `infected`, `unscanned`; pobranie `pending` kończy się kodem 409, a `infected` kodem 403 |
| Magazyn lokalny | MinIO z archiwalnego obrazu Bitnami (obrazy `minio/minio` przestały być publikowane); production miała używać MinIO budowanego ze źródeł, Ceph RGW albo S3 dostawcy |

---

## 3. Pierwotne uzasadnienie szyfrowania

| Kryterium | Szyfrowanie dostawcy S3 | Szyfrowanie całego obiektu w usłudze | Segmenty AES-GCM w usłudze |
|---|---|---|---|
| Niezależność od dostawcy magazynu | nie | tak | tak |
| Odczyt zakresu bez pobierania całości | tak | nie | tak |
| Wysyłanie przyrostowe | tak | nie | tak |
| Usunięcie konta jako niszczenie klucza | nie | tak | tak |

---

## 4. Co zastąpiło decyzje

Pliki użytkownika przechowuje usługa plików Nexusa. Przeglądarka używa jej przez API aplikacji Nexus
(panel plików, zapis pobrań), a szyfrowanie i skanowanie należą do Nexusa. Usługa plików Nexus One i jej magazyn zostały usunięte.

---

*Koniec dokumentu. Szyfrowanie i skanowanie plików w usłudze Cloud (zastąpione) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
