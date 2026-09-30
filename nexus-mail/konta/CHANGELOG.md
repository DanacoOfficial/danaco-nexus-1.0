# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: SemVer.

## [Unreleased]

### Added

- Dostawca OpenID Connect ekosystemu Nexus (ADR-0008): kod autoryzacyjny z PKCE, tokeny JWT ES256
  z JWKS i rotacją kluczy, refresh token z rotacją i wykrywaniem ponownego użycia, client credentials,
  wskaźniki zasobów (poczta, konta, płaszczyzna sterowania, asystent).
- Rejestracja z weryfikacją adresu, captcha, limity per IP i urządzenie; logowanie Argon2id z blokadą.
- MFA: TOTP z kodami zapasowymi, passkeys (WebAuthn Level 3), MFA wymuszane przez organizację.
- Urządzenia i sesje z unieważnianiem, zmiana hasła i adresu, reset bez ujawniania istnienia konta,
  eksport danych i usunięcie konta (RODO) z usunięciem skrzynek przez płaszczyznę sterowania.
- API administratora: użytkownicy, role, organizacje z politykami haseł i MFA.
