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
| B-03 | klucz Google API | właściciel (decyzja, zmiana ADR-0010) | opcjonalna Safe Browsing (ADR-0047) | przełącznik w ustawieniach ochrony, nieaktywny bez klucza; na serwerze istnieje `api/google-api.key` | otwarta |
| B-04 | klucz CUP i klucz OpenPGP pakietów | — | podpis odpowiedzi serwera aktualizacji, repozytoria apt i dnf | klucze wygenerowane na `danaco-nexus` (ADR-0046) | zamknięta |
| B-05 | certyfikat Authenticode (OV albo EV) | właściciel (zakup) | podpis instalatora i metainstalatora Windows | `przegladarka/scripts/sign-windows.sh` (osslsigncode), wywoływany przez `package-windows.sh`; certyfikat PKCS#12 i plik hasła w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/` (`authenticode.pfx`, `authenticode-haslo`, `root:admin 0640`); certyfikaty EV bywają na tokenie, wtedy skrypt wymaga zmiany na `-pkcs11module`. Ograniczenie: pliki wewnątrz archiwum metainstalatora (aktualizator) nie są podpisywane | otwarta |
| B-09 | komputer macOS albo zewnętrzny runner macOS, konto Apple Developer | właściciel | budowa, podpis i notaryzacja `.dmg` | tylko `build/args/mac-*.gn` i ikony | otwarta |
| B-10 | konto Google Play i klucz podpisu wydań | właściciel | Android: AAB, Play, `assetlinks.json` | `build/args/android-arm64.gn`, ikony, `docs/android-plan.md` | otwarta |
| B-11 | etap E5 w Nexusie (organizacje, rodziny, zasady profilu) | zespół Nexusa | profile firmowe i rodzinne (ADR-0048) | klient `ProfilePolicyProvider` (łatka 160) | otwarta |
| B-13 | poprawka service workera aplikacji Nexus (`/oauth/` w `denylist`) | zespół Nexusa | logowanie przeglądarki na wystawcy Nexusa; dziś wystawcą jest Home | opis: `docs/integration/nexus-service-worker-oauth.md` | do sprawdzenia na żywo |
| B-14 | licencje kodeków H.264/AAC i umowa Widevine | właściciel (decyzja) | odtwarzanie wielu filmów mp4 (ADR-0014) | flagi GN `proprietary_codecs`, `ffmpeg_branding`, `enable_widevine` wyłączone | otwarta |
| B-15 | klucz licencyjny Windows (wersja ewaluacyjna wygasa po 90 dniach, ADR-0039) | właściciel | maszyna testowa `maszyna-windows` | skrypt odnawia maszynę przez ponowną instalację | okresowa |
| B-16 | zgoda na wydanie: `/wydanie <wersja>` | właściciel | publikacja pakietów, katalog wydań Omaha, strona produktu | skrypty `publish-packages.sh`, `publish-windows.sh`, `katalog-wydan.py`; strona `nexus-one.html` w Nexus Home | otwarta |

## Sprzątanie
Wpis zamyka się zmianą stanu na „zamknięta” z datą i dowodem; nie usuwa się go. Dokumenty odwołują się do
numerów B-xx i do tego pliku.
