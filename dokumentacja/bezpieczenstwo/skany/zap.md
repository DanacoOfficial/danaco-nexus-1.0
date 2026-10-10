# OWASP ZAP — portale na stosie E2E (2026-09-30)

Polecenie: `zap -cmd -quickurl http://127.0.0.1:<port>/` (pająk + skan aktywny, bez zalogowania) dla
webmaila (13100), Account Center (13101) i portalu administratora (13102). Wyniki: `logs/security/zap/`.

| Alert | Waga ZAP | Gdzie | Ocena |
|---|---|---|---|
| Absence of Anti-CSRF Tokens (10202) | średni (pewność niska) | formularz logowania Nexus Accounts `/interaction/{uid}/login`; strony `/` portali | fałszywy alarm: formularz jest związany z jednorazowym, losowym `uid` interakcji oraz ciasteczkiem interakcji `SameSite=Lax`, którego przeglądarka nie dołącza do międzydomenowego POST — logowanie z obcej strony nie przejdzie. Zmiany stanu w BFF wymagają `x-requested-with` + zgodnego `Origin` |
| Content Security Policy Header Not Set (10038) | średni | `/icons/*` webmaila | poprawione: statyczne ikony dostają `default-src 'none'; frame-ancestors 'none'` (strony mają CSP z nonce z pośrednika) |
| Big Redirect Detected (10044) | niski | `/` portali | treść odpowiedzi 302 z adresem logowania OIDC (`state`, `code_challenge` — jednorazowe, bez sekretów); bez działania |

Brak alertów wysokich. Wynik: zero High/Critical.
