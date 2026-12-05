<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0077-android-apk-publication.md -->
<!-- Responsibility:   Documents 0077-android-apk-publication.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań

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
| **Tytuł** | Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (rozdz. 3.2a rejestru decyzji właściciela, pozycja 69: pierwsze wydanie to Windows x64 i Android); wariant wykonania wybrany przez wykonawcę, sprawdzenie w sesji z prawami roota |
| **Odbiorcy** | wydawca przeglądarki · administrator serwera · zespół strony Nexus Home |
| **Przeznaczenie** | Ustala, jak podpisany plik APK Androida trafia na serwer (staging i production), jak wpisuje się go w wykaz pobrań strony produktu oraz jaką umowę ze stroną ma wpis „sklep” z adresem Google Play. |
| **Zakres** | skrypt `publish-android.sh`, układ katalogów, kontrola podpisu, wpisy `apk` i `sklep` w `wydania.json`, brak wpisu w katalogu Omaha, typ pliku w serwerze aktualizacji |
| **Poza zakresem** | budowa i podpis — Android: plan i stan; wysyłka AAB do Google Play — `przegladarka/scripts/publish-play.sh`; plik `assetlinks.json` — [Android App Links](../../architecture/nexus-one/integration/android-assetlinks.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | Android: plan i stan · [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) · [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md) · [Wydania Nexus One przez lokalną kontrolę skryptów wydań](0074-releases-through-the-local-gate.md) · [Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](0078-package-repository-not-public.md) · Blokady |
| **Źródła normatywne** | `infrastruktura/deploy/publish-android.sh` · `infrastruktura/deploy/katalog-wydan.py` · `infrastruktura/deploy/katalog-wydan-test.py` · `przegladarka/scripts/package-android.sh` · `infrastruktura/update-server/src/server.ts` |
| **Zasada nadrzędna** | Android jest częścią pierwszego wydania, więc plik APK z serwera ma ten sam przebieg co Windows: najpierw staging, potem production, a publikacja na staging niczego nie zmienia w tym, co serwuje production. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)
4. [Czego nie sprawdzono](#4-czego-nie-sprawdzono)

---

## 1. Kontekst

Pierwsze wydanie Nexus One to Windows x64 i Android ([Platformy i formaty pierwszego wydania](0057-first-release-platforms.md)). Android jest dystrybuowany
przez Google Play (wysyłka `publish-play.sh`) i jako plik APK z serwera, który instaluje się ręcznie. Dla Windows istniał skrypt publikacji
(`publish-windows.sh`) i wykaz pobrań strony produktu (`catalog-releases.py strona`); dla APK nie było ani skryptu, ani wpisu w wykazie, więc Android nie miał drogi
na serwer. Strona produktu w Nexus Home (`strona/js/nexus-one.js`) czyta wykaz i szuka w nim wpisów rodzaju `apk` (plik) oraz `sklep` (adres strony w Google Play).

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Skrypt | `infrastruktura/deploy/publish-android.sh [--wariant android-arm64\|android-x64] [--sklep] <przedsionek\|produkcja> <katalog z package-android.sh> [katalog repozytorium]`, zbudowany jak `publish-windows.sh` |
| Układ | tylko `<repo>/android/<etap>/`: plik `NexusOne-<wersja>-android-<wariant>.apk` i `SHA256SUMS-<wariant>`; adres publiczny `<adres usług>/repo/android/<etap>/…`; publikacja na staging zapisuje wyłącznie w podkatalogu stagingu, więc nie zmienia plików ani wykazu production |
| Wykaz pobrań | tylko na produkcji i tylko dla `android-arm64` (telefony użytkowników): wpis `android,arm64,apk` z sumą SHA-256, rozmiarem i adresem pliku z `android/produkcja/`; `android-x64` (emulator) zostaje w katalogu etapu |
| Wpis „sklep” | `--sklep` dopisuje wpis `android,arm64,sklep` z adresem `https://play.google.com/store/apps/details?id=pl.danaco.nexusone` i bez pliku (`catalog-releases.py strona --link`, adres musi być `https`); opcja jest jawna, bo o obecności aplikacji w Google Play decyduje właściciel w Play Console |
| Katalog Omaha | Android nie trafia do katalogu Omaha: Chromium na Androidzie nie ma aktualizatora, schemat wydań serwera aktualizacji zna `win`, `mac` i `linux`, a aktualizacje idą przez Google Play; APK zainstalowany ręcznie wymienia się ręcznie (Android: plan i stan) |
| Podpis | production przyjmuje tylko plik podpisany kluczem wydania: skrypt porównuje odcisk SHA-256 certyfikatu z `apksigner verify --print-certs` z odciskiem certyfikatu klucza z `android-apk.p12` (`keytool -list`, te same ścieżki i zmienne co w `package-android.sh`); nieczytelny magazyn kluczy, brak podpisu albo inny certyfikat (na przykład klucz deweloperski drzewa Chromium) kończą się kodem 3; staging przyjmuje każdy poprawny podpis i ostrzega |
| Sumy | skrypt sprawdza plik z `SHA256SUMS-<wariant>` zapisanym przy pakowaniu, więc plik zmieniony po pakowaniu zatrzymuje publikację |
| Serwer aktualizacji | typ `application/vnd.android.package-archive` dla `.apk`, obsługa zakresów bajtów (`Range`) i `HEAD`, żeby telefon wznowił przerwane pobieranie; katalog `android/` zostaje dostępny przy zamknięciu ścieżek Linuksa ([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](0078-package-repository-not-public.md)) |

Umowa ze stroną produktu (Nexus Home, `strona/download/nexus-one.json` jest kopią `wydania.json`): strona czyta z `pliki[]` pole `rodzaj` i `adres`; dla `apk` także
`rozmiar` i `sha256` (ekran „Pobierz plik APK”), dla `sklep` wyłącznie `adres` (adres `https`). Pola `system` i `architektura` opisują wpis, ale strona nie wybiera po nich pliku;
dlatego w wykazie jest jeden `apk` (arm64), a drugi wariant nie trafia do wykazu.

---

## 3. Konsekwencje

- Pierwsze wydanie Androida: `package-android.sh --require-signature android-arm64`, `publish-android.sh staging …`, instalacja z stagingu na telefonie, `publish-android.sh production …`, kopia
  `wydania.json` do strony Home; po publikacji aplikacji w Play Console `publish-android.sh --sklep production …` ponownie dla tej samej wersji (wpis `apk` zostaje zastąpiony tym samym plikiem, dochodzi `sklep`).
- Telefon z APK z stagingu podpisanym innym kluczem niż wydanie nie zaktualizuje się do wersji produkcyjnej bez odinstalowania; skrypt ostrzega o tym na stagingu.
- Testy `catalog-releases-test.py` (wpisy `apk` i `sklep`, zastępowanie, odmowa adresu innego niż `https`) są napisane i nieuruchomione.

---

## 4. Czego nie sprawdzono

| Element | Stan |
|---|---|
| Przebieg skryptu | nieuruchomiony: brak zbudowanego APK i kluczy Androida (Blokady); składnia sprawdzona `bash -n` |
| Format wyjścia narzędzi | wiersze „Signer #1 certificate SHA-256 digest” (`apksigner`) i „Certificate fingerprint (SHA-256)” (`keytool`) przyjęte z dokumentacji narzędzi, niesprawdzone na prawdziwych plikach |
| Pobranie na telefonie | pobranie pliku kilkuset megabajtów z telefonu (zakresy bajtów mają testy napisane i nieuruchomione) i instalacja na urządzeniu |
| Strona produktu | wygląd panelu Android na prawdziwym wykazie |

---

*Koniec dokumentu. Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
