# przegladarka/browser — Kod przeglądarki Nexus

## Cel
Kod C++ i Javy, który nakładka dodaje do Chromium: konto Nexus, kolekcje i przestrzenie robocze, profile i zasady, ochrona przed zagrożeniami, ramy i panele interfejsu oraz konto na Androidzie. Testy zachowania kodu i łatek
leżą obok kodu (`*_unittest.cc`, `nexus_browsertest.cc`, `nexus_interactive_uitest.cc`).

## Kto korzysta
Dewelopersi przeglądarki. Budowa: `BUILD.gn` w tym katalogu i `nexus_unittests` ([Przeglądarka Nexus One](../README.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `BUILD.gn` | cele kodu przeglądarki i testów | człowiek | tak |
| `url_scheme_unittest.cc` | test schematu `nexus://` | człowiek | tak |
| `account/` | rdzeń konta Nexus: logowanie OIDC, zapis tokenów | człowiek | tak |
| `android/` | konto Nexus na Androidzie: JNI, Keystore, aktywności | człowiek | tak |
| `collections/` | magazyn kolekcji | człowiek | tak |
| `profiles/` | rodzaje profili, zasady profilu, godziny dostępu | człowiek | tak |
| `protection/` | ochrona przed zagrożeniami: preferencje i lista | człowiek | tak |
| `ui/` | interfejs: ustawienia kolorów, panele, strony, szyna modułów | człowiek | tak |
| `workspaces/` | magazyn przestrzeni roboczych | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych.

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

*Koniec dokumentu. przegladarka/browser — Kod przeglądarki Nexus

## Cel
Kod C++ i Javy, który nakładka dodaje do Chromium: konto Nexus, kolekcje i przestrzenie robocze, profile i zasady, ochrona przed zagrożeniami, ramy i panele interfejsu oraz konto na Androidzie. Testy zachowania kodu i łatek
leżą obok kodu (`*_unittest.cc`, `nexus_browsertest.cc`, `nexus_interactive_uitest.cc`).

## Kto korzysta
Dewelopersi przeglądarki. Budowa: `BUILD.gn` w tym katalogu i `nexus_unittests` ([Przeglądarka Nexus One](../README.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `BUILD.gn` | cele kodu przeglądarki i testów | człowiek | tak |
| `url_scheme_unittest.cc` | test schematu `nexus://` | człowiek | tak |
| `account/` | rdzeń konta Nexus: logowanie OIDC, zapis tokenów | człowiek | tak |
| `android/` | konto Nexus na Androidzie: JNI, Keystore, aktywności | człowiek | tak |
| `collections/` | magazyn kolekcji | człowiek | tak |
| `profiles/` | rodzaje profili, zasady profilu, godziny dostępu | człowiek | tak |
| `protection/` | ochrona przed zagrożeniami: preferencje i lista | człowiek | tak |
| `ui/` | interfejs: ustawienia kolorów, panele, strony, szyna modułów | człowiek | tak |
| `workspaces/` | magazyn przestrzeni roboczych | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
