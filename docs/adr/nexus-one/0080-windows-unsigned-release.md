<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0080-windows-unsigned-release.md -->
<!-- Responsibility:   Documents 0080-windows-unsigned-release.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Windows bez podpisu Authenticode do czasu certyfikatu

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
| **Tytuł** | Windows bez podpisu Authenticode do czasu certyfikatu |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (rozdz. 3.2a rejestru decyzji właściciela, pozycja 79: instalatory Windows wydawane bez podpisu Authenticode; podpis dodawany automatycznie po dostarczeniu certyfikatu); sposób oznaczenia metainstalatora wybrany przez wykonawcę, niesprawdzony budową |
| **Odbiorcy** | wydawca przeglądarki · administrator serwera · użytkownik (SmartScreen) |
| **Przeznaczenie** | Ustala, że instalatory Windows wychodzą bez podpisu Authenticode, jak dotąd, opisuje sposób oznaczenia metainstalatora bez prawdziwego certyfikatu i zachowanie skryptów pakowania i publikacji. |
| **Zakres** | `package-windows.sh`, `publish-windows.sh`, oznaczenie `tag_exe`, ostrzeżenie w dzienniku, instrukcja użytkownika |
| **Poza zakresem** | aktualizacje (CRX3 podpisany kluczem wydań) — [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md); podpis Androida — [Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](0077-android-apk-publication.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Automatyczne aktualizacje Nexus One na Windows](0050-windows-auto-update.md) · [Platformy i formaty pierwszego wydania](0057-first-release-platforms.md) · Blokady · [Instalacja i pierwsze uruchomienie](../../architecture/nexus-one/installation-user.md) |
| **Źródła normatywne** | `przegladarka/scripts/package-windows.sh` · `przegladarka/scripts/sign-windows.sh` · `infrastruktura/deploy/publish-windows.sh` · `chrome/updater/tools/tag_main.cc` i `chrome/updater/tag.cc` (Chromium 156.0.8078.25) |
| **Zasada nadrzędna** | Brak certyfikatu Authenticode nie blokuje wydania Windows; prawdziwy podpis pojawia się sam, gdy certyfikat trafi do katalogu sekretów. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)
4. [Czego nie sprawdzono](#4-czego-nie-sprawdzono)

---

## 1. Kontekst

Pierwsze wydanie obejmuje Windows x64. Dotąd brak certyfikatu Authenticode blokował production: `tag_exe` zapisuje oznaczenie aplikacji (identyfikator i nazwę, bez których metainstalator nie zainstaluje przeglądarki)
jako dodatkowy certyfikat w podpisie PKCS#7 pliku (`chrome/updater/certificate_tag.cc` w Chromium 156 i 157 odczytuje i przepisuje strukturę podpisu), więc niepodpisanego pliku nie oznaczy;
`package-windows.sh` nie pisał wtedy `NexusOneSetup.exe`, a `publish-windows.sh production` odmawiał. Właściciel zdecydował, że instalatory wychodzą bez podpisu, jak jego wcześniejsze pliki `.exe`, a podpis ma
dojść automatycznie, gdy certyfikat trafi do katalogu sekretów.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Certyfikat | opcjonalny; wiersz „certyfikat Authenticode” w Blokady nie blokuje wydania |
| Instalator przeglądarki | bez certyfikatu `NexusOne-<wersja>-win-x64.exe` jest kopią niepodpisaną, z ostrzeżeniem w dzienniku pakowania |
| Metainstalator | bez certyfikatu `package-windows.sh` podpisuje `UpdaterSetup.exe` podpisem nośnikowym: certyfikatem samopodpisanym, tworzonym przy tym uruchomieniu w katalogu roboczym (`openssl`, podmiot „Nexus One - carrier of the tag, not a publisher signature”, ważny 30 dni, klucz nigdzie nie zapisywany), i `osslsigncode`; potem `tag_exe` zapisuje oznaczenie jak przy prawdziwym podpisie, a odczyt (`--get-tag`) potwierdza zapis |
| Co to znaczy dla użytkownika | podpis nośnikowy nie jest podpisem wydawcy: żaden urząd go nie poświadcza, Windows pokazuje „nieznany wydawca” i SmartScreen ostrzega tak samo jak przy pliku niepodpisanym; aktualizator czyta oznaczenie z własnego obrazu i nie sprawdza tego podpisu |
| Prawdziwy certyfikat | po dodaniu `authenticode.pfx` i `authenticode-haslo` do katalogu sekretów `sign-windows.sh` podpisuje oba pliki, a oznaczenie trafia do pliku z prawdziwym podpisem; nic w skryptach nie trzeba zmieniać |
| `--require-signature` | zostaje: bez certyfikatu pakowanie kończy się kodem 3 |
| Publikacja | `publish-windows.sh` publikuje na staging i production także bez podpisu; dla każdego pliku bez podpisu zaufanego przez publiczny urząd (`osslsigncode verify`) wypisuje ostrzeżenie do dziennika; brak `NexusOneSetup.exe` w katalogu (starsze pakowanie) zatrzymuje publikację |
| Instrukcja | [Instalacja i pierwsze uruchomienie](../../architecture/nexus-one/installation-user.md): „Więcej informacji”, potem „Uruchom mimo to”, po sprawdzeniu sumy SHA-256 |

Rozważony i odrzucony wariant: `UpdaterSetup.exe --install=<oznaczenie>` (przełącznik `kInstallSwitch` przyjmuje oznaczenie z wiersza poleceń, `chrome/updater/constants.h`) wymagałby od użytkownika
uruchomienia z parametrem albo dodatkowego programu uruchamiającego; plik o stałej nazwie, który użytkownik klika, daje tylko oznaczenie w obrazie.

---

## 3. Konsekwencje

- Pierwsze wydanie Windows nie czeka na zakup certyfikatu; użytkownicy widzą ostrzeżenie SmartScreen do czasu podpisu.
- Plik `NexusOneSetup.exe` wygląda dla narzędzi jak podpisany (podpis nośnikowy); sumy SHA-256 na stronie produktu są jedyną gwarancją niezmienności do czasu prawdziwego podpisu.
- Po dodaniu certyfikatu pierwszy podpisany build zmienia też wygląd pliku w oknie UAC (nazwa wydawcy zamiast „nieznany wydawca”).

---

## 4. Czego nie sprawdzono

| Element | Stan |
|---|---|
| Zapis oznaczenia w pliku z podpisem samopodpisanym | `tag_exe` nie jest zbudowany; z kodu Chromium 156 i 157 wynika, że wymaga struktury PKCS#7 z certyfikatami i `signerInfos`, którą daje `osslsigncode`, ale zapis i `--get-tag` trzeba sprawdzić na pierwszym pakowaniu |
| Zachowanie metainstalatora z oznaczeniem w takim pliku | nieuruchomiony w maszynie Windows |
| Składnia | `bash -n` obu skryptów; `osslsigncode` i `openssl` nie były uruchamiane na plikach wydania |

---

*Koniec dokumentu. Windows bez podpisu Authenticode do czasu certyfikatu — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
