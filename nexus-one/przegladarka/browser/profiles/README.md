# przegladarka/browser/profiles — Profile i zasady

## Cel
Rodzaje profili (prywatny, biznesowy, rodzinny), dostawca zasad profilu z konta Nexus (zasady Chromium) oraz godziny dostępu dziecka ([Profile](../../docs/profiles.md)).

## Kto korzysta
Profil przeglądarki (`ProfileImpl` przez łatkę `160-profile-policy.patch`) i strony ustawień.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `profile_kind.cc`, `profile_kind.h`, `profile_kind_unittest.cc` | rodzaj profilu (`nexus.profile.kind`) i testy | człowiek | tak |
| `profile_policy_provider.cc`, `profile_policy_provider.h`, `profile_policy_provider_unittest.cc` | dostawca zasad obowiązkowych z `zasady-profilu` i testy | człowiek | tak |
| `access_windows.cc`, `access_windows.h`, `access_windows_unittest.cc` | okna godzin dostępu dziecka i testy | człowiek | tak |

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

*Koniec dokumentu. przegladarka/browser/profiles — Profile i zasady

## Cel
Rodzaje profili (prywatny, biznesowy, rodzinny), dostawca zasad profilu z konta Nexus (zasady Chromium) oraz godziny dostępu dziecka ([Profile](../../docs/profiles.md)).

## Kto korzysta
Profil przeglądarki (`ProfileImpl` przez łatkę `160-profile-policy.patch`) i strony ustawień.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `profile_kind.cc`, `profile_kind.h`, `profile_kind_unittest.cc` | rodzaj profilu (`nexus.profile.kind`) i testy | człowiek | tak |
| `profile_policy_provider.cc`, `profile_policy_provider.h`, `profile_policy_provider_unittest.cc` | dostawca zasad obowiązkowych z `zasady-profilu` i testy | człowiek | tak |
| `access_windows.cc`, `access_windows.h`, `access_windows_unittest.cc` | okna godzin dostępu dziecka i testy | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
