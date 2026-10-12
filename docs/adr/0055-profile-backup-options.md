# Nexus One — Kopia profilu: stan i warianty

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
| **Tytuł** | Kopia profilu: stan i warianty |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Proponowana; wybór wariantu należy do właściciela, a do decyzji kod zostaje bez zmian |
| **Odbiorcy** | właściciel produktu · deweloper |
| **Przeznaczenie** | Opisuje stan kopii zapasowej profilu przeglądarki i trzy warianty dalszego postępowania z rekomendacją. |
| **Zakres** | stan kopii profilu, warianty (przywracanie, rezygnacja, szyfrowanie), rekomendacja, pytanie do właściciela |
| **Poza zakresem** | sam zapis kopii — [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](../../DECISIONS.md) |
| **Dokumenty powiązane** | [Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md) · [Synchronizacja kolekcji przez typ PREFERENCES](0027-collections-sync-via-preferences.md) · [Wymagania produktu](../architecture/prd.md) |
| **Źródła normatywne** | `przegladarka/webui/src/pages/cloud/cloud-app.ts` (`backupProfile`) · `przegladarka/browser/ui/webui/nexus_bridge_handler.cc` |
| **Zasada nadrzędna** | Do decyzji właściciela kopia profilu pozostaje w obecnym kształcie: plik JSON bez szyfrowania i bez przywracania. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Warianty](#2-warianty)
3. [Rekomendacja](#3-rekomendacja)
4. [Pytanie do właściciela](#4-pytanie-do-właściciela)

---

## 1. Kontekst

Wymagania produktu obejmują kopie zapasowe danych profilu przeglądarki „szyfrowane kluczem klienta” i integrację kopii z panelem
plików ([Wymagania produktu](../architecture/prd.md)). Obecnie ([Zapis pobranych plików do Nexus Cloud](0032-save-downloads-to-cloud.md))
przycisk „Kopia zapasowa profilu” w panelu plików zapisuje jeden plik `nexus-one-backup-<data>.json`
(`format: nexus-one-profile-backup`, `version: 1`) z kolekcjami, przestrzeniami roboczymi, odmianą motywu i rodzajem profilu.
Plik jest jawnym tekstem w plikach konta (magazyn szyfruje kluczem serwera) i nie ma funkcji przywracania. Zakładki, hasła, karty
i ustawienia przenosi Sync; kolekcje i przestrzenie robocze są synchronizowane z kontem
([Synchronizacja kolekcji przez typ PREFERENCES](0027-collections-sync-via-preferences.md)).

---

## 2. Warianty

| Wariant | Zakres | Praca | Skutek |
|---|---|---|---|
| A. Przywracanie | do istniejącego pliku dodać import: kolekcje przez dotychczasowe żądania mostka, przestrzenie robocze przez nowe `importWorkspace`; wybór pliku z plików konta | mała lub średnia (WebUI, jedno żądanie mostka, testy) | kopia daje się odtworzyć; nadal jawny tekst |
| B. Rezygnacja z ręcznej kopii | usunąć przycisk; wymagania kopii wypadają, bo Sync przenosi te same dane | mała (usunięcie, wymagania) | brak ochrony przed usunięciem danych w Sync: skasowane kolekcje znikają na wszystkich urządzeniach |
| C. Kopia szyfrowana | WebCrypto: klucz z hasła (PBKDF2 albo Argon2 w WASM) i AES-GCM, nagłówek z solą i wersją, przywracanie, zakres jak w A | średnia lub duża; zarządzanie hasłem i jego utratą | spełnia wymaganie szyfrowania; praca z zakresu bezpieczeństwa |

Haseł, zakładek i rozszerzeń nie da się wyciągnąć z WebUI (mostek ich nie udostępnia); pełna kopia profilu wymagałaby nowych punktów
mostka po stronie C++ albo spakowania katalogu profilu, czego ta decyzja nie obejmuje.

---

## 3. Rekomendacja

Wariant A teraz, wariant C w zakresie bezpieczeństwa (szyfrowanie dokłada się do gotowego formatu przez podniesienie `version`),
wariant B tylko wtedy, gdy właściciel uzna, że Sync wystarcza. Żaden wariant nie jest wykonany.

---

## 4. Pytanie do właściciela

Który wariant: A (przywracanie), B (rezygnacja) czy C (szyfrowanie po A)?

---

*Koniec dokumentu. Kopia profilu: stan i warianty — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
