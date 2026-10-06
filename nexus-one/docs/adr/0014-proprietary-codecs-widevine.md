---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0014. Widevine i kodeki własnościowe: domyślnie wyłączone, włączane flagami GN

## Kontekst i problem

Odtwarzanie H.264/AAC/HEVC i treści DRM (Netflix, Disney+) wymaga licencji kodeków i umowy Widevine z Google.
Nexus nie posiada tych licencji.

## Decyzja

- Build domyślny: `proprietary_codecs=false`, `ffmpeg_branding="Chromium"`, `enable_widevine=false`.
  Obsługiwane kodeki: VP8, VP9, AV1, Opus, Vorbis, FLAC, MP3 (patenty wygasły; `ffmpeg_branding="Chromium"`
  obejmuje MP3 od M110).
- Procedura włączenia (po uzyskaniu licencji):
  1. `args/common-licensed.gni`: `proprietary_codecs=true`, `ffmpeg_branding="Chrome"`.
  2. Widevine: `enable_widevine=true`, `bundle_widevine_cdm=false` (CDM pobierany przez component updater
     z serwerów Google na podstawie umowy) albo `bundle_widevine_cdm=true` z dostarczonym przez Google CDM
     w `third_party/widevine/cdm/<platform>`.
  3. Podpis VMP (Verified Media Path) na Windows/macOS: `python3 third_party/widevine/scripts/signature_generator.py`
     z certyfikatem wydanym przez Google (EVS) — krok w pipeline wydania, parametryzowany sekretem `WIDEVINE_VMP_CERT`.
- Pozycja w `BLOCKERS.md`: licencje kodeków i umowa Widevine.

## Konsekwencje

- Dobre: build zgodny z licencjami bez dodatkowych umów.
- Złe: serwisy DRM nie działają do czasu uzyskania licencji; strony z H.264 bez alternatywy VP9/AV1 nie odtworzą wideo.
