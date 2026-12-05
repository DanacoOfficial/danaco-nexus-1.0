# Nexus Mail — Skan OWASP ZAP

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Skan OWASP ZAP |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik skanu OWASP ZAP portali z 2026-09-30 i ocenę alertów. |
| **Zakres** | alerty i ich ocena |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | wyniki poza repozytorium |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)

---

## 1. Przeznaczenie

Polecenie: `zap -cmd -quickurl http://127.0.0.1:<port>/` (pająk + skan aktywny, bez zalogowania) dla
webmaila (13100), Account Center (13101) i portalu administratora (13102). Wyniki: `logs/security/zap/`.

| Alert | Waga ZAP | Gdzie | Ocena |
|---|---|---|---|
| Absence of Anti-CSRF Tokens (10202) | średni (pewność niska) | formularz logowania Nexus Accounts `/interaction/{uid}/login`; strony `/` portali | fałszywy alarm: formularz jest związany z jednorazowym, losowym `uid` interakcji oraz ciasteczkiem interakcji `SameSite=Lax`, którego przeglądarka nie dołącza do międzydomenowego POST — logowanie z obcej strony nie przejdzie. Zmiany stanu w BFF wymagają `x-requested-with` + zgodnego `Origin` |
| Content Security Policy Header Not Set (10038) | średni | `/icons/*` webmaila | poprawione: statyczne ikony dostają `default-src 'none'; frame-ancestors 'none'` (strony mają CSP z nonce z proxy) |
| Big Redirect Detected (10044) | niski | `/` portali | treść odpowiedzi 302 z adresem logowania OIDC (`state`, `code_challenge` — jednorazowe, bez sekretów); bez działania |

Brak alertów wysokich. Wynik: zero High/Critical.

---

*Koniec dokumentu. Skan OWASP ZAP — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*
