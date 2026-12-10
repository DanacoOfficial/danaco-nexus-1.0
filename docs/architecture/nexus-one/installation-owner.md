<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/installation-owner.md -->
<!-- Responsibility:   Documents installation-owner.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Instalacja i sprawdzenie (dla właściciela i administratora)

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
| **Tytuł** | Instalacja i sprawdzenie (dla właściciela i administratora) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | właściciel produktu · administrator IT · wydawca przeglądarki |
| **Przeznaczenie** | Opisuje instalację wydania nexus-one2 na Windows i Linuksie, sprawdzenie funkcji po zalogowaniu, znane problemy i brakujące platformy. |
| **Zakres** | instalacja na Windows i Linuksie, funkcje do sprawdzenia po zalogowaniu, znane problemy, czego jeszcze nie ma |
| **Poza zakresem** | instrukcja użytkownika — [Instalacja i pierwsze uruchomienie](installation-user.md); instalator MSI dla organizacji — [Wdrożenie firmowe](../../../apps/nexus-one-browser/docs/deployment-letterhead.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](README.md) |
| **Dokumenty powiązane** | [Instalacja i pierwsze uruchomienie](installation-user.md) · [Wdrożenie firmowe](../../../apps/nexus-one-browser/docs/deployment-letterhead.md) · [Stan weryfikacji](validation/gates.md) · Blokady |
| **Źródła normatywne** | `apps/nexus-one-browser/scripts/package-windows.sh` · `services/nexus-one-update-server/README.md` · `tools/nexus-one-stack/scripts/publish-packages.sh` |
| **Zasada nadrzędna** | Instalacja na Windows jest niepodpisana do czasu dostarczenia certyfikatu Authenticode (opcjonalnego); SmartScreen pokazuje wtedy ostrzeżenie. |

---

## Spis treści

1. [Windows](#1-windows)
2. [Linux (Debian, Ubuntu)](#2-linux-debian-ubuntu)
3. [Linux (Fedora, RHEL, openSUSE)](#3-linux-fedora-rhel-opensuse)
4. [Znane problemy](#4-znane-problemy)
5. [Czego jeszcze nie ma](#5-czego-jeszcze-nie-ma)

---

## 1. Windows

1. Uruchom `dist/windows/NexusOneSetup.exe` (wynik `apps/nexus-one-browser/scripts/package-windows.sh`; instalacja dla bieżącego użytkownika, bez uprawnień administratora; instaluje aktualizator i pobiera przeglądarkę
   z serwera aktualizacji, więc wymaga opublikowanego wydania) albo pełny instalator `NexusOne-<wersja>-win-x64.exe`. Bez certyfikatu Authenticode (Blokady) pakowanie też tworzy
   `NexusOneSetup.exe`: oznaczenie aplikacji dostaje on w podpisie nośnikowym ([Windows bez podpisu Authenticode do czasu certyfikatu](../../adr/nexus-one/0080-windows-unsigned-release.md); działanie niesprawdzone w maszynie Windows). Instalator nie jest jeszcze podpisany,
   więc SmartScreen pokaże ostrzeżenie: „Więcej informacji”, potem „Uruchom mimo to”. Stare pliki wydań 1001–1004 nazywają się `NexusOne2-…`.
2. Przeglądarka instaluje się w `%LOCALAPPDATA%\Danaco\Nexus One`; skrót „Nexus One” pojawia się w menu Start i na pulpicie. Nowsza wersja instaluje się na starszą, a dane profilu zostają.
3. Pierwsze uruchomienie: strona powitalna, „Zaloguj się”, logowanie kontem Nexus Home (konto z adresem `@nexus.mail.pl`, to samo co w aplikacji Nexus), „Zalogowano”. Od tej chwili działają:
   - asystent (nowa karta, panel „Asystent Nexus”): asystent Nexusa z tą samą historią,
   - panel „Nexus Cloud”: pliki Nexusa (przeglądanie, wysyłanie, edycja plików tekstowych, udostępnianie linkiem, także z prawem edycji, hasłem i datą wygaśnięcia; od wydania 1003: nowy folder, zmiana nazwy,
     przenoszenie, kosz, wersje, ulubione),
   - „Historia” w panelu asystenta: te same rozmowy co w aplikacji Nexus, z kontynuacją (od wydania 1003); spinacz przy polu rozmowy na nowej karcie dołącza pliki z plików Nexusa albo z komputera,
   - zakładki, hasła i historia synchronizują się między przeglądarkami zalogowanymi tym kontem,
   - „Incognito” przy polu rozmowy: rozmowa nie zapisuje się w historii Nexusa (w oknie incognito przeglądarki zawsze),
   - nowa karta pokazuje „Dziś w kalendarzu” (kalendarz konta Nexus) i „Ostatnie w Cloud”, a tryb „Szukaj w plikach” przeszukuje pliki; u góry stan synchronizacji i miejsca w plikach,
   - w pasku adresu `@nexus`, spacja i pytanie zadają je asystentowi Nexusa (od wydania 1003).
4. Ustawienia Nexus (ikona koła zębatego na pasku modułów): strona lewa albo prawa paska modułów i panelu, ukrywanie paska, zwijanie rozmowy na nowej karcie, ochrona przed niebezpiecznymi stronami,
   przeglądarka domyślna, motyw ciemny, konto i wylogowanie.

---

## 2. Linux (Debian, Ubuntu)

Linux nie należy do pierwszego wydania, a repozytorium apt i dnf nie jest dostępne publicznie do jego wydania: serwer Caddy odpowiada 404 na ścieżki Linuksa pod `/nexus-one2/update/repo/`
([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](../../adr/nexus-one/0078-package-repository-not-public.md)); polecenia poniżej zadziałają po wydaniu Linuksa i zdjęciu reguły serwera Caddy. Pakiety leżą na serwerze.
Repozytorium apt podpisane kluczem pakietów Nexus One:

```bash
curl -fsSL https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.asc | sudo gpg --dearmor -o /usr/share/keyrings/nexus-one.gpg
echo "deb [signed-by=/usr/share/keyrings/nexus-one.gpg] https://api.danaco-nexus.pl/nexus-one2/update/repo stable main" | sudo tee /etc/apt/sources.list.d/nexus-one.list
sudo apt update && sudo apt install nexus-one
```

Odcisk klucza: `EE73 FA3A 7192 C7F1 E313  E439 267B 5DB6 40D4 B44E`.

---

## 3. Linux (Fedora, RHEL, openSUSE)

Repozytorium dnf, pakiety i indeks podpisane tym samym kluczem:

```bash
sudo curl -fsSL -o /etc/yum.repos.d/nexus-one.repo https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.repo
sudo dnf install nexus-one
```

---

## 4. Znane problemy

- Jeśli logowanie kończy się stroną Nexusa „Błąd 404 — Tu nic nie ma” na adresie `/oauth/authorize`, to service worker aplikacji Nexus przejmuje przekierowanie logowania. Poprawka jest w aplikacji Nexus
  (`/oauth/` na liście wykluczeń service workera) i opisana w [Service worker aplikacji Nexus](integration/nexus-service-worker-oauth.md); przeglądarka nic tu nie zmieni. Wystawcą logowania jest Nexus Home
  (`danaco-nexus.pl/oauth/authorize`); czy problem nadal występuje na tym adresie, nie sprawdzono.

---

## 5. Czego jeszcze nie ma

| Platforma lub funkcja | Stan |
|---|---|
| macOS | kod i skrypty są; brak Maca i konta Apple ([Budowa, podpis i notaryzacja na macOS](../../adr/nexus-one/0056-macos-build-and-signing.md), Blokady) |
| Android | kod i skrypty są (w tym `publish-android.sh`, [Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](../../adr/nexus-one/0077-android-apk-publication.md)); nie zbudowano (Android — plan) |
| Windows ARM64 i Linux arm64 | poza pierwszym wydaniem (Windows x64 i Android); zostają w kodzie ([Platformy i formaty pierwszego wydania](../../adr/nexus-one/0057-first-release-platforms.md)) |
| Podpis instalatora Windows | opcjonalny; dodaje się sam po dostarczeniu certyfikatu (Blokady) |
| Google Safe Browsing | wymaga klucza Google w konfiguracji budowy |
| Aktualizacje automatyczne Windows | kod i skrypty są ([Automatyczne aktualizacje Nexus One na Windows](../../adr/nexus-one/0050-windows-auto-update.md)), nie zostały zbudowane ani sprawdzone w maszynie Windows; do tego czasu nowszą wersję instaluje się ręcznie pełnym instalatorem |
| Aktualizacje Linuksa | `apt upgrade` i `dnf upgrade` po wydaniu Linuksa; do tego czasu repozytorium nie jest publiczne |
| Instrukcja dla użytkowników | strona produktu `danaco-nexus.pl/nexus-one` oraz [Instalacja i pierwsze uruchomienie](installation-user.md) |

---

*Koniec dokumentu. Instalacja i sprawdzenie (dla właściciela i administratora) — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
