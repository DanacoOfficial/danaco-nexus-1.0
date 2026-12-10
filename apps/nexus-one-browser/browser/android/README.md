<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/browser/android/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/browser/android — Konto Nexus na Androidzie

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
Konto Nexus na Androidzie: most JNI, usługa konta, szyfrowanie tokenów w Keystore, ograniczenie wbudowanego logowania oraz kod Javy z aktywnościami asystenta i plików (Plan wersji Android).

## Kto korzysta
Budowa Androida i dewelopersi konta (łatka `200-android-account.patch`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `BUILD.gn`, `sources.gni` | cele i lista źródeł | człowiek | tak |
| `nexus_account_bridge.cc`, `nexus_account_bridge.h` | most JNI do Javy | człowiek | tak |
| `nexus_account_service_android.cc`, `nexus_account_service_android.h` | usługa konta na Androidzie | człowiek | tak |
| `keystore_token_sealer.cc`, `keystore_token_sealer.h` | szyfrowanie tokenów w Android Keystore | człowiek | tak |
| `nexus_signin_throttle.cc`, `nexus_signin_throttle.h` | zastąpienie wbudowanego logowania logowaniem Nexus | człowiek | tak |
| `java/` | źródła Javy i zasoby tekstowe | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych.

---

*Koniec dokumentu. apps/nexus-one-browser/browser/android — Konto Nexus na Androidzie — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
