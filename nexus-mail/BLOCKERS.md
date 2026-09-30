# Blokady zewnętrzne

Elementy gotowe do chwili, w której brakuje wyłącznie zasobu spoza środowiska wykonawczego.
Kolumna „Jedyny brakujący krok” to czynność właściciela lub dostawcy.

| Element | Co jest gotowe | Jedyny brakujący krok |
|---|---|---|
| Rekordy DNS `danaco-nexus.pl` dla nowej instancji | generator strefy i weryfikator w płaszczyźnie sterowania (`GET /v1/domains/{nazwa}/dns`), moduł Terraform `nexus-mail-infra/terraform/dns.tf` (A/AAAA, MX, SPF, DKIM RSA+Ed25519, DMARC, MTA-STS, TLS-RPT, SRV), lista rekordów w `docs/deployment.md` | wprowadzenie rekordów w strefie OVH (lub `terraform apply` z dostępem do strefy) |
| Domena `nexus-mail.com` | (w toku — obsługa w konfiguracji domen systemowych) | potwierdzenie własności domeny (rekord TXT) |
| Doręczalność (PTR, port 25 wychodzący, reputacja IP) | procedura rozgrzewania i progi w `docs/deployment.md`, rDNS w Terraform (`hcloud_rdns`), limity wysyłki i nowych kont w planie Stalwarta, alerty portów poczty | ustawienie PTR u dostawcy IP |
| Certyfikaty TLS publiczne | ACME w Caddy (HTTPS wszystkich hostów), certyfikat SMTP/IMAP z `compose/tls` z alertem `CertificateExpiresSoon`, lokalny CA dla testów (`scripts/dev-keys.sh`) | domena wskazująca na serwer docelowy |
| Konta Gmail | (w toku — F9) | rejestracja aplikacji OAuth Google i weryfikacja CASA |
| Konta Microsoft 365 / Outlook.com | (w toku — F9) | rejestracja aplikacji w Microsoft Entra ID |
| Klucze dostawców AI | adaptery OpenAI, OpenRouter, Anthropic, Gemini z testami kontraktowymi; działanie na żywej Ollamie (E2E); klucze jako pliki `*_API_KEY_FILE` | klucze OpenAI, Anthropic, Google, OpenRouter |
| Podpis aplikacji desktop | (w toku — F11/F15) | certyfikat Authenticode, Apple Developer ID |
| Aplikacja iOS i macOS | (w toku — F11/F15) | runner macOS z Xcode, konto Apple Developer |
| Budowa Windows | (w toku — F15) | runner Windows w CI |
| Publikacja w sklepach | (w toku — F15) | konta Google Play i App Store Connect |
| Captcha rejestracji | Turnstile i hCaptcha w Nexus Accounts, obowiązkowa w trybie produkcyjnym, sekret `captcha_secret` w Compose | klucze Cloudflare Turnstile albo hCaptcha |
| Podpięcie Account Center pod `danaco-nexus.pl` | (w toku — F6) | wdrożenie fragmentu Caddy na produkcji (decyzja właściciela) |
| Uruchomienie CI na GitHub | workflow `ci` i `release` (release-please, Trivy, cosign) we wszystkich 6 repozytoriach, akcje przypięte do SHA, actionlint czysty, ochrona gałęzi jako kod (`terraform/github`) | zdalne repozytoria GitHub i sekrety |
| Publikacja historii `nexus-mail` | klucze lokalnych buildów `.next` w historii opisane (`docs/security/skany/gitleaks.md`), `.next/` ignorowany | przed pierwszym `git push`: `git filter-repo --path-glob '*/.next/*' --invert-paths` (przepisanie historii — decyzja właściciela przy publikacji) |
| Nazwa „Copilot” (znak towarowy Microsoft) | identyfikator `assistant` w kodzie, nazwa w jednym kluczu i18n (ADR-0012) | badanie zdolności rejestrowej / decyzja o nazwie marketingowej |
| Logo BIMI w klientach poczty | `nexus-mail/packages/brand/svg/bimi.svg` (SVG Tiny PS), DMARC `p=reject` w planie serwera | certyfikat VMC lub CMC dla znaku i rekord `default._bimi` w strefie DNS |

## Zaproszenia do wydarzeń nie docierają do uczestników (F8)

- Od: 2026-09-30. Stan: rozwiązane 2026-09-30 — uczestnicy muszą mieć `calendarAddress`
  (JSCalendar 2.0) i wydarzenie `organizerCalendarAddress`; potwierdza `tests/e2e/invitations.spec.ts`.
- Objaw: `CalendarEvent/set` z uczestnikami i `sendSchedulingMessages: true` jest przyjmowane
  przez Stalwart 0.16.24, lecz gość (konto na tym samym serwerze) nie dostaje nic — ani wiadomości
  iMIP (Mailpit pusty), ani wpisu w kalendarzu, ani `CalendarEventNotification`.
- Następny krok: dziennik Stalwarta przy zapisie wydarzenia; porównanie z CalDAV (RFC 6638) przez
  port 12443; zgłoszenie https://github.com/stalwartlabs/stalwart/discussions/2700.
- Dziennik Stalwarta z 2026-09-30 nie zawiera żadnego wpisu iTIP/iMIP/planowania przy zapisie
  wydarzenia — serwer nie podjął próby wysyłki. Hipoteza: organizator musi odpowiadać jednej
  z tożsamości uczestnika konta (`ParticipantIdentity/get` w JMAP for Calendars); sprawdzić jej
  adres i klucz `sendTo` u organizatora.
- `ParticipantIdentity/get` zwraca tożsamość `calendarAddress: "mailto:<adres konta>"`, czyli
  pole z JSCalendar 2.0 (tak jak `recurrenceRule`), a nie `sendTo` z RFC 8984. Wysłane sondy
  opisywały uczestników przez `sendTo`, więc Stalwart najpewniej nie rozpoznał organizatora ani
  gości. Następna sonda: uczestnicy z `calendarAddress` i `organizerCalendarAddress` wydarzenia.
- Szczegóły sond: `docs/plan-f8.md`, sekcja „Zaproszenia”.
