<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0102-deletion-accounts-home.md -->
<!-- Responsibility:   Documents 0102-deletion-accounts-home.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0102: Usunięcie konta Home — natychmiastowe usunięcie danych Nexus Mail

- Status: przyjęta (decyzja właściciela z 12.10.2026: usunięcie konta usuwa dane od razu)
- Data: 2026-10-12
- Dotyczy: `serwer/apps/control-plane/src/mailboxes/account-purge.service.ts`, `account-sync.service.ts`, `service-accounts/service-accounts.controller.ts` (`/wewnetrzne/zdarzenia-konta`), `service-auth.ts` (`HomeEventGuard`), `database/store.ts` (`deleteAccountRecords`), `config.ts` (`HOME_EVENT_SECRETS`)
- Zmienia: dotychczasowe uzgadnianie dobowe (`sync-accounts`) jako jedyną drogę usunięcia

## Kontekst

Właściciel zdecydował, że po usunięciu konta przez użytkownika konto i wszystkie jego dane, we wszystkich aplikacjach i z wpisami dziennika audytowego, są usuwane natychmiast. Dotąd Mail dowiadywał się
o usunięciu z zadania `sync-accounts` (co godzinę pytało Home o konta niezweryfikowane od doby), więc dane żyły do 24 godzin, a wpisy audytu i śladu zostawały.
Umowa `umowy/konta` (webhook `zdarzeniaKonta`) każe Home wysłać zdarzenie `konto_usuniete` do każdej aplikacji.

## Rozważone warianty

| Kryterium | Zdarzenie Home + zadanie jako siatka bezpieczeństwa (wybrany) | Tylko zadanie `sync-accounts` | Tylko zdarzenie |
|---|---|---|---|
| Czas do usunięcia | natychmiast | do doby | natychmiast |
| Utracone zdarzenie | naprawia je zadanie | nie dotyczy | dane zostają bez końca |
| Wpisy audytu | usuwane w obu drogach tym samym kodem | zostawały | zależnie od kodu |

## Decyzja

1. Odbiornik: `POST /wewnetrzne/zdarzenia-konta`, nagłówek `X-Nexus-Sekret` z listy `HOME_EVENT_SECRETS` (plik `home_event_secret`; osobny od tokenu trasy skrzynki), ciało
   `{ id (uuid), zdarzenie, sub, czas, plan_docelowy?, limity? }`. Trasy nie wystawia serwer Caddy. `200 { id, wykonano: true }` po wykonaniu; `401` zły sekret; `422` nieznane zdarzenie lub brak pola;
   `409 legal-hold` (zostaje skrzynka pod blokadą prawną, reszta konta jest usunięta, Home powtarza; ADR-0110); inny błąd to ponowienie przez Home (po 1, 10, 60 minutach, potem co godzinę).
2. Idempotencja po `id` wynika ze skutku: powtórzone `konto_usuniete` trafia na konto bez danych i kończy się `200`. Płaszczyzna sterowania nie zapisuje `id` zdarzeń (nie trzyma niczego o usuniętym koncie);
   `id` trafia tylko do dziennika działania.
3. `AccountPurgeService.purge(sub)` usuwa, w tej kolejności (skrzynka pod blokadą prawną jest pomijana w punktach a, b i g oraz w wpisach adresów, ADR-0110): (a) wiadomości w kolejce wychodzącej Stalwarta nadane z adresów konta, także aliasów; (b) konta skrzynek na Stalwarcie razem z pocztą,
   aliasami i regułami (`removeAllOf`, adres trafia do rezerwacji z pkt 6); (c) konta zewnętrzne i niedokończone autoryzacje OAuth; (d) zgodę na token rezerwacji; (e) klucze publiczne WKD;
   (f) grupy i własne domeny konta (domena z cudzą skrzynką zostaje, ale bez właściciela, jak domena założona przez administratora; wpis w logu); (g) rejestracje urządzeń push, znacznik wylogowania, wiersz konta (`mail_accounts`), wpisy `audit_log` (wykonawca = `sub`, cel = `sub` lub adres konta),
   `message_trace` (nadawca lub odbiorca = adres konta), `security_events` (konto = adres lub nazwa); (h) wpisy audytu samych kroków usuwania. Zostaje jeden neutralny wpis `account.purge` (cel `account`, liczba skrzynek).
4. Sesje: sesje BFF są w Valkey pod losowym identyfikatorem i wygasają same; po usunięciu skrzynki mail token nie zostanie wydany, a odświeżenie tokenu Home dla usuniętego konta kończy sesję
   (`invalid_grant`). Mail nie ma indeksu sesji po `sub`, więc nie kasuje ich z Valkey; bezpośrednie ścięcie sesji wymaga, by Home odrzucał odświeżenie (ADR-0021).
5. Zadanie `sync-accounts` wywołuje ten sam kod (wykonawca `account-sync`) dla kont, o których Home mówi `konto_nieznane`; po usunięciu nie zapisuje już wiersza `mail_accounts`.
6. Decyzja właściciela z 12.10.2026: rezerwacja adresu po usunięciu (`released_addresses`, `ADDRESS_GRACE_DAYS`, 365 dni) — wpis zawiera sam adres i datę, bez `sub`; chroni przed przejęciem poczty zagubionej przez nadawców. Wyjątek: `DELETE /v1/service/accounts/{sub}` (Home nie zapisał konta) nie rezerwuje adresu skrzynki, która nigdy nie przechowywała poczty (0 bajtów), więc ponowiona rejestracja może użyć tej samej nazwy; po zdarzeniu `konto_usuniete` rezerwacja zawsze obowiązuje.
   Jest to jedyny ślad po koncie; po upływie karencji zadanie `sync-accounts` usuwa wiersz rezerwacji, a adres wraca do puli. Blokada prawna (legal hold) wygrywa z usunięciem, ale tylko w zakresie skrzynki: zostaje skrzynka pod blokadą, reszta konta znika od razu, a Home powtarza zdarzenie (`409`), aż administrator zdejmie blokadę (ADR-0110).

## Konsekwencje

- Wpisy audytu i śladu dotyczące usuniętych adresów znikają także dla innych uczestników rozmów (ślad `message_trace` ma dwie strony); to zamierzona konsekwencja „wszystkich danych”.
- Usunięcie jest nieodwracalne i bez kopii (ADR-0034). Adres usuniętego konta zostaje jako odbiorca na listach dystrybucyjnych innych osób (członkowie list żyją w Stalwarcie bez indeksu po koncie); poczta na niego nie jest doręczana.
- Do sprawdzenia na etapie (nie uruchamiano): anulowanie wiadomości w kolejce (`x:QueuedMessage`) na Stalwarcie 0.16.24 oraz dzienniki procesów (poza bazą), które mogą zawierać adresy do czasu rotacji logów.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
