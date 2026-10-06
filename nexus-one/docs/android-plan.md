# Nexus One na Androida — plan (ADR-0040: „rdzeń + usługi”, Google Play + własny APK)

## Etap A — rdzeń (budowa z serwera)
1. `target_os = ["linux", "win", "android"]` w `chromium/.gclient`, `gclient sync` (SDK/NDK Androida,
   ok. 40 GB), `build/args/android-arm64.gn` (`target_os = "android"`, `target_cpu = "arm64"`,
   `is_official_build`, bez kluczy Google — jak `common.gni`).
2. Cel `chrome_public_apk` / `trichrome` z nakładką: nazwa „Nexus One”, identyfikator pakietu
   `pl.danaco.nexusone`, ikony z pakietu marki (Satelita · Laguna, warianty adaptacyjne),
   wyszukiwarka domyślna i ustawienia bez usług Google jak na desktopie, ochrona z otwartych list
   (`ThreatList` jest niezależny od platformy).
   Stan 1.10: nazwa „Nexus One” i ikony (zwykła, adaptacyjna z warstwami, monochromatyczna
   Androida 13) w `overrides/chrome/android/java/res_chromium_base/` z `scripts/android-icons.py`
   (gałąź `feat/android-branding`, scalana przez `logs/android-a.sh`).
3. Kod Nexus zależny od Views/WebUI paska bocznego (`//nexus/browser/ui`) wyłączony na Androidzie
   w GN (`if (!is_android)`); wspólne części (`//nexus/browser` bez `ui/`, `//nexus/services`)
   budują się na obu.

### Punkty styku łatek z budową Androida (przegląd 1.10)
| Łatka | Plik upstream | Na Androidzie |
|---|---|---|
| 010 | `chrome/browser/ui/BUILD.gn` | źródła `//nexus/browser/ui` dopięte w gałęzi `!is_android` — bez zmian |
| 010 | `browser_prefs.cc` | rejestracja prefów z `//nexus/browser` (wspólne) — bez zmian |
| 090 | `chrome_content_browser_client.cc` | `NexusProtectionThrottle` i `NexusSignInThrottle` (z `//nexus/browser/ui`) pod `#if !BUILDFLAG(IS_ANDROID)` — zrobione 1.10; filtr rodzinny wspólny |
| 160 | `profile_impl.cc` | dostawca zasad profilu Nexus tylko poza Androidem (konto Nexus na Androidzie — etap B) |
| 170 | pakiet startowy wyszukiwarek | Android sam wyłącza wpis `@gemini`/`@nexus` (`template_url_service_android.cc`) |
| 045 | `search.cc` | nowa karta Nexus (`chrome://nexus-newtab`) tylko na desktopie; Android ma własną NTP |
| 040, 100, 110, 130, 140, 150 | Views, pasek narzędzi, start | nie budują się na Androidzie |
| 080, 120 | updater, instalator Windows | nie dotyczą Androida (aktualizacje przez Play/APK) |

## Etap B — usługi Nexusa

### Podział konta Nexus na część wspólną i desktopową (pierwszy krok etapu B)
`NexusAccountService` (`//nexus/browser/ui/account`) łączy logikę konta (tokeny, rotacja, wymiana
na sesję Sync, zasady profilu ADR-0048) z nawigacją desktopu (`StartSignIn` w karcie przeglądarki,
`NexusSignInThrottle`). Na Androidzie logika zostaje ta sama, zmienia się tylko otwarcie strony
logowania (Custom Tab) i powrót (`<wystawca>/oauth/nexus-one/android`, klient `nexus-one-android`):
- `//nexus/browser/account/nexus_account_core` — wszystko bez `//chrome/browser/ui`: kolejka
  tokenów, `PostForm`, `ConnectSync` (przez interfejs „zaloguj konto Chromium”), zasady profilu;
- desktop: obecna klasa jako cienka warstwa (nawigacja, throttle), Android: most JNI
  `NexusAccountBridge` (start logowania w Custom Tab, przekazanie adresu powrotu do rdzenia);
- testy: obecne `NexusAccountBrowserTest` bez zmian (desktop), rdzeń — testy jednostkowe
  z `TestURLLoaderFactory`.
- Logowanie: klient `nexus-one-android`, powrót `<wystawca>/oauth/nexus-one/android` (kontrakt
  Nexusa), PKCE jak na desktopie (`nexus_oidc` jest wspólny), Custom Tab zamiast karty.
- Sync: wymiana tokenu w Nexus One Account i konto Chromium jak na desktopie (ADR-0046).
- Asystent i Cloud: ekrany Androida (Java/Kotlin) nad tym samym API Nexusa (rozmowy z kontekstem
  strony, incognito, pliki, udostępnianie) — Android nie ma panelu bocznego ani WebUI paska.
- Nowa karta: strona Nexus jako NTP (WebView WebUI działa na Androidzie dla `chrome://` stron
  z listy dozwolonych) albo natywna.

## Etap C — dystrybucja
- Podpis APK/AAB kluczem wydania (generowany na danaco-nexus, jak CUP/OpenPGP), Play App Signing.
- Własny APK do pobrania z serwera aktualizacji (`/repo/android/`), aktualizacje przez Play.

Kolejność po wyborze przeglądarki przez właściciela (budowy równoległe nexus-one1/nexus-one2);
etap A można zacząć wcześniej, bo nie zmienia wersji desktopowej.
