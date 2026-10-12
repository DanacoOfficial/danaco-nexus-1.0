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
| **Przeznaczenie** | Instruuje użytkownika, jak zainstalować Nexus One na Windows i Linuksie, jak się zalogować i co zrobić, gdy logowanie się nie udaje. |
| **Zakres** | instalacja na Windows, w Debianie i Ubuntu, w Fedorze, RHEL i openSUSE, na pozostałych dystrybucjach, pierwsze uruchomienie, problem z logowaniem |
| **Poza zakresem** | instalacja dla właściciela i administratora — [Instalacja i sprawdzenie](instalacja-wlasciciel.md); wdrożenie firmowe — [Wdrożenie firmowe](../przegladarka/docs/wdrozenie-firmowe.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](README.md) |
| **Dokumenty powiązane** | [Instalacja i sprawdzenie](instalacja-wlasciciel.md) · [Konto przeglądarki to konto Nexus Home](adr/0072-browser-account-is-the-home-account.md) · [Brak formatu AppImage](adr/0052-no-appimage.md) |
| **Źródła normatywne** | `infrastruktura/update-server/README.md` · `przegladarka/build/linux/` · `przegladarka/scripts/package-windows.sh` |
| **Zasada nadrzędna** | Pakiety pojawiają się na stronie produktu w Nexus Home po opublikowaniu wydania; do tego czasu adresy w instrukcji nie wskazują gotowych plików. |

---

## Spis treści

1. [Przed instalacją](#1-przed-instalacją)
2. [Windows](#2-windows)
3. [Linux (Debian, Ubuntu)](#3-linux-debian-ubuntu)
4. [Linux (Fedora, RHEL, openSUSE)](#4-linux-fedora-rhel-opensuse)
5. [Inne dystrybucje Linuksa](#5-inne-dystrybucje-linuksa)
6. [Pierwsze uruchomienie](#6-pierwsze-uruchomienie)
7. [Gdy logowanie się nie udaje](#7-gdy-logowanie-się-nie-udaje)
8. [macOS i Android](#8-macos-i-android)

---

## 1. Przed instalacją

Pakiety pojawią się na stronie produktu w Nexus Home po opublikowaniu wydania; do tego czasu adresy poniżej nie wskazują jeszcze gotowych plików. Do logowania potrzebne jest konto
Nexus z adresem `@nexus.mail.pl`, które zakłada się w Nexus Home.

---

## 2. Windows

1. Pobierz instalator ze strony produktu i sprawdź jego sumę SHA-256 z wykazu na stronie.
2. Uruchom instalator. Instalacja jest dla bieżącego użytkownika i nie wymaga uprawnień administratora; skrót „Nexus One” pojawi się w menu Start.
3. Dopóki instalator nie jest podpisany certyfikatem wydawcy, Windows SmartScreen pokaże ostrzeżenie. Wybierz „Więcej informacji”, a potem „Uruchom mimo to”, jeśli suma SHA-256 pliku zgadza się z wykazem.
4. Po instalacji przeglądarka aktualizuje się sama.

---

## 3. Linux (Debian, Ubuntu)

Linux nie należy do pierwszego wydania (Windows x64 i Android, [Platformy i formaty pierwszego wydania](adr/0057-first-release-platforms.md)); opublikowane repozytorium działa, ale zawiera starsze wydania, a strona produktu Linuksa nie oferuje.

```bash
curl -fsSL https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.asc | sudo gpg --dearmor -o /usr/share/keyrings/nexus-one.gpg
echo "deb [signed-by=/usr/share/keyrings/nexus-one.gpg] https://api.danaco-nexus.pl/nexus-one2/update/repo stable main" | sudo tee /etc/apt/sources.list.d/nexus-one.list
sudo apt update && sudo apt install nexus-one
```

Odcisk klucza pakietów: `EE73 FA3A 7192 C7F1 E313  E439 267B 5DB6 40D4 B44E`. Aktualizacje przychodzą z `apt upgrade`.

---

## 4. Linux (Fedora, RHEL, openSUSE)

```bash
sudo curl -fsSL -o /etc/yum.repos.d/nexus-one.repo https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.repo
sudo dnf install nexus-one
```

Aktualizacje przychodzą z `dnf upgrade`.

---

## 5. Inne dystrybucje Linuksa

Pobierz archiwum `.tar.xz` ze strony produktu i rozpakuj je do `/opt`. Aktualizacje wymagają ponownego pobrania archiwum. Format AppImage nie jest dostarczany ([Brak formatu AppImage](adr/0052-no-appimage.md)).

---

## 6. Pierwsze uruchomienie

1. Konto zakłada się w Nexus Home, nie w przeglądarce: przy rejestracji powstaje konto z adresem `@nexus.mail.pl`, które jest jednocześnie kontem, skrzynką e-mail i kontem przeglądarki, a przy rejestracji
   wybierasz plan. Na stronie powitalnej wybierz „Załóż konto” (otwiera rejestrację w Nexus Home) albo, jeśli masz już konto, „Zaloguj się”.
2. Wybierz rodzaj profilu (osobisty, służbowy, rodzinny). Zmiana rodzaju jest możliwa tylko z profilu osobistego.
3. Asystent, pliki, kalendarz i synchronizacja zakładek, haseł i historii działają po zalogowaniu. Asystent i pliki wymagają aktywnego planu płatnego; konto bez planu zobaczy w ustawieniach Nexus napis
   „Bez planu” i przycisk wyboru planu.

---

## 7. Gdy logowanie się nie udaje

Jeśli po wyborze „Zaloguj się” widzisz stronę „Błąd 404” na adresie `/oauth/authorize`, napisz do wsparcia z podaniem wersji przeglądarki (`nexus://version`).

---

## 8. macOS i Android

Wersje na macOS i Androida są w przygotowaniu.

---

*Koniec dokumentu. Instalacja i pierwsze uruchomienie — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
