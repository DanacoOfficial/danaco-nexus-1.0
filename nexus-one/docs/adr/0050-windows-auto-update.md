# ADR-0050: Automatyczne aktualizacje Nexus One na Windows

- Status: proponowana (akceptuje właściciel; 11.10.2026: łatki 120 i 180 w `patches/series`, skrypty pakowania i publikacji w repozytorium;
  budowa łatek, `UpdaterSetup.exe` i aktualizacja 1003 → 1004 w maszynie Windows nie zostały sprawdzone)
- Data: 2026-10-01

## Kontekst
Linux aktualizuje się z repozytoriów apt/dnf (ADR-0047). Na Windows przeglądarka instaluje się
z `mini_installer`, który nie instaluje updatera, a gałąź Chromium bez marki Google nie rejestruje
się w żadnym updaterze (`USE_GOOGLE_UPDATE_INTEGRATION=false`, puste `app_guid` w trybie
instalacji, łatka 120). Serwer aktualizacji (Omaha 4 + CUP, klucz 2) działa, ale `releases.json`
produkcji jest pusty. Nexus One Updater (łatka 080: marka „Danaco”, appid przeglądarki
`{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}`) jest zbudowany i przetestowany tylko na Linuksie.

## Decyzja (plan)
1. **Instalator online:** cel `updater` dla `win-x64` daje metainstalator `UpdaterSetup.exe`,
   oznaczany tagiem `appguid=<appid przeglądarki>&appname=Nexus One&needsadmin=False`
   (`chrome/updater/tools`, cel `tag`). To jest plik do pobrania dla właściciela i użytkowników:
   instaluje updater, pobiera z serwera aktualizacji instalator przeglądarki i go uruchamia.
2. **Rejestracja przeglądarki w updaterze:** łatka 120 dostaje `app_guid` = appid przeglądarki,
   a `install_static` włącza integrację z updaterem także dla budowy Nexus (dziś tylko
   `is_chrome_branded`), ze ścieżkami rejestru `Software\Danaco\Update\Clients|ClientState\<appid>`
   (marka updatera). `setup.exe` zapisuje wtedy wersję (`pv`), którą updater porównuje
   z serwerem. Strona „O programie” sprawdza aktualizacje przez interfejs COM updatera:
   `chrome/browser/ui/webui/help/BUILD.gn` buduje `version_updater_win.cc` (dziś tylko
   `is_chrome_branded`, inaczej `version_updater_basic.cc` bez sprawdzania).
   W `main`: `app_guid` (łatka 120), ścieżka `Clients` i strona „O programie” (łatka 180).
   Pakowanie: `przegladarka/scripts/package-windows.sh` (oznaczenie `appguid=…&appname=Nexus%20One&needsadmin=false&`
   narzędziem `tag_exe` po podpisie Authenticode, bo oznaczenie jest dodatkowym certyfikatem dopisanym do podpisanego pliku).
3. **Własne identyfikatory COM** updatera (dziś upstreamowe GUID-y Chromium Updatera w `branding.gni`, łatka 080:
   ok. 50 identyfikatorów klas i interfejsów), żeby instalacja Nexus One nie kolidowała z innymi przeglądarkami
   na Chromium. Identyfikatory aplikacji (updater, przeglądarka, kwalifikacja) są własne od łatki 080; **GUID-y COM
   (47 identyfikatorów klas i interfejsów oraz mutexy `prefs_access_mutex` i `setup_mutex_prefix`) zmieniono w łatce 080
   11.10.2026**; wymaga to ponownej budowy updatera i sprawdzenia w maszynie Windows (rejestracja COM, `UpdaterSetup.exe`).
4. **Serwer:** odpowiedź Omaha 4 opisuje pakiet jako `crx3` (serwer: `omaha.ts`, operacja
   `install`), więc instalator przeglądarki jest pakowany w archiwum CRX3 (instalator + ścieżka
   i argumenty uruchomienia) narzędziem Chromium `//components/crx_file:crx3_build_action`,
   podpisanym kluczem RSA wydań generowanym na `danaco-nexus` (`/etc/danaco/nexus-one2`, jak
   klucze CUP i OpenPGP); skrót klucza wpisany jako `crx_pkhash` updatera (łatka 080) wiąże
   updater z wydawcą. Pakiet trafia do `/repo/windows/<etap>/` (katalog `repo/` jest wspólny z apt/dnf, a podkatalog etapu chroni produkcję przed publikacją na przedsionek),
   a wpis w `releases.json` (appid, wersja, kanał `stable`, `win`/`x64`, `full` = adres https,
   SHA-256, rozmiar; `installer` = nazwa pliku i argumenty) publikuje skrypt obok
   `publish-packages.sh`. Wycofanie wydania: `pulled: true`.
5. **Sprawdzenie w maszynie testowej:** instalacja przez oznaczony `UpdaterSetup.exe`, potem
   wydanie 1004 na serwerze i `updater --wake` → przeglądarka w wersji 1004; CUP weryfikowany.

## Konsekwencje
- Jeden plik instalacyjny dla Windows, aktualizacje bez udziału użytkownika.
- Podpis Authenticode (B-05) dotyczy wtedy dwóch plików: metainstalatora i instalatora
  przeglądarki; bez niego SmartScreen ostrzega przy pierwszej instalacji.
