# Blokady Nexus One (zasoby zewnętrzne)

## Cel
Rejestr tego, czego brakuje do dokończenia Nexus One, a co dostarcza właściciel (zakup, konto, klucz, decyzja).
Odtworzony 11.10.2026 po audycie: poprzedni plik nie istniał w repozytorium, choć dokumenty odwoływały się do
numerów B-01…B-13. Numery użyte w dokumentach zachowano; brakujących numerów (B-06…B-08, B-12) nie dało się
odtworzyć i nie są używane. Element, któremu brakuje tylko zasobu, jest przygotowany w kodzie i skryptach.

## Kto korzysta
Właściciel (dostarczanie zasobów), konto `admin` i podagenci (przygotowanie pracy do chwili dostarczenia).

## Wykaz

| ID | Zasób | Kto dostarcza | Czego dotyczy | Co jest przygotowane | Stan |
|---|---|---|---|---|---|
| B-01 | Docker na hoście | — | testy integracyjne z kontenerami | zainstalowany 30.09 | zamknięta |
| B-02 | klucze komercyjnych dostawców AI | — | dawna brama modeli `asystent/` | niepotrzebne po ADR-0043 (asystent to rozmowy Nexusa) | wycofana |
| B-03 | klucz Google API | właściciel (decyzja, zmiana ADR-0010) | opcjonalna Safe Browsing (ADR-0047) | przełącznik w ustawieniach ochrony, nieaktywny bez klucza (`CanUseGoogleSafeBrowsing`; bez klucza `IsGoogleSafeBrowsingOn` też zwraca „wyłączone”, nawet gdy preferencja jest ustawiona); domyślnie `safebrowsing.enabled=false` (łatka 060); `scripts/build.sh` dopisuje klucz do `out/<wariant>/args.gn` (prawa 0600, poza repozytorium) tylko gdy ustawiono `NEXUS_GOOGLE_API_KEY_FILE`; na serwerze istnieje `api/google-api.key`. Włączenie: decyzja właściciela i zmiana ADR-0010, potem budowa z `NEXUS_GOOGLE_API_KEY_FILE=<plik klucza>`; klucz ograniczyć w konsoli Google do interfejsu Safe Browsing | otwarta |
| B-04 | klucz CUP i klucz OpenPGP pakietów | — | podpis odpowiedzi serwera aktualizacji, repozytoria apt i dnf | klucze wygenerowane na `danaco-nexus` (ADR-0046) | zamknięta |
| B-05 | certyfikat Authenticode (OV albo EV) | właściciel (zakup) | podpis instalatora i metainstalatora Windows | `przegladarka/scripts/sign-windows.sh` (osslsigncode), wywoływany przez `package-windows.sh`; certyfikat PKCS#12 i plik hasła w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/` (`authenticode.pfx`, `authenticode-haslo`, `root:admin 0640`); certyfikaty EV bywają na tokenie, wtedy skrypt wymaga zmiany na `-pkcs11module`. Ograniczenie: pliki wewnątrz archiwum metainstalatora (aktualizator) nie są podpisywane | otwarta. Bez certyfikatu pakowanie niczego nie podpisuje i pomija oznaczenie (`tag_exe` dopisuje je jako dodatkowy certyfikat do podpisanego pliku), więc `NexusOneSetup.exe` nie powstaje; produkcja bez niego nie jest publikowana, przedsionek tak |
| B-09 | Mac z Apple silicon albo zewnętrzny runner macOS (decyzja P-01); konto Apple Developer: certyfikat Developer ID Application i klucz App Store Connect do notaryzacji | właściciel | budowa, podpis i notaryzacja `.dmg` | `build/args/mac-*.gn` i `mac.gni`, łatka 210, `scripts/package-macos.sh` (potok `sign_chrome.py`, sekrety w plikach `apple-*` w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`), warianty w `docs/adr/0056-macos-build-and-signing.md`; nie napisano skryptu publikacji macOS (format ładunku updatera); nie napisano skrótów modułów sidebara `Cmd+Option+1…5` (ADR-0038, tabela w `global_keyboard_shortcuts_mac.mm`); nie zbudowano | otwarta |
| B-10 | konto Google Play Developer dla `pl.danaco.nexusone`; zgoda na wygenerowanie dwóch kluczy Androida (klucz wydania APK, klucz wysyłkowy AAB); konto usługi API z uprawnieniem wydawania; `assetlinks.json` w Nexusie | właściciel (konta, zgoda), zespół Nexusa (plik, klient `nexus-one-android` w Home) | Android: AAB w Play, APK z serwera, powrót logowania jako App Link | `android-*.gn`, `package-android.sh`, `publish-play.sh` (`fastlane supply`), kod konta, JNI i ekrany (`docs/android-plan.md`), opis pliku w `docs/integration/android-assetlinks.md`; etap A (pobranie zależności i budowa) niewykonany | otwarta |
| B-17 | urządzenia ARM do prób (Windows 11 ARM, Linux arm64) i decyzja P-02 o platformach pierwszego wydania | właściciel | Windows ARM64 i Linux arm64 | `win-arm64.gn`, `linux-arm64.gn`, `package-windows.sh --variant win-arm64`, `NEXUS_TARGET_CPU` w `sync.sh` (sysroot arm64), `docs/adr/0057-first-release-platforms.md`; nic nie zbudowano | otwarta |
| B-11 | etap E5 w Nexusie (organizacje, rodziny, zasady profilu) | zespół Nexusa | profile firmowe i rodzinne (ADR-0048) | klient `ProfilePolicyProvider` (łatka 160) | otwarta |
| B-13 | poprawka service workera aplikacji Nexus (`/oauth/` w `denylist`) | zespół Nexusa | logowanie przeglądarki na wystawcy Nexusa; dziś wystawcą jest Home | opis: `docs/integration/nexus-service-worker-oauth.md` | do sprawdzenia na żywo |
| B-14 | licencje kodeków H.264/AAC i umowa Widevine | właściciel (decyzja) | odtwarzanie wielu filmów mp4 (ADR-0014) | flagi GN `proprietary_codecs`, `ffmpeg_branding`, `enable_widevine` wyłączone | otwarta |
| B-15 | klucz licencyjny Windows (wersja ewaluacyjna wygasa po 90 dniach, ADR-0039) | właściciel | maszyna testowa `maszyna-windows` | skrypt odnawia maszynę przez ponowną instalację | okresowa |
| B-16 | zgoda na wydanie: `/wydanie <wersja>` | właściciel | publikacja pakietów, katalog wydań Omaha, strona produktu | skrypty `publish-packages.sh`, `publish-windows.sh`, `katalog-wydan.py`; strona `nexus-one.html` w Nexus Home | otwarta |

## Sprzątanie
Wpis zamyka się zmianą stanu na „zamknięta” z datą i dowodem; nie usuwa się go. Dokumenty odwołują się do
numerów B-xx i do tego pliku.
