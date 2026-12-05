<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0100-mailbox-personal-creates-home.md -->
<!-- Responsibility:   Documents 0100-mailbox-personal-creates-home.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0100: Skrzynkę osobistą zakłada Nexus Home

- Status: przyjęta (decyzje właściciela z 12.10.2026: konto zaczyna się w Nexus Home, skrzynki nie zakłada się osobno)
- Data: 2026-10-12
- Dotyczy: `serwer/apps/control-plane/src/service-accounts/`, `mailboxes/mailboxes.service.ts` (`createForAccount`), `service-auth.ts` (`HomeServiceGuard`), `config.ts` (`HOME_SERVICE_TOKENS`, `PERSONAL_MAIL_DOMAIN`), `infrastruktura/` (sekret `home_service_token`)
- Zmienia: ADR-0022 (samoobsługowe zakładanie skrzynek) w części zakładania skrzynki osobistej; uzupełnia ADR-0031

## Kontekst

Decyzja właściciela z 12.10.2026: konto zaczyna się w Nexus Home, przy rejestracji powstaje konto Nexus z adresem `*@nexus.mail.pl`, które jest jednocześnie kontem
użytkownika, skrzynką e-mail i kontem przeglądarki Nexus One. Rejestracja z aplikacji Nexus Mail to ta sama rejestracja w Home, a skrzynki
nie zakłada się osobno (ani w Account Center, ani w aplikacji Nexus). Przed zmianą osoba zakładała skrzynkę w Account Center (`POST /v1/me/mailboxes`,
ADR-0022) z captchą (ADR-0094), limitem na osobę, na urządzenie i na adres sieciowy.

## Rozważone warianty

| Kryterium | Home woła trasę usługową Mail (wybrany) | Mail zakłada skrzynkę przy pierwszym logowaniu | Home zakłada konto na Stalwarcie bezpośrednio |
|---|---|---|---|
| Adres istnieje, zanim Home zapisze konto | tak (Home woła przed zapisem) | nie | tak |
| Reguły nazw i rejestr adresów w jednym miejscu | tak, w Mail | tak | nie, drugi rejestr (stan sprzed decyzji w Nexusie) |
| Powtórzenie wywołania po błędzie | idempotentne po `sub` | niepotrzebne | trzeba budować osobno |
| Klucz do Stalwarta poza Mail | nie | nie | tak |

## Decyzja

1. Trasa usługowa `POST /v1/service/accounts/{sub}/mailbox`, token `Authorization: Bearer` z listy `HOME_SERVICE_TOKENS` (plik sekretu `home_service_token`,
   osobny od tokenów administracyjnych i od tokenu proxy rezerwacji). Trasa nie jest wystawiana przez serwer Caddy; Home woła ją po pętli zwrotnej.
2. Ciało: `{ "nazwa": "<login>", "nazwa_wyswietlana": "<opcjonalnie>" }` (3–40 znaków, reguły `address-policy.ts`). Adres to zawsze `<nazwa>@PERSONAL_MAIL_DOMAIN`
   (domyślnie `nexus.mail.pl`); login konta Home jest tą samą nazwą.
3. Odpowiedź: `201 { id, adres, sub }` po założeniu, `200` z tym samym ciałem, gdy konto ma już skrzynkę o tej nazwie. Błędy (RFC 9457, `type` kończy się slugiem):
   `409 konto_ma_skrzynke` (konto ma skrzynkę o innej nazwie), `409 adres_zajety` (adres zajęty, zastrzeżony, w karencji po usunięciu, nazwa roli), `422 nazwa_niezgodna`
   (długość, znaki, kropki), `400` (ciało lub `sub`), `401` (zły token), `429` (limit żądań trasy, 600 na minutę), `502/503` (serwer poczty nie odpowiada; Home nie zakłada konta).
4. Idempotencja jest per konto i seryjna: równoległe powtórzenie czeka na pierwsze wywołanie i dostaje `200`, więc nie powstają dwie skrzynki. Skrzynka powstaje bez limitu miejsca
   zależnego od planu i bez wpisu na listę nowych kont (ADR-0101). Pierwsza skrzynka konta zostaje adresem logowania do poczty (ADR-0022, ADR-0031).
5. Samoobsługowe zakładanie skrzynki osobistej jest wyłączone: `POST /v1/me/mailboxes` usunięte (ADR-0104). Zostają: lista skrzynek osoby (`GET /v1/me/mailboxes`),
   aliasy (`PUT /v1/me/mailboxes/{id}/aliases`), eksport. Skrzynki współdzielone i skrzynki organizacji zakłada administrator (`POST /v1/mailboxes`, `…/shared`) bez zmian.
6. Nazwy zastrzeżone (`postmaster`, `abuse`, nazwy łudząco podobne) Home musi odrzucać przy rejestracji tą samą polityką; Mail odpowiada 409, więc konto nie powstanie.

## Konsekwencje

- Kontrakt dla Home: `umowy/skrzynki` (operacja `zalozSkrzynkeKonta`); Home zapisuje konto dopiero po 200/201.
- Bez wywołania Home konto Home nie ma skrzynki, a `POST /v1/me/mail-token` odpowiada tak jak dotąd dla konta bez skrzynki (brak adresu).
- Sekret `home_service_token` musi mieć tę samą wartość po stronie Home; do czasu jego wdrożenia wydanie etapu zatrzymuje kontrola sekretów (`aplikacja.sh`).
- Zmiana nazwy loginu w Home nie zmienia adresu skrzynki (aliasy ustawia osoba w Account Center); wywołanie z inną nazwą daje `konto_ma_skrzynke`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
