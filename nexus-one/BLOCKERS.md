# Nexus One — Blokady

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Blokady |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | właściciel produktu · administrator serwera · wykonawcy prac |
| **Przeznaczenie** | Wykazuje zasoby zewnętrzne potrzebne do dokończenia Nexus One (zakup, konto, klucz, decyzja), kto je dostarcza, co jest już przygotowane w kodzie i skryptach oraz stan każdej blokady. |
| **Zakres** | blokady produktu, przygotowanie po stronie kodu, stan |
| **Poza zakresem** | stan weryfikacji kontroli — [Stan weryfikacji](docs/validation/gates.md); decyzje — [Rejestr decyzji](DECISIONS.md) |
| **Dokument nadrzędny** | [Nexus One](README.md) |
| **Dokumenty powiązane** | [Rejestr decyzji](DECISIONS.md) · [Stan weryfikacji](docs/validation/gates.md) · [Pakowanie przeglądarki](przegladarka/docs/packaging.md) · [Android: plan i stan](docs/android-plan.md) |
| **Źródła normatywne** | `przegladarka/scripts/` · `infrastruktura/deploy/` · `docs/integration/` |
| **Zasada nadrzędna** | Element, któremu brakuje tylko zasobu zewnętrznego, jest przygotowany w kodzie i skryptach, a blokadę zamyka dostarczenie zasobu. |

---

## Spis treści

1. [Wykaz blokad](#1-wykaz-blokad)
2. [Zamykanie blokady](#2-zamykanie-blokady)

---

## 1. Wykaz blokad

Wiersze odwołują się do siebie nazwą zasobu, bez numerów. Dokumenty wskazują wiersz nazwą zasobu (na przykład „certyfikat Authenticode”).

| Zasób | Kto dostarcza | Czego dotyczy | Co jest przygotowane | Stan |
|---|---|---|---|---|
| Docker na hoście | — | testy integracyjne z kontenerami | zainstalowany 30.09.2026 | zamknięta |
| Klucze komercyjnych dostawców AI | — | dawne proxy modeli asystenta | niepotrzebne po decyzji [Część pakietu połączonych aplikacji Nexus](docs/adr/0043-connected-nexus-suite.md) (asystent to rozmowy Nexusa) | wycofana |
| Klucz Google API | właściciel (decyzja i zmiana [Brak kluczy Google API i usług Google](docs/adr/0010-no-google-services.md)) | opcjonalna Safe Browsing ([Domknięcie luk z decyzji właściciela](docs/adr/0047-closing-owner-gaps.md)) | przełącznik w ustawieniach ochrony, nieaktywny bez klucza (`CanUseGoogleSafeBrowsing`; bez klucza `IsGoogleSafeBrowsingOn` też zwraca „wyłączone”, nawet gdy preferencja jest ustawiona); domyślnie `safebrowsing.enabled=false` (`060-privacy-defaults.patch`); `scripts/build.sh` dopisuje klucz do `out/<wariant>/args.gn` (prawa 0600, poza repozytorium) tylko gdy ustawiono `NEXUS_GOOGLE_API_KEY_FILE`; na serwerze istnieje plik klucza Google API. Włączenie: decyzja właściciela i zmiana decyzji o braku kluczy Google, potem budowa z `NEXUS_GOOGLE_API_KEY_FILE=<plik klucza>`; klucz ograniczyć w konsoli Google do interfejsu Safe Browsing | otwarta |
| Klucz CUP i klucz OpenPGP pakietów | — | podpis odpowiedzi serwera aktualizacji, repozytoria apt i dnf | klucze wygenerowane na `danaco-nexus` ([Usługi na stagingu i production Danaco Nexus oraz jedno logowanie](docs/adr/0046-nexus-one2-staging-services.md)) | zamknięta |
| Certyfikat Authenticode (OV albo EV) | właściciel (zakup; opcjonalny) | podpis instalatora i metainstalatora Windows | `przegladarka/scripts/sign-windows.sh` (osslsigncode), wywoływany przez `package-windows.sh`; certyfikat PKCS#12 i plik hasła w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/` (`authenticode.pfx`, `authenticode-haslo`, `root:danaco-official 0640`); certyfikaty EV bywają na tokenie, wtedy skrypt wymaga zmiany na `-pkcs11module`. Ograniczenie: pliki wewnątrz archiwum metainstalatora (aktualizator) nie są podpisywane | opcjonalna, nie blokuje ([Windows bez podpisu Authenticode do czasu certyfikatu](docs/adr/0080-windows-unsigned-release.md)). Bez certyfikatu powstaje niepodpisany instalator, a `NexusOneSetup.exe` dostaje podpis nośnikowy tylko na oznaczenie (certyfikat jednorazowy; `tag_exe` wymaga podpisanego pliku); `publish-windows.sh` publikuje obie postaci z ostrzeżeniem w dzienniku; po dodaniu certyfikatu do katalogu sekretów pakowanie podpisuje oba pliki samo |
| Komputer Mac i konto Apple Developer | właściciel | budowa, podpis i notaryzacja `.dmg` | Mac z Apple silicon albo zewnętrzny runner macOS (macOS wchodzi po pierwszym wydaniu), konto Apple Developer z certyfikatem Developer ID Application i kluczem App Store Connect do notaryzacji; `build/args/mac-*.gn` i `mac.gni`, `210-mac-bundle.patch`, `scripts/package-macos.sh` (potok `sign_chrome.py`, sekrety w plikach `apple-*` w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`), warianty w [Budowa, podpis i notaryzacja na macOS](docs/adr/0056-macos-build-and-signing.md); nie napisano skryptu publikacji macOS (format ładunku updatera); nie napisano skrótów modułów panelu bocznego `Cmd+Option+1…5` ([Dostęp do modułów panelu bocznego z menu i klawiatury](docs/adr/0038-sidebar-module-access.md), tabela w `global_keyboard_shortcuts_mac.mm`); nie zbudowano | otwarta |
| Android: konto Google Play, klucze i assetlinks | Danaco Official (konto Google Play), zespół Nexusa (plik, klient `nexus-one-android` w Home) | Android: AAB w Play, APK z serwera, powrót logowania jako App Link | konto Google Play Developer dla `pl.danaco.nexusone` i konto usługi API z uprawnieniem wydawania zakłada Danaco Official; klucze Androida wygenerowane (decyzja Danaco Official z 15.11.2026): klucz wydania APK `android-apk.p12` i klucz wysyłkowy AAB `android-upload.p12` z plikami haseł `android-apk-haslo`, `android-upload-haslo` w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`; `assetlinks.json` w Nexusie; gotowe: `android-*.gn`, `package-android.sh`, `publish-play.sh` (`fastlane supply`), `infrastruktura/deploy/publish-android.sh` (plik APK na staging i production, wpisy `apk` i `sklep` w wykazie pobrań, [Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](docs/adr/0077-android-apk-publication.md)), kod konta, JNI i ekrany ([Android: plan i stan](docs/android-plan.md)), opis pliku w [Android App Links: plik assetlinks.json dla Nexusa](docs/integration/android-assetlinks.md); pierwszy etap planu (pobranie zależności i budowa) niewykonany; Android jest częścią pierwszego wydania, a do publikacji brakuje zbudowanego pliku (budowa po planie wykonawczym 1.0) i konta Google Play | otwarta (klucze dostarczone 15.11.2026, konto Google Play u Danaco Official); blokuje pierwsze wydanie |
| Urządzenia ARM do prób (po pierwszym wydaniu; platformy pierwszego wydania rozstrzygnięte) | właściciel | Windows ARM64 i Linux arm64 | urządzenia: Windows 11 ARM i Linux arm64; gotowe: `win-arm64.gn`, `linux-arm64.gn`, `package-windows.sh --variant win-arm64`, `NEXUS_TARGET_CPU` w `sync.sh` (sysroot arm64), [Platformy i formaty pierwszego wydania](docs/adr/0057-first-release-platforms.md); nic nie zbudowano | otwarta |
| Zasady profilu w Nexusie (organizacje, rodziny) | zespół Nexusa | profile firmowe i rodzinne ([Zasady profilu z konta Nexus jako zasady Chromium](docs/adr/0048-nexus-profile-policies.md)) | klient `ProfilePolicyProvider` (`160-profile-policy.patch`); po stronie Nexusa `GET /api/nexus-one/zasady-profilu` oddaje zasady organizacji i rodziny oraz `access_windows` (`nexus/backend/nexus/nexus_one/zasady.py`, wydanie Nexusa `nr-27`), pola opisują umowy `umowy/nexus-one` i `umowy/rodzina-firma` | zamknięta 15.11.2026 (dowód: wydanie Nexusa `nr-27`, testy umów i `tests/test_rodziny_organizacje.py` zielone); działanie w przeglądarce wymaga budowy ([Stan weryfikacji](docs/validation/gates.md), „Profile rodzinne”) |
| Poprawka service workera aplikacji Nexus | zespół Nexusa | logowanie przeglądarki na wystawcy Nexusa (`/oauth/` w `denylist`); dziś wystawcą jest Home | opis: [Service worker aplikacji Nexus przejmuje logowanie OAuth](docs/integration/nexus-service-worker-oauth.md) | do sprawdzenia na żywo |
| Licencje kodeków H.264 i AAC oraz umowa Widevine | właściciel (decyzja) | odtwarzanie wielu filmów mp4 ([Widevine i kodeki własnościowe wyłączone domyślnie](docs/adr/0014-proprietary-codecs-widevine.md)) | flagi GN `proprietary_codecs`, `ffmpeg_branding`, `enable_widevine` wyłączone | otwarta |
| Klucz licencyjny Windows | właściciel | maszyna testowa `maszyna-windows` (wersja ewaluacyjna wygasa po 90 dniach, [Budowa Windows na serwerze Linux i maszyna testowa Windows](docs/adr/0039-windows-cross-build-and-test-machine.md)) | skrypt odnawia maszynę przez ponowną instalację | okresowa |
| Zgoda na wydanie | właściciel (polecenie `/wydanie <wersja>`) | publikacja pakietów, katalog wydań Omaha, strona produktu | skrypty `publish-packages.sh`, `publish-windows.sh`, `publish-android.sh`, `katalog-wydan.py`; strona `nexus-one.html` w Nexus Home | otwarta |

---

## 2. Zamykanie blokady

Wpis zamyka się zmianą stanu na „zamknięta” z datą i dowodem; nie usuwa się go. Dokumenty odwołują się do wiersza nazwą zasobu i do tego pliku.

---

*Koniec dokumentu. Blokady — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](LICENSE). Kontakt: support@danaco-group.pl*
