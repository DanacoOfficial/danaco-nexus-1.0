# Bezpieczeństwo — raport

Wyniki skanów z 2026-09-30 (kod, zależności, obrazy, konfiguracja usług) opisują stan sprzed ADR-0031 i ADR-0070…0074 i nie dowodzą stanu obecnego. Bramka lokalna
(`infrastruktura/deploy/wydania/aplikacja.sh`) ma przygotowane skany gitleaks, osv-scanner i trivy za przełącznikiem `NEXUS_MAIL_BEZ_SKANOW` (ADR-0095); żaden etap realizacji
ich nie uruchamia, więc aktualnego wyniku nie ma. Kod zmieniony po 2026-09-30 wymaga nowego skanu przed uznaniem tej tabeli za aktualną.

## Model zagrożeń i wymagania

- STRIDE dla wszystkich granic zaufania: `stride.md`.
- OWASP ASVS 5.0 poziom 2 — macierz wymagań z odwołaniami do kodu i testów: `asvs-5.0-l2.md`.

## Skany

| Narzędzie | Zakres | Wynik | Raport |
|---|---|---|---|
| gitleaks | historia składników sprzed konsolidacji do jednego repozytorium (ADR-0080) | tylko dane testowe i klucze lokalnych buildów (opisane, `.gitleaksignore`) | `skany/gitleaks.md` |
| osv-scanner | zależności wszystkich lockfile | 0 High/Critical, 2 Moderate (ocenione) | `skany/osv-scanner.md` |
| Semgrep | kod wszystkich repozytoriów | poprawione: pełny znacznik AES-GCM w usłudze kont (usuniętej, ADR-0031) i BFF | `skany/semgrep.md` |
| CodeQL | `javascript-security-extended`, 6 repozytoriów | poprawione: DNS rebinding w proxy obrazów, 5× ReDoS; reszta fałszywie dodatnia | `skany/codeql.md` |
| Trivy | 9 obrazów kontenerów | 0 High/Critical po usunięciu npm i podniesieniu OpenSSL | `skany/trivy.md` |
| testssl.sh | SMTP/IMAP/POP3/HTTPS Stalwarta | tylko uwagi o certyfikacie deweloperskim | `skany/testssl.md` |
| OWASP ZAP | webmail, Account Center, portal | poprawione CSP dla ikon | `skany/zap.md` |
| Test open relay | MX i submission | brak przekazywania | `skany/open-relay.md` |

## Zabezpieczenia łańcucha dostaw

- pnpm: `minimumReleaseAge` 1 doba, `blockExoticSubdeps`, `trustPolicy: no-downgrade`, jawne `allowBuilds`.
- Obrazy bazowe przypięte do skrótu (ADR-0092); obrazy usług budowane lokalnie przez `zbuduj.sh nexus-mail` na hoście danaco-nexus; `stalwart-cli` pobierane z weryfikacją SHA-256.
  Workflowów CI, podpisu cosign i ochrony gałęzi jako kodu nie ma: repozytorium nie ma zdalnego, a Terraform usunięto (ADR-0034, ADR-0038, decyzja właściciela 47).

## Zasady w kodzie

- Błędy API w formacie RFC 9457, bez szczegółów wewnętrznych; logi JSON bez treści wiadomości i danych osobowych.
- Sekrety wyłącznie jako pliki (`*_FILE`), konfiguracja walidowana schematem przy starcie.
- Dane wrażliwe w spoczynku (poświadczenia kont zewnętrznych, sesje BFF) szyfrowane AES-256-GCM z pełnym znacznikiem.
- Limity tempa żądań 429 (ADR-0081), dziennik niepowodzeń logowania serwera poczty (ADR-0093), hasło Valkey z pliku i obrazy po skrócie (ADR-0092).
- Treść wiadomości trafia do modeli asystenta jako dane (blok z losowym znacznikiem); akcje wymagają
  potwierdzenia użytkownika; korpus prompt injection w testach.
- HTML wiadomości: sanityzacja DOMPurify, obrazy zdalne przez proxy z blokadą sieci prywatnych
  (sprawdzanie adresu w chwili połączenia) i CSP.

- 2026-09-30: Semgrep (`--config auto`) na kodzie zasad organizacji (`admin-api`, portal) — 0 uwag (`logs/skan-polityka3.log`; Semgrep wymaga `HOME=$TMPDIR`, bo katalog domowy jest zamknięty do zapisu).
