<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0040-owner-decisions.md -->
<!-- Responsibility:   Documents 0040-owner-decisions.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Decyzje właściciela z 30.09.2026: platformy, hosting, ochrona, klucze, Android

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
| **Tytuł** | Decyzje właściciela z 30.09.2026: platformy, hosting, ochrona, klucze, Android |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30); punkt o hostingu zmieniony decyzją właściciela z 2026-10-12: bez Helm i Terraform, wdrożenie przez Docker Compose i skrypty wydań |
| **Odbiorcy** | deweloper · wydawca przeglądarki · administrator usług |
| **Przeznaczenie** | Zbiera sześć decyzji właściciela o platformach pierwszego wydania, hostingu usług, ochronie przed złośliwymi stronami, kluczach, Androidzie i kontach. |
| **Zakres** | platformy, hosting usług, ochrona, klucze kryptograficzne, zakres Androida, konta, skutki dla macOS i Androida |
| **Poza zakresem** | konta — [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) i [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md); ochrona — [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md) · [Wydania Nexus One przez lokalną kontrolę skryptów wydań](0074-releases-through-the-local-gate.md) · [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md) · Android — plan |
| **Źródła normatywne** | `infrastruktura/deploy/stos/` · `przegladarka/build/args/` · `przegladarka/browser/android/` |
| **Zasada nadrzędna** | Usługi Nexus One działają na serwerze Danaco Nexus przez Docker Compose i skrypty wydań, bez Helm i Terraform. |

---

## Spis treści

1. [Decyzje](#1-decyzje)
2. [Konsekwencje](#2-konsekwencje)

---

## 1. Decyzje

| Numer | Obszar | Decyzja |
|---|---|---|
| 1 | Platformy pierwszego wydania | Linux, Windows, macOS i Android; zawężone decyzją z 12.10.2026 do Windows x64 i Androida ([Platformy i formaty pierwszego wydania](0057-first-release-platforms.md)) |
| 2 | Hosting usług | serwer produkcyjny jak usługi Danaco Nexus: jednostki systemd, serwer Caddy, wspólne PostgreSQL 18 i Valkey; od 2026-10-12 bez Helm i Terraform, wdrożenie przez stos Docker Compose (`infrastruktura/deploy/stos`) i skrypty wydań; usunięcie warstwy Helm i Terraform jest zgodne z decyzją |
| 3 | Ochrona przed złośliwymi stronami | otwarte listy zagrożeń domyślnie, Google Safe Browsing jako wybór użytkownika, uzupełnienie [Brak kluczy Google API i usług Google](0010-no-google-services.md) |
| 4 | Klucze kryptograficzne | klucz CUP serwera aktualizacji i klucz OpenPGP repozytoriów apt i dnf generowane na serwerze produkcyjnym |
| 5 | Android | zakres „rdzeń i usługi”: przeglądarka z marką, `nexus://`, logowanie kontem, Sync, dostęp do plików i asystenta; bez panelu bocznego i przestrzeni roboczych wersji komputerowej; dystrybucja przez Google Play i własny APK |
| 6 | Konta | jedno konto dla usług powiązanych, adresy usług w domenie `danaco-nexus.pl`; projekt integracji: [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) |

W dawniejszej wersji punktu o hostingu wymieniono konta, Sync, pliki, asystenta i serwer aktualizacji oraz wariant Helm i Terraform
„jako opcję”; pliki i asystent nie są już usługami Nexus One.

---

## 2. Konsekwencje

- macOS: Chromium nie ma oficjalnej budowy macOS z Linuksa, więc sposób budowy i podpisu wymaga maszyny macOS albo zewnętrznego
  runnera ([Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md)).
- Android wymaga zależności Androida w checkoutcie Chromium (około 40 GB) i celu `chrome_public_apk`
  (Android — plan).
- Serwer aktualizacji i repozytoria pakietów działają pod `danaco-nexus.pl` zamiast pierwotnej domeny; adresy wkompilowuje łatka
  `080-updater.patch`.

---

*Koniec dokumentu. Decyzje właściciela z 30.09.2026: platformy, hosting, ochrona, klucze, Android — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
