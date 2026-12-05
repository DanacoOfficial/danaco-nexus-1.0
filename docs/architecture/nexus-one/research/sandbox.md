<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/sandbox.md -->
<!-- Responsibility:   Documents sandbox.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: sandbox

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Badanie Chromium: sandbox |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za bezpieczeństwo |
| **Przeznaczenie** | Zbiera mechanizmy sandboxu Chromium na trzech platformach i wniosek, że łatki Nexus One go nie osłabiają. |
| **Zakres** | mechanizmy sandboxu według platform, wnioski dla Nexus |
| **Poza zakresem** | izolacja witryn — [Badanie Chromium: izolacja witryn](site-isolation.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Badanie Chromium: izolacja witryn](site-isolation.md) · [Brak formatu AppImage](../../../adr/nexus-one/0052-no-appimage.md) · [Model zagrożeń](../security/threat-model.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`sandbox/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) |
| **Zasada nadrzędna** | Żadna łatka Nexus nie dotyka katalogu `sandbox/`. |

---

## Spis treści

1. [Mechanizmy](#1-mechanizmy)
2. [Wnioski dla Nexus](#2-wnioski-dla-nexus)

---

## 1. Mechanizmy

| Platforma | Mechanizm | Ścieżki |
|---|---|---|
| Wspólne | typy sandboxu na proces, polityki | `sandbox/policy/`, `sandbox/policy/sandbox_type.cc` |
| Windows | tokeny ograniczone, job objects, AppContainer, niski poziom integralności, przechwytywanie interfejsów API | `sandbox/win/src/sandbox_policy_base.cc`, `sandbox/win/src/` |
| macOS | Seatbelt (profile SBPL) | `sandbox/mac/seatbelt.cc`, `sandbox/policy/mac/renderer.sb` |
| Linux | seccomp-BPF (filtr wywołań systemowych) i przestrzenie nazw użytkownika; `chrome-sandbox` (SUID) jako rezerwa | `sandbox/linux/seccomp-bpf/`, `sandbox/policy/linux/bpf_renderer_policy_linux.cc`, `sandbox/linux/suid/sandbox.c` |

---

## 2. Wnioski dla Nexus

- Sandbox nie jest osłabiany: żadna łatka Nexus nie dotyka `sandbox/`, a przełączniki `--no-sandbox` zostają wyłącznie dla testów.
- Kod Nexus w rendererze (ekstrakcja treści) działa w istniejącym sandboxie renderera.
- Pakiety deb i rpm instalują `chrome-sandbox` z prawami `4755` tylko wtedy, gdy przestrzenie nazw użytkownika są niedostępne (logika z `chrome/installer/linux/common/`).

---

*Koniec dokumentu. Badanie Chromium: sandbox — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
