<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/browser/account/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/browser/account — Rdzeń konta Nexus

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

## Cel
Logowanie kontem Nexus Home (OAuth 2.1 z PKCE i OIDC), preferencje konta oraz zapis tokenów zaszyfrowanych w profilu ([Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa](../../../../docs/adr/nexus-one/0045-nexus-oidc-in-the-browser.md)).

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
| `axis_crypt_token_sealer.cc`, `axis_crypt_token_sealer.h` | szyfrowanie tokenów przez `os_crypt` | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych.

---

*Koniec dokumentu. apps/nexus-one-browser/browser/account — Rdzeń konta Nexus — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
