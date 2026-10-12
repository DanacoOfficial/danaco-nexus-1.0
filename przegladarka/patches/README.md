# przegladarka/patches — Łatki na Chromium

## Cel
Łatki `git diff` na drzewo Chromium, po jednej na obszar zmian ([Model nakładki na Chromium](../../docs/adr/0001-chromium-overlay-model.md)). Obszary i ścieżki Chromium, które obejmują, zapisuje `areas.txt`; kolejność nakładania
zapisuje `series`. Nazwa łatki zaczyna się od numeru porządkowego kolejności nakładania, po którym następuje opis obszaru.

## Kto korzysta
`scripts/apply-patches.sh` (nakładanie), `scripts/export-patches.sh` (eksport zmian z drzewa Chromium do łatek i kontrola `--check`) oraz `scripts/update-chromium.py` (przeniesienie łatek na nową wersję Chromium).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `areas.txt` | obszary: nazwa łatki i przedrostki ścieżek Chromium | człowiek | tak |
| `series` | kolejność nakładania łatek | człowiek | tak |
| `010-build-hooks.patch` | podpięcie budowy `//nexus` do celów Chromium | `export-patches.sh` | tak |
| `020-url-scheme.patch` | schemat `nexus://` dla stron wewnętrznych | `export-patches.sh` | tak |
| `030-services.patch` | wbudowana konfiguracja Gaia | `export-patches.sh` | tak |
| `040-side-panel.patch` | panel boczny, polecenia i skróty modułów | `export-patches.sh` | tak |
| `045-pages.patch` | strona nowej karty i startowa | `export-patches.sh` | tak |
| `050-color-mixers.patch` | mikser kolorów ramy z tokenów | `export-patches.sh` | tak |
| `060-privacy-defaults.patch` | domyślne ustawienia prywatności | `export-patches.sh` | tak |
| `070-sync-prefs.patch` | synchronizacja kolekcji przez preferencje | `export-patches.sh` | tak |
| `080-updater.patch` | tożsamość i serwer Nexus One Updater | `export-patches.sh` | tak |
| `090-profiles.patch` | katalogi zasad i rodzaje profili | `export-patches.sh` | tak |
| `100-pinned-nexus-actions.patch` | przypięte akcje Nexus na pasku narzędzi | `export-patches.sh` | tak |
| `110-no-api-keys-infobar.patch` | brak paska o brakujących kluczach API | `export-patches.sh` | tak |
| `120-windows-install-identity.patch` | tożsamość instalacji Windows | `export-patches.sh` | tak |
| `130-first-run.patch` | pierwsze uruchomienie | `export-patches.sh` | tak |
| `140-module-rail.patch` | szyna modułów w ramie okna | `export-patches.sh` | tak |
| `150-protection-page-action.patch` | akcja strony ochrony | `export-patches.sh` | tak |
| `160-profile-policy.patch` | zasady profilu z konta Nexus | `export-patches.sh` | tak |
| `170-nexus-keyword.patch` | słowo kluczowe `@nexus` w pasku adresu | `export-patches.sh` | tak |
| `180-updater-registration.patch` | rejestracja w aktualizatorze Windows | `export-patches.sh` | tak |
| `190-omnibox-ask.patch` | wiersz „Zapytaj Nexus” w podpowiedziach | `export-patches.sh` | tak |
| `200-android-account.patch` | konto Nexus na Androidzie | `export-patches.sh` | tak |
| `210-mac-bundle.patch` | pakiet aplikacji macOS | `export-patches.sh` | tak |

## Sprzątanie
Łatek nie edytuje się ręcznie: zmiany wprowadza się w drzewie Chromium i eksportuje `export-patches.sh`. Łatki zastąpione nowymi usuwa się przez kosz razem z wpisem w `areas.txt` i `series`.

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



---

*Koniec dokumentu. przegladarka/patches — Łatki na Chromium

## Cel
Łatki `git diff` na drzewo Chromium, po jednej na obszar zmian ([Model nakładki na Chromium](../../docs/adr/0001-chromium-overlay-model.md)). Obszary i ścieżki Chromium, które obejmują, zapisuje `areas.txt`; kolejność nakładania
zapisuje `series`. Nazwa łatki zaczyna się od numeru porządkowego kolejności nakładania, po którym następuje opis obszaru.

## Kto korzysta
`scripts/apply-patches.sh` (nakładanie), `scripts/export-patches.sh` (eksport zmian z drzewa Chromium do łatek i kontrola `--check`) oraz `scripts/update-chromium.py` (przeniesienie łatek na nową wersję Chromium).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `areas.txt` | obszary: nazwa łatki i przedrostki ścieżek Chromium | człowiek | tak |
| `series` | kolejność nakładania łatek | człowiek | tak |
| `010-build-hooks.patch` | podpięcie budowy `//nexus` do celów Chromium | `export-patches.sh` | tak |
| `020-url-scheme.patch` | schemat `nexus://` dla stron wewnętrznych | `export-patches.sh` | tak |
| `030-services.patch` | wbudowana konfiguracja Gaia | `export-patches.sh` | tak |
| `040-side-panel.patch` | panel boczny, polecenia i skróty modułów | `export-patches.sh` | tak |
| `045-pages.patch` | strona nowej karty i startowa | `export-patches.sh` | tak |
| `050-color-mixers.patch` | mikser kolorów ramy z tokenów | `export-patches.sh` | tak |
| `060-privacy-defaults.patch` | domyślne ustawienia prywatności | `export-patches.sh` | tak |
| `070-sync-prefs.patch` | synchronizacja kolekcji przez preferencje | `export-patches.sh` | tak |
| `080-updater.patch` | tożsamość i serwer Nexus One Updater | `export-patches.sh` | tak |
| `090-profiles.patch` | katalogi zasad i rodzaje profili | `export-patches.sh` | tak |
| `100-pinned-nexus-actions.patch` | przypięte akcje Nexus na pasku narzędzi | `export-patches.sh` | tak |
| `110-no-api-keys-infobar.patch` | brak paska o brakujących kluczach API | `export-patches.sh` | tak |
| `120-windows-install-identity.patch` | tożsamość instalacji Windows | `export-patches.sh` | tak |
| `130-first-run.patch` | pierwsze uruchomienie | `export-patches.sh` | tak |
| `140-module-rail.patch` | szyna modułów w ramie okna | `export-patches.sh` | tak |
| `150-protection-page-action.patch` | akcja strony ochrony | `export-patches.sh` | tak |
| `160-profile-policy.patch` | zasady profilu z konta Nexus | `export-patches.sh` | tak |
| `170-nexus-keyword.patch` | słowo kluczowe `@nexus` w pasku adresu | `export-patches.sh` | tak |
| `180-updater-registration.patch` | rejestracja w aktualizatorze Windows | `export-patches.sh` | tak |
| `190-omnibox-ask.patch` | wiersz „Zapytaj Nexus” w podpowiedziach | `export-patches.sh` | tak |
| `200-android-account.patch` | konto Nexus na Androidzie | `export-patches.sh` | tak |
| `210-mac-bundle.patch` | pakiet aplikacji macOS | `export-patches.sh` | tak |

## Sprzątanie
Łatek nie edytuje się ręcznie: zmiany wprowadza się w drzewie Chromium i eksportuje `export-patches.sh`. Łatki zastąpione nowymi usuwa się przez kosz razem z wpisem w `areas.txt` i `series`. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
