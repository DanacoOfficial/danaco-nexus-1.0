# E2E całego stosu (F14)

## Cel
Testy Playwright na uruchomionym stosie. **Stan 11.10.2026: `stack.spec.ts` i `browser.spec.ts` są nieaktualne.**
Powstały dla architektury z portalami Account, Cloud i asystenta, rejestracją z e-mailem (Mailpit), skanem ClamAV
i Ollamą; ADR-0043 i ADR-0051 usunęły te składniki, a lokalny stos `../compose` nadal ich dotyczy. Wynik „5/5 (30.09)”
cytowany w dawnych dokumentach nie opisuje obecnego systemu. Nowe E2E (Home → przeglądarka → Sync, aktualizacje, API
Nexusa) jest zadaniem otwartym (`docs/validation/gates.md`, wiersz F14).

## Kto korzysta
Autorzy testów Nexus One. Jedyny test spójny z obecną architekturą to `nexus-staging-smoke.py` (przez bramę, z kontem
testowym); wchodzi w skład testu dymnego wydania (`../deploy/stos/README.md`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `stack.spec.ts` | dawne E2E portali (rejestracja, Cloud, asystent, axe); nieaktualne | autor testów | do przepisania albo usunięcia |
| `browser.spec.ts` | dawne E2E przeglądarki z logowaniem przez portal Account; nieaktualne | autor testów | do przepisania albo usunięcia |
| `sync-two-browsers.mjs` | Sync zakładki między dwiema przeglądarkami; sprawdza tylko zakładkę | autor testów | tak |
| `side-panel.ts` | otwieranie panelu bocznego skrótem (`xdotool` pod Xvfb) i sterowanie przez CDP | autor testów | tak |
| `nexus-staging-smoke.py` | test dymny przez bramę etapu | autor testów | tak |

## Sprzątanie
Pliki dawnych portali zostają do decyzji o przepisaniu E2E (NO-017). Raporty Playwright trafiają do `$TMPDIR`.
