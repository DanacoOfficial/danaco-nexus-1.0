<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0012-immediate-deletion-accounts.md -->
<!-- Responsibility:   Documents 0012-immediate-deletion-accounts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0012: Natychmiastowe usunięcie konta bez okresu karencji

- Status: przyjęta w kodzie 12.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `konta.usun_konto`, `konta.usun_konto_klienta`, `DELETE /api/account`, `poczta/zdarzenia_kont.konto_usuniete`

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Po podaniu hasła i słowa potwierdzenia konto i wszystkie jego dane w Home znikają w jednej transakcji: sesje, tokeny OIDC, zgody, drugi składnik, dziennik bezpieczeństwa, czynności administratora, oczekujące wiadomości, saldo i ruchy kredytów | usunięcie natychmiast, bez karencji |
| 2 | W tej samej transakcji powstają zdarzenia: `konto_usuniete` dla Nexusa i Mail (ADR-0011) oraz wpis kolejki Sync (`/internal/accounts/{sub}/delete`); aplikacje usuwają wszystkie dane konta, także wpisy własnego dziennika audytowego | usunięcie natychmiast, bez karencji |
| 3 | Odnawiany plan nie wstrzymuje już usunięcia: Home kończy subskrypcję w Stripe natychmiast (`DELETE /v1/subscriptions/{id}`, bez ostatniej faktury i zwrotu) przed usunięciem konta; gdy Stripe nie odpowie, konto zostaje (502) | Stripe nie pobierze opłaty za nieistniejące konto |
| 4 | Subskrypcja i faktury ze Stripe zostają w bazie rozliczeń (obowiązek przechowywania dokumentów księgowych; zdarzenia Stripe wymagają wiersza), bez powiązania z kontem użytkownika | przepisy podatkowe |
| 5 | Wiadomość o usunięciu wychodzi na adres kontaktowy konta; konto w domenie kont bez adresu kontaktowego traci skrzynkę razem z kontem, więc wiadomości nie kolejkujemy | skrzynka znika |
| 6 | Skrzynka pod blokadą prawną zostaje do zdjęcia blokady: Mail usuwa resztę konta, zostawia tylko skrzynkę i odpowiada na `konto_usuniete` 409 `legal-hold`, a Home i tak usuwa konto u siebie od razu i ponawia zdarzenie raz na dobę (409 nie jest odmową trwałą), aż po zdjęciu blokady Mail je potwierdzi | blokada prawna wygrywa z usunięciem konta |

## Konsekwencje

- Zniesiony zostaje komunikat „Konto ma odnawiany plan” i status 409 przy usuwaniu.
- Kopie zapasowe bazy zawierają dane do czasu ich rotacji (tekst blogowy o usuwaniu z kopii — decyzja otwarta w planie).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
