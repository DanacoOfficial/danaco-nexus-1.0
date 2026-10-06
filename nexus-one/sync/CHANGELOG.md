# Changelog

Wpisy generuje release-please z historii commitów w konwencji Conventional Commits.

## 1.0.0 (niewydane)

### Features

- API kont: rejestracja z weryfikacją e-mail, logowanie hasłem (Argon2id) z blokadą po nieudanych próbach, sesje i rotacja refresh tokenów z wykrywaniem ponownego użycia, JWT EdDSA z JWKS.
- MFA: TOTP (RFC 6238) z kodami zapasowymi, passkeys (WebAuthn Level 3) jako logowanie i drugi składnik.
- Tożsamości zewnętrzne: Google, Microsoft, Apple (OIDC), GitHub (OAuth 2.0); SSO organizacji (OIDC, SAML 2.0) po weryfikacji domeny rekordem DNS TXT.
- Serwer OAuth 2.1 dla przeglądarki zgodny z Gaia (ADR-0019).
- Subskrypcje z dostawcą płatności (Stripe) przez interfejs `PaymentProvider`; awatary w Nexus Cloud; eksport i usunięcie danych (RODO).
- Rodzina (ADR-0033): zaproszenie dziecka kodem, filtr treści dostarczany przez Nexus Sync jako zarządzane preferencje (odtwarzane po resecie, zmiany z przeglądarki dziecka odrzucane), sekcja „Rodzina” w portalu.
- Portal webowy (React): logowanie, MFA, rejestracja, odzyskiwanie hasła, profil, bezpieczeństwo, sesje i urządzenia, subskrypcja, prywatność, organizacje, aktywność; klient generowany z OpenAPI.
