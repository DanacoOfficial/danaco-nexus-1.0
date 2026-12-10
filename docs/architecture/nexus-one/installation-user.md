<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/installation-user.md -->
<!-- Responsibility:   Documents installation-user.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Instalacja i pierwsze uruchomienie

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
| **Tytuł** | Instalacja i pierwsze uruchomienie |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | użytkownik |
| **Przeznaczenie** | Instruuje użytkownika, jak zainstalować Nexus One na Windows i Androidzie (pierwsze wydanie), jak się zalogować i co zrobić, gdy logowanie się nie udaje. |
| **Zakres** | instalacja na Windows i Androidzie, stan Linuksa i macOS, pierwsze uruchomienie, problem z logowaniem |
| **Poza zakresem** | instalacja dla właściciela i administratora — [Instalacja i sprawdzenie](installation-owner.md); wdrożenie firmowe — [Wdrożenie firmowe](../../../apps/nexus-one-browser/docs/deployment-letterhead.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](README.md) |
| **Dokumenty powiązane** | [Instalacja i sprawdzenie](installation-owner.md) · [Konto przeglądarki to konto Nexus Home](../../adr/nexus-one/0072-browser-account-is-the-home-account.md) · [Platformy i formaty pierwszego wydania](../../adr/nexus-one/0057-first-release-platforms.md) · Android: plan i stan |
| **Źródła normatywne** | `services/nexus-one-update-server/README.md` · `apps/nexus-one-browser/scripts/package-windows.sh` · `tools/nexus-one-stack/scripts/publish-android.sh` |
| **Zasada nadrzędna** | Pliki instalacyjne pojawiają się na stronie produktu w Nexus Home po opublikowaniu wydania; instrukcja nie podaje adresów plików ani repozytoriów, których strona jeszcze nie oferuje. |

---

## Spis treści

1. [Przed instalacją](#1-przed-instalacją)
2. [Windows](#2-windows)
3. [Android](#3-android)
4. [Linux i macOS](#4-linux-i-macos)
5. [Pierwsze uruchomienie](#5-pierwsze-uruchomienie)
6. [Gdy logowanie się nie udaje](#6-gdy-logowanie-się-nie-udaje)

---

## 1. Przed instalacją

Pliki instalacyjne pojawią się na stronie produktu w Nexus Home po opublikowaniu wydania; do tego czasu strona pokazuje pobieranie jako niedostępne. Do logowania potrzebne jest konto
Nexus z adresem `@nexus.mail.pl`, które zakłada się w Nexus Home.

---

## 2. Windows

1. Pobierz instalator ze strony produktu i sprawdź jego sumę SHA-256 z wykazu na stronie.
2. Uruchom instalator. Instalacja jest dla bieżącego użytkownika i nie wymaga uprawnień administratora; skrót „Nexus One” pojawi się w menu Start.
3. Instalator nie jest jeszcze podpisany certyfikatem wydawcy, więc Windows SmartScreen pokaże ostrzeżenie „system Windows ochronił ten komputer”. Sprawdź, czy suma SHA-256 pliku zgadza się z wykazem na stronie, wybierz „Więcej informacji”, a potem „Uruchom mimo to” ([Windows bez podpisu Authenticode do czasu certyfikatu](../../adr/nexus-one/0080-windows-unsigned-release.md)).
4. Po instalacji przeglądarka aktualizuje się sama.

---

## 3. Android

1. Na stronie produktu w Nexus Home wybierz kartę „Android”. Gdy aplikacja jest w Google Play, otwórz ją tam przyciskiem „Otwórz w Google Play”; plik APK ze strony służy do instalacji ręcznej.
2. Plik APK: pobierz go i sprawdź jego sumę SHA-256 z wykazu na stronie. Telefon poprosi o zgodę na instalację aplikacji z przeglądarki, z której pobrano plik; zgodę można cofnąć po instalacji.
3. Aplikacja z Google Play i plik APK ze strony są podpisane różnymi kluczami, więc jedno nie aktualizuje drugiego: zostań przy jednym źródle albo odinstaluj aplikację przed zmianą.
4. Aplikację z Google Play aktualizuje Google Play. Plik APK zainstalowany ręcznie wymienia się ręcznie, przez pobranie nowego pliku ze strony.

---

## 4. Linux i macOS

Linux i macOS nie należą do pierwszego wydania (Windows x64 i Android, [Platformy i formaty pierwszego wydania](../../adr/nexus-one/0057-first-release-platforms.md)); pakiety Linuksa (`.deb`, `.rpm`, archiwum `.tar.xz`) pojawią się
na stronie produktu z jego wydaniem, razem z poleceniem dodającym repozytorium. Repozytorium apt i dnf nie jest dostępne publicznie do tego czasu ([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](../../adr/nexus-one/0078-package-repository-not-public.md)).
Format AppImage nie jest dostarczany ([Brak formatu AppImage](../../adr/nexus-one/0052-no-appimage.md)).

---

## 5. Pierwsze uruchomienie

1. Konto zakłada się w Nexus Home, nie w przeglądarce: przy rejestracji powstaje konto z adresem `@nexus.mail.pl`, które jest jednocześnie kontem, skrzynką e-mail i kontem przeglądarki, a przy rejestracji
   wybierasz plan. Na stronie powitalnej wybierz „Załóż konto” (otwiera rejestrację w Nexus Home) albo, jeśli masz już konto, „Zaloguj się”.
2. Wybierz rodzaj profilu (osobisty, służbowy, rodzinny). Zmiana rodzaju jest możliwa tylko z profilu osobistego.
3. Asystent, pliki, kalendarz i synchronizacja zakładek, haseł i historii działają po zalogowaniu. Asystent i pliki wymagają aktywnego planu płatnego; konto bez planu zobaczy w ustawieniach Nexus napis
   „Bez planu” i przycisk wyboru planu.

---

## 6. Gdy logowanie się nie udaje

Jeśli po wyborze „Zaloguj się” widzisz stronę „Błąd 404” na adresie `/oauth/authorize`, napisz do wsparcia z podaniem wersji przeglądarki (`nexus://version`).

---

*Koniec dokumentu. Instalacja i pierwsze uruchomienie — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
