---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0007. Nexus Updater: Omaha 4 (`//chrome/updater`) na Windows i macOS, repozytoria APT/RPM na Linux

## Kontekst i problem

Aktualizacje muszą być automatyczne, różnicowe, podpisane, z kanałami Stable/Beta/Dev i możliwością wycofania.
Na macOS do wyboru jest `//chrome/updater` albo Sparkle.

## Decyzja

| Platforma | Mechanizm |
|---|---|
| Windows | `//chrome/updater` (protokół Omaha 4, JSON), serwer aktualizacji Nexus (`infrastruktura/update-server`) |
| macOS | `//chrome/updater` — ten sam protokół i serwer co Windows |
| Linux | repozytoria APT i RPM podpisane GPG; paczka dodaje plik źródła repozytorium i klucz (wzorzec `chrome/installer/linux/common/repo.cron`) |

Aktualizacje różnicowe: Omaha 4 obsługuje `packages` z `puff`/`zucchini` (łatki binarne,
`components/zucchini`); serwer publikuje pełny instalator i łatki różnicowe z 3 poprzednich wersji.
Kanały: atrybut `ap` (`stable`, `beta`, `dev`). Wycofanie: serwer może wskazać wersję niższą przy
`rollback_allowed=true` w odpowiedzi (`updatecheck` z `rollback_allowed` w żądaniu po włączeniu polityki
`RollbackToTargetVersion`) — procedura w runbooku. Odpowiedzi serwera podpisywane CUP (Client Update Protocol,
ECDSA P-256) — klucz publiczny wkompilowany łatką w `components/update_client` konfiguracji Nexus.

## Konsekwencje

- Dobre: jeden serwer i jeden protokół dla Windows i macOS; kod klienta utrzymywany przez upstream.
- Dobre: CUP chroni przed podstawieniem odpowiedzi nawet przy przejęciu TLS.
- Złe: `//chrome/updater` wymaga własnych identyfikatorów aplikacji (appid) i brandingu updatera — łatka
  `nexus/updater/branding.gni`.

## Porównanie (macOS)

| Kryterium | `//chrome/updater` | Sparkle 2 |
|---|---|---|
| Wspólny serwer z Windows | tak | nie (appcast XML) |
| Aktualizacje różnicowe | tak (zucchini) | tak (BinaryDelta) |
| Aktualizacje bez uprawnień admina, system-wide | tak | ograniczone |
| Integracja z politykami przedsiębiorstwa | tak | nie |
| Utrzymanie | upstream Chromium | projekt zewnętrzny w Objective-C/Swift |
