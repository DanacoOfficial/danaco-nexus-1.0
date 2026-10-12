# Nazwy skrzynek w Nexusie i w Nexus Mail — otwarta decyzja (PL-020)

| | |
|---|---|
| **Stan** | zamknięta decyzjami właściciela 33 i 34 (12.10.2026): skrzynkę zakłada rejestracja w Nexus Home, Nexus nie zakłada skrzynek (`nazwa_skrzynki` i moduł adresów usunięte z Nexusa); reguły nazw prowadzi Home razem z Nexus Mail. Treść poniżej to historia rozbieżności |
| **Dotyczy** | reguły nazwy (części adresu przed `@`) skrzynek `@nexus.mail.pl`, zakładanych dziś przez dwie aplikacje |
| **Umowa** | `skrzynki/` (umowy Nexus 1.0, tabela „Co robi każda ze stron” i „Znane rozbieżności”) |
| **Powiązane** | `PLAN-USLUGI-POCZTY.md` rozdz. 4.4; `backend/nexus/skrzynki/adresy.py`; Nexus Mail: `address-policy.ts`, ADR-0036 (PL-020) |

## 1. Rozbieżność

| Zagadnienie | Nexus (`nazwa_skrzynki`) | Nexus Mail (Account Center) |
|---|---|---|
| Długość | od 3 do 30 znaków | od 3 do 40 znaków |
| Znaki | `[a-z0-9.-]`, początek i koniec literą lub cyfrą, bez dwóch kropek pod rząd | `[a-z0-9._-]` (dopuszcza podkreślnik) |
| Nazwy zastrzeżone | RFC 2142, nazwy techniczne i każda z członem „nexus” lub „danaco” | własny zestaw (`address-policy.ts`) oraz kontrola łudząco podobnych nazw |
| Rejestr | tabele Nexusa (skrzynki, nagrobki adresów) | tabele płaszczyzny sterowania |

Skutki: ta sama nazwa bywa przyjęta w jednej aplikacji, a odrzucona w drugiej (np. 35 znaków albo nazwa z
podkreślnikiem); o kolizji dwóch rejestrów dowiaduje się dopiero Stalwart (409). Obie aplikacje nie widzą swoich skrzynek.

## 2. Decyzja do podjęcia

Właściciel rozstrzyga razem z PL-020 (kto zakłada skrzynki `@nexus.mail.pl`):

1. Jedna płaszczyzna zakładająca skrzynki (wtedy jej reguły są jedynymi), albo
2. wspólny zestaw reguł nazwy dla obu aplikacji. Najbezpieczniejszy jest przekrój: 3–30 znaków, `[a-z0-9.-]`,
   sumy nazw zastrzeżonych i kontrola łudząco podobnych nazw po obu stronach.

Do czasu decyzji obowiązują reguły każdej aplikacji osobno; Nexus nie zmienia długości ani zestawu znaków,
bo skrzynki już założone nie mogą stracić ważności adresu (adresy nie są nigdy ponownie wydawane).
