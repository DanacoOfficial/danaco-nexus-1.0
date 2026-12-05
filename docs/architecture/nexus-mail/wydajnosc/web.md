# Nexus Mail — Pomiar: strony aplikacji web i dokumenty OIDC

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
| **Tytuł** | Pomiar: strony aplikacji web i dokumenty OIDC |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Zapisuje przepustowość i czas odpowiedzi stron aplikacji web oraz dokumentów OIDC. |
| **Zakres** | warunki, wyniki z 10 przebiegów, wnioski |
| **Poza zakresem** | pomiary innych elementów — [Raport wydajności](README.md); metoda — [Raport wydajności](README.md), rozdział „Metoda” |
| **Dokument nadrzędny** | [Raport wydajności](README.md) |
| **Dokumenty powiązane** | [Raport wydajności](README.md) · [Testy end-to-end](../testy-e2e.md) |
| **Źródła normatywne** | infrastruktura/perf/web.k6.js |
| **Zasada nadrzędna** | Wynik dotyczy stanu stosu z dnia pomiaru, na hoście współdzielonym z usługami produkcyjnymi (dolne oszacowanie). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Warunki](#2-warunki)
3. [Wyniki](#3-wyniki)
4. [Wnioski](#4-wnioski)

---

## 1. Przeznaczenie

Data: 2026-09-30. Scenariusz `infrastruktura/perf/web.k6.js` (uruchamiany przez `perf/run-web.sh`),
surowe wyniki: `logs/perf/web-k6-clean.jsonl`.

---

## 2. Warunki

- Stos E2E na danaco-nexus (host współdzielony z usługami produkcyjnymi): webmail, Account Center
  i portal w trybie produkcyjnym Next.js, usługa kont (wówczas Nexus Accounts, usunięta w ADR-0031) z PostgreSQL i Valkey.
- 20 wirtualnych użytkowników bez przerw przez 20 s; w każdej iteracji równolegle 5 żądań: strony
  wylogowania trzech aplikacji (render serwerowy) oraz dokument discovery i JWKS OIDC.
- 10 przebiegów; niżej mediana z przebiegów, w nawiasie zakres.

---

## 3. Wyniki

| Miara | Mediana z 10 przebiegów | Zakres |
|---|---|---|
| Przepustowość [żądań/s] | **3622** | 1947–4942 |
| Błędy | **0** z 710 550 żądań | — |
| Discovery i JWKS OIDC — mediana [ms] | **0,29** | 0,13–0,79 |
| Discovery i JWKS OIDC — p95 [ms] | **0,95** | 0,40–3,57 |
| Strony aplikacji — mediana [ms] | **18,0** | 13,5–34,1 |
| Strony aplikacji — p95 [ms] | **34,9** | 21,4–64,5 |

Progi scenariusza (p95 discovery < 200 ms, p95 stron < 500 ms, błędy < 1%) spełnione we wszystkich
przebiegach. Rozrzut przepustowości wynika z obciążenia współdzielonego hosta (przebiegi 3–4 zbiegły się
z budową obrazów).

---

## 4. Wnioski

- Dokumenty OIDC są serwowane z pamięci (poniżej 1 ms p95) — weryfikacja tokenów w usługach
  (pobieranie JWKS) nie jest wąskim gardłem.
- Render serwerowy stron Next.js: ~18 ms mediany przy ~3,6 tys. żądań/s na jednym hoście — zapas
  wielokrotnie większy niż ruch logowania przy 10 tys. skrzynek.

---

*Koniec dokumentu. Pomiar: strony aplikacji web i dokumenty OIDC — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
