---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0004. Portale webowe: React + Tailwind CSS na wspólnych tokenach

## Kontekst i problem

Portale (Nexus Account, Nexus Cloud, asystent AI w przeglądarce ogólnej, dokumentacja design systemu) działają
w dowolnej przeglądarce. Muszą wizualnie odpowiadać stronom WebUI, które używają Lit.

## Rozważane warianty

1. React 19 + Vite + Tailwind CSS 4, komponenty React z Nexus Design System.
2. Lit także w portalach.
3. Next.js (SSR).

## Decyzja

Wariant 1. Tailwind konfigurowany wyłącznie zmiennymi CSS z tokenów (`@theme` odwołujące się do
`var(--nx-…)`); komponenty React (`@nexus/react`) i Lit (`@nexus/lit`) mają to samo API wizualne
(nazwy wariantów, rozmiary, stany). Portale są statycznymi SPA serwowanymi przez Nginx z nagłówkiem CSP
z nonce wstrzykiwanym przez Nginx (`sub_filter` + `$request_id`), API przez własną domenę usługi.

## Konsekwencje

- Dobre: ekosystem React (formularze, routing, testy Testing Library) przy zachowaniu jednej warstwy tokenów.
- Dobre: statyczne SPA bez serwera Node w produkcji — mniejsza powierzchnia ataku niż SSR.
- Złe: dwie implementacje komponentów; spójność pilnują wspólne testy wizualne (Playwright snapshot) obu bibliotek.

## Porównanie

| Kryterium | React + Tailwind | Lit wszędzie | Next.js |
|---|---|---|---|
| Ergonomia formularzy/routingu | wysoka | niska | wysoka |
| Serwer w produkcji | nie (statyczne) | nie | tak (Node) |
| Spójność z WebUI | przez tokeny + testy | natywna | przez tokeny |
