# ADR-0012: Natychmiastowe usunięcie konta bez okresu karencji

- Status: przyjęta w kodzie 12.10.2026 (decyzja 35); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `konta.usun_konto`, `konta.usun_konto_klienta`, `DELETE /api/konto`, `poczta/zdarzenia_kont.konto_usuniete`

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Po podaniu hasła i słowa potwierdzenia konto i wszystkie jego dane w Home znikają w jednej transakcji: sesje, tokeny OIDC, zgody, drugi składnik, dziennik bezpieczeństwa, czynności administratora, oczekujące wiadomości, saldo i ruchy kredytów | decyzja 35 |
| 2 | W tej samej transakcji powstają zdarzenia: `konto_usuniete` dla Nexusa i Mail (ADR-0011) oraz wpis kolejki Sync (`/wewnetrzne/konta/{sub}/usun`); aplikacje usuwają wszystkie dane konta, także wpisy własnego dziennika audytowego | decyzja 35 |
| 3 | Odnawiany plan nie wstrzymuje już usunięcia: Home kończy subskrypcję w Stripe natychmiast (`DELETE /v1/subscriptions/{id}`, bez ostatniej faktury i zwrotu) przed usunięciem konta; gdy Stripe nie odpowie, konto zostaje (502) | Stripe nie pobierze opłaty za nieistniejące konto |
| 4 | Subskrypcja i faktury ze Stripe zostają w bazie rozliczeń (obowiązek przechowywania dokumentów księgowych; zdarzenia Stripe wymagają wiersza), bez powiązania z kontem użytkownika | przepisy podatkowe |
| 5 | Wiadomość o usunięciu wychodzi na adres kontaktowy konta; konto w domenie kont bez adresu kontaktowego traci skrzynkę razem z kontem, więc wiadomości nie kolejkujemy | skrzynka znika |

## Konsekwencje

- Zniesiony zostaje komunikat „Konto ma odnawiany plan” i status 409 przy usuwaniu.
- Kopie zapasowe bazy zawierają dane do czasu ich rotacji (tekst blogowy o usuwaniu z kopii — decyzja otwarta w planie).
