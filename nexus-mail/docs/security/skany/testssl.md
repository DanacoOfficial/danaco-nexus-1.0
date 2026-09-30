# testssl.sh — listenery TLS Stalwarta (2026-09-30)

Cel: stos deweloperski na 127.0.0.1 — submission z niejawnym TLS (12465), IMAPS (12993), HTTPS JMAP/DAV
(12443). Certyfikat stosu deweloperskiego jest samopodpisany (`nexus-mail-server/.run/tls`), więc
znaleziska certyfikatu są artefaktem środowiska testowego, a nie produktu. Surowe wyniki:
`logs/security/testssl-*.json`, próg `--severity MEDIUM`.

## Protokoły i szyfry (produkt)

Na żadnym porcie brak znalezisk MEDIUM/HIGH/CRITICAL dotyczących protokołów, zestawów szyfrów,
wymiany kluczy ani znanych podatności (Heartbleed, ROBOT, CCS, renegocjacja, POODLE, BEAST, LUCKY13,
SWEET32, FREAK, DROWN, LOGJAM, TICKETBLEED).

## Certyfikat (środowisko testowe)

| Port | Znaleziska | Przyczyna |
|---|---|---|
| 12465, 12993, 12443 | CRITICAL `cert_chain_of_trust`, HIGH `cert_revocation`, MEDIUM `cert_extlifeSpan`, MEDIUM `overall_grade` | certyfikat samopodpisany bez OCSP/CRL, z długim okresem ważności; ocena ogólna obniżona przez certyfikat |

Na produkcji certyfikaty wydaje ACME (Stalwart, Caddy) — lista kontrolna wdrożenia (F16) obejmuje
powtórzenie testu na nazwach publicznych.

## Nagłówki HTTP (12443)

MEDIUM `security_headers`: odpowiedzi HTTPS Stalwarta nie mają HSTS i nagłówków ochronnych. Przeglądarki nie
łączą się ze Stalwartem bezpośrednio — webmail używa JMAP przez BFF (ADR-0021), a publiczne `mail.*`
stoi za brzegiem (Caddy), który dodaje HSTS i nagłówki. Konfiguracja brzegu w `nexus-mail-infra` (F15)
będzie sprawdzona tym samym testem.

Wynik: zero High/Critical dotyczących produktu.
