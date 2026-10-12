# przegladarka/browser/account — Rdzeń konta Nexus

## Cel
Logowanie kontem Nexus Home (OAuth 2.1 z PKCE i OIDC), preferencje konta oraz zapis tokenów zaszyfrowanych w profilu ([Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa](../../../docs/adr/0045-nexus-oidc-in-the-browser.md)).

## Kto korzysta
Warstwa interfejsu konta (`browser/ui/account`, `browser/ui/signin`) i konto na Androidzie.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `nexus_account_core.cc`, `nexus_account_core.h`, `nexus_account_core_unittest.cc` | rdzeń konta i jego testy | człowiek | tak |
| `nexus_account_prefs.cc`, `nexus_account_prefs.h` | preferencje konta | człowiek | tak |
| `nexus_oidc.cc`, `nexus_oidc.h`, `nexus_oidc_unittest.cc` | żądanie autoryzacji i weryfikacja `id_token` (w tym `nonce`) oraz testy | człowiek | tak |
| `token_sealer.h` | interfejs szyfrowania tokenów | człowiek | tak |
| `os_crypt_token_sealer.cc`, `os_crypt_token_sealer.h` | szyfrowanie tokenów przez `os_crypt` | człowiek | tak |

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

*Koniec dokumentu. przegladarka/browser/account — Rdzeń konta Nexus

## Cel
Logowanie kontem Nexus Home (OAuth 2.1 z PKCE i OIDC), preferencje konta oraz zapis tokenów zaszyfrowanych w profilu ([Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa](../../../docs/adr/0045-nexus-oidc-in-the-browser.md)).

## Kto korzysta
Warstwa interfejsu konta (`browser/ui/account`, `browser/ui/signin`) i konto na Androidzie.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `nexus_account_core.cc`, `nexus_account_core.h`, `nexus_account_core_unittest.cc` | rdzeń konta i jego testy | człowiek | tak |
| `nexus_account_prefs.cc`, `nexus_account_prefs.h` | preferencje konta | człowiek | tak |
| `nexus_oidc.cc`, `nexus_oidc.h`, `nexus_oidc_unittest.cc` | żądanie autoryzacji i weryfikacja `id_token` (w tym `nonce`) oraz testy | człowiek | tak |
| `token_sealer.h` | interfejs szyfrowania tokenów | człowiek | tak |
| `os_crypt_token_sealer.cc`, `os_crypt_token_sealer.h` | szyfrowanie tokenów przez `os_crypt` | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
