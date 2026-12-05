<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0014-proprietary-codecs-widevine.md -->
<!-- Responsibility:   Documents 0014-proprietary-codecs-widevine.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Widevine i kodeki własnościowe wyłączone domyślnie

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

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Widevine i kodeki własnościowe wyłączone domyślnie |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · wydawca przeglądarki · właściciel produktu |
| **Przeznaczenie** | Ustala, że budowa domyślna nie zawiera kodeków własnościowych ani Widevine, i opisuje procedurę ich włączenia po uzyskaniu licencji. |
| **Zakres** | argumenty budowy kodeków i Widevine, procedura włączenia, konsekwencje dla odtwarzania wideo |
| **Poza zakresem** | pozyskanie licencji kodeków i umowy Widevine — Blokady |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | Blokady · [Przeglądarka](../../../apps/nexus-one-browser/README.md) |
| **Źródła normatywne** | `przegladarka/build/args/` · `przegladarka/build/args/common.gni` |
| **Zasada nadrzędna** | Do czasu uzyskania licencji budowa nie zawiera kodeków własnościowych ani modułu Widevine. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst i problem

Odtwarzanie H.264, AAC i HEVC oraz treści z ochroną DRM (Netflix, Disney+) wymaga licencji kodeków i umowy Widevine
z Google. Nexus nie posiada tych licencji.

---

## 2. Decyzja

Budowa domyślna ma `proprietary_codecs=false`, `ffmpeg_branding="Chromium"` i `enable_widevine=false`.
Obsługiwane kodeki: VP8, VP9, AV1, Opus, Vorbis, FLAC i MP3 (patenty wygasły; `ffmpeg_branding="Chromium"`
obejmuje MP3 od wersji 110).

Procedura włączenia po uzyskaniu licencji:

| Krok | Działanie |
|---|---|
| 1 | w plikach argumentów budowy `proprietary_codecs=true` i `ffmpeg_branding="Chrome"` |
| 2 | Widevine: `enable_widevine=true`; `bundle_widevine_cdm=false` (moduł pobiera aktualizator komponentów z serwerów Google na podstawie umowy) albo `bundle_widevine_cdm=true` z modułem dostarczonym przez Google w `third_party/widevine/cdm/<platforma>` |
| 3 | podpis Verified Media Path na Windows i macOS: `third_party/widevine/scripts/signature_generator.py` z certyfikatem wydanym przez Google, krok wydania parametryzowany sekretem `WIDEVINE_VMP_CERT` |

Brak licencji jest zapisany w Blokady jako zasób dostarczany przez właściciela.

---

## 3. Konsekwencje

- Budowa jest zgodna z licencjami bez dodatkowych umów.
- Serwisy z DRM nie działają do czasu uzyskania licencji, a strony z H.264 bez alternatywy VP9 lub AV1 nie odtworzą wideo.

---

*Koniec dokumentu. Widevine i kodeki własnościowe wyłączone domyślnie — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
