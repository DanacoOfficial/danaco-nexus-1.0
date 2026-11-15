<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Scenariusze Maestro aplikacji mobilnej

## Cel

Scenariusze Maestro uruchamiane na emulatorze Androida lub urządzeniu. `launch.yaml` działa bez konta, pozostałe wymagają konta testowego stosu deweloperskiego: `maestro test -e NEXUS_E2E_EMAIL=… -e NEXUS_E2E_PASSWORD=… .maestro/`. Urządzenie daje strefa środowisk `android` (polecenie `android-emulator`); strefa przekazuje porty stosu e2e 13002, 13200, 12080 i 13003 do kontenera emulatora, a `adb reverse tcp:<port> tcp:<port>` dla tych czterech portów daje aplikacji te same adresy `http://127.0.0.1:<port>` co desktopowi (APK budowana z `EXPO_PUBLIC_NEXUS_*` na te adresy; konto z `tests/e2e/native-account.mjs`). Tryb samolotowy nie odcina ruchu `adb reverse`.

## Kto korzysta

Programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail. Opis całości testów: [dokumentacja/testy-e2e.md](../../../../dokumentacja/testy-e2e.md).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `launch.yaml` | uruchomienie aplikacji (bez konta) | zespół (git) | tak |
| `logowanie.yaml`, `podflowy/logowanie.yaml` | logowanie PKCE przez przeglądarkę; podscenariusz logowania używany przez pozostałe | zespół (git) | tak |
| `rejestracja.yaml` | rejestracja z aplikacji: „Utwórz konto Nexus” → strona rejestracji Home w przeglądarce (nazwa adresu, hasło, zgoda) → powrót do aplikacji → zalogowanie na nowe konto → skrzynka; wymaga `NEXUS_E2E_PASSWORD`; zaczyna od czystej przeglądarki (`clearState: com.android.chrome`) | zespół (git) | tak |
| `lista-i-czytnik.yaml` | lista wiadomości i czytnik | zespół (git) | tak |
| `wysylka.yaml` | wysyłka z cofnięciem | zespół (git) | tak |
| `wyszukiwanie-i-zaznaczanie.yaml` | wyszukiwanie i zaznaczanie wielu wiadomości | zespół (git) | tak |
| `foldery-i-wysylka.yaml` | zarządzanie folderami, pomoc składni wyszukiwania, wysyłka o wybranej godzinie | zespół (git) | tak |
| `ustawienia.yaml` | ustawienia i motywy | zespół (git) | tak |
| `offline.yaml` | praca bez połączenia | zespół (git) | tak |
| `ustawienia-konta.yaml` | ustawienia konta Wysyłanie i Kalendarz, zgłoszenie phishingu z czytnika | zespół (git) | tak |
| `poczta-telefon.yaml` | okno wiadomości z opcjami, źródło wiadomości w czytniku, pasek braku połączenia w modułach | zespół (git) | tak |
| `moduly.yaml`, `kalendarz-i-zadania.yaml`, `kontakty-i-notatki.yaml` | zakładki i pełne moduły: widoki kalendarza i zadań, karta kontaktu, grupy, import i eksport, notatki z folderami, etykietami i przypięciem | zespół (git) | tak |
| `asystent.yaml`, `asystent-zadania.yaml` | asystent Nexus: zadania wiadomości, skrzynki, kalendarza i zmiany tekstu; propozycje wymagają stuknięcia | zespół (git) | tak |
| `nowe-funkcje.yaml` | reguły, odpowiedź automatyczna, kategorie, odkładanie, zakładka „Wszystkie skrzynki” | zespół (git) | tak |

## Sprzątanie

Scenariusz usuwa się razem z funkcją, którą sprawdza. Wyniki uruchomień nie trafiają do repozytorium.
