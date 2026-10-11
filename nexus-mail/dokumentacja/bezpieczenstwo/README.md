# Bezpieczeństwo — raport

Wyniki skanów z 2026-09-30 (kod, zależności, obrazy, konfiguracja usług): brak otwartych znalezisk High/Critical w tamtym stanie. Skany nie są
częścią bramki wydania — bramka lokalna (`infrastruktura/deploy/wydania/aplikacja.sh`) uruchamia lint, typy, testy z pokryciem, `make check`, testy
integracyjne i dym Compose. Kod zmieniony po 2026-09-30 wymaga nowego skanu przed uznaniem tej tabeli za aktualną.

## Model zagrożeń i wymagania

- STRIDE dla wszystkich granic zaufania: `stride.md`.
- OWASP ASVS 5.0 poziom 2 — macierz wymagań z odwołaniami do kodu i testów: `asvs-5.0-l2.md`.

## Skany

| Narzędzie | Zakres | Wynik | Raport |
|---|---|---|---|
| gitleaks | historia 7 repozytoriów | tylko dane testowe i klucze lokalnych buildów (opisane, `.gitleaksignore`) | `skany/gitleaks.md` |
| osv-scanner | zależności wszystkich lockfile | 0 High/Critical, 2 Moderate (ocenione) | `skany/osv-scanner.md` |
| Semgrep | kod wszystkich repozytoriów | poprawione: pełny znacznik AES-GCM w Accounts i BFF | `skany/semgrep.md` |
| CodeQL | `javascript-security-extended`, 6 repozytoriów | poprawione: DNS rebinding w proxy obrazów, 5× ReDoS; reszta fałszywie dodatnia | `skany/codeql.md` |
| Trivy | 9 obrazów kontenerów | 0 High/Critical po usunięciu npm i podniesieniu OpenSSL | `skany/trivy.md` |
| testssl.sh | SMTP/IMAP/POP3/HTTPS Stalwarta | tylko uwagi o certyfikacie deweloperskim | `skany/testssl.md` |
| OWASP ZAP | webmail, Account Center, portal | poprawione CSP dla ikon | `skany/zap.md` |
| Test open relay | MX i submission | brak przekazywania | `skany/open-relay.md` |

## Zabezpieczenia łańcucha dostaw

- pnpm: `minimumReleaseAge` 1 doba, `blockExoticSubdeps`, `trustPolicy: no-downgrade`, jawne `allowBuilds`.
- Obrazy budowane lokalnie przez `zbuduj.sh nexus-mail` na hoście danaco-nexus; `stalwart-cli` pobierane z weryfikacją SHA-256. Workflowów CI,
  podpisu cosign i ochrony gałęzi jako kodu nie ma: repozytorium nie ma zdalnego, a Terraform usunięto (ADR-0034, ADR-0038).

## Zasady w kodzie

- Błędy API w formacie RFC 9457, bez szczegółów wewnętrznych; logi JSON bez treści wiadomości i danych osobowych.
- Sekrety wyłącznie jako pliki (`*_FILE`), konfiguracja walidowana schematem przy starcie.
- Dane wrażliwe w spoczynku (sekrety TOTP, klucze podpisu) szyfrowane AES-256-GCM z pełnym znacznikiem.
- Treść wiadomości trafia do modeli asystenta jako dane (blok z losowym znacznikiem); akcje wymagają
  potwierdzenia użytkownika; korpus prompt injection w testach.
- HTML wiadomości: sanityzacja DOMPurify, obrazy zdalne przez proxy z blokadą sieci prywatnych
  (sprawdzanie adresu w chwili połączenia) i CSP.

- 2026-09-30: Semgrep (`--config auto`) na kodzie zasad organizacji (`admin-api`, portal) — 0 uwag (`logs/skan-polityka3.log`; Semgrep wymaga `HOME=$TMPDIR`, bo katalog domowy jest zamknięty do zapisu).
