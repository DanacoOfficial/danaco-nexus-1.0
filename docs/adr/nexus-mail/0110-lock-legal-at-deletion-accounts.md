<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0110-lock-legal-at-deletion-accounts.md -->
<!-- Responsibility:   Documents 0110-lock-legal-at-deletion-accounts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0110: Blokada prawna przy usunięciu konta — zostaje tylko skrzynka pod blokadą

- Status: przyjęta (decyzja właściciela z 12.10.2026: blokada prawna wygrywa z usunięciem konta, reszta danych znika od razu)
- Data: 2026-10-12
- Dotyczy: `serwer/apps/control-plane/src/mailboxes/account-purge.service.ts`, `account-sync.service.ts`, `service-accounts/service-accounts.controller.ts`, `database/store.ts` (`deleteExpiredReservations`)
- Zmienia: ADR-0102 (punkt o blokadzie prawnej: dotąd blokada wstrzymywała całe usunięcie)

## Kontekst

Właściciel rozstrzygnął, że blokada prawna wygrywa z usunięciem konta, ale tylko w zakresie skrzynki: konto Home i dane innych aplikacji są usuwane od razu,
skrzynka pod blokadą zostaje do jej zdjęcia przez administratora organizacji, a potem znika sama. Poprzednia wersja ADR-0102 odpowiadała na zdarzenie
`konto_usuniete` kodem 409 przed pierwszą zmianą, więc przy blokadzie na jednej skrzynce zostawały też konta zewnętrzne z poświadczeniami, klucze WKD, urządzenia
push, zgoda rezerwacji, grupy i domeny oraz pozostałe skrzynki konta. To było więcej, niż wymaga blokada, i sprzeczne z „usuwane od razu”.

## Rozważone warianty

| Kryterium | Wstrzymać całe usunięcie (stan sprzed zmiany) | Usunąć wszystko poza skrzynką pod blokadą (wybrany) | Usunąć także skrzynkę mimo blokady |
|---|---|---|---|
| Zgodność z decyzją właściciela | nie: dane zostają bez potrzeby | tak | nie: łamie blokadę |
| Poświadczenia kont zewnętrznych po usunięciu konta | zostają do zdjęcia blokady | usunięte od razu | usunięte |
| Poczta pod blokadą | zostaje | zostaje | znika |
| Samoczynne usunięcie po zdjęciu blokady | tak, przez ponowienie zdarzenia i zadanie `sync-accounts` | tak, tą samą drogą | nie dotyczy |

## Decyzja

1. `AccountPurgeService.purge` dzieli skrzynki konta na objęte blokadą i pozostałe. Pozostałe skrzynki, kolejka wychodząca ich adresów, konta zewnętrzne i niedokończone
   autoryzacje OAuth, zgoda rezerwacji, klucze WKD, grupy, własne domeny, urządzenia push, znacznik wylogowania, wiersz konta oraz wpisy audytu, śladu i dziennika
   bezpieczeństwa dotyczące usuwanych adresów są usuwane od razu. Skrzynka pod blokadą zachowuje pocztę, aliasy, wpisy śladu i audytu swoich adresów.
2. Wynik zawiera liczbę zatrzymanych skrzynek (`held`). Gdy jest większa od zera, trasy odpowiadają `409 legal-hold`: zdarzenie `konto_usuniete` (Home powtarza je po
   1, 10, 60 minutach, potem co godzinę) i `DELETE /v1/service/accounts/{sub}`. Powtórzenie nie zmienia już niczego, więc jest bezpieczne. Neutralny wpis `account.purge` powstaje, gdy nic nie zostaje albo usunięto skrzynkę lub wiadomość z kolejki;
   samo usunięcie kluczy WKD, urządzeń push, kont zewnętrznych, grup i domen przy zatrzymanej skrzynce wpisu nie tworzy, żeby powtórzenia zdarzenia nie zapełniały dziennika.
3. Zadanie `sync-accounts` dla konta nieznanego Home usuwa to, co wolno, liczy je jako `held` i zapisuje sprawdzenie, a po zdjęciu blokady usuwa skrzynkę
   w kolejnym przebiegu (co dobę na konto, wcześniej przy ponowieniu zdarzenia przez Home). Skrzynka pod blokadą pozostaje właścicielem swojego `sub`, więc zadanie ją znajduje.
4. Zadanie `sync-accounts` usuwa też rezerwacje adresów, których okres karencji minął (`released_addresses`). Wiersz zawiera tylko adres i datę, więc nie zostaje po nim ślad,
   a adres wraca do puli (karencja 365 dni).
5. Stalwart 0.16.24 nie przechowuje usuniętych kont w archiwum: `DataRetention.archiveDeletedAccountsFor` jest domyślnie puste, a archiwum to funkcja Enterprise (schemat wydania).
   Usunięcie konta na serwerze poczty idzie bez archiwum i jest nieodwracalne; samo kasowanie danych konta wykonuje serwer jako zadanie w tle zaraz po usunięciu
   (zadanie `DestroyAccount` w schemacie), a czyszczenie magazynu blobów według harmonogramu `DataRetention.blobCleanupSchedule` (domyślnie raz na dobę).

## Konsekwencje

- Dopóki blokada trwa, w bazie płaszczyzny sterowania zostają wiersz skrzynki, jej adres i aliasy oraz wpisy śladu i audytu tych adresów. Nie ma tam danych osoby innych niż te,
  które blokada ma zachować.
- Home powtarza zdarzenie do zdjęcia blokady (ADR-0102); administrator organizacji zdejmuje blokadę w portalu (`PUT /v1/mailboxes/{id}/legal-hold`).
- Test `service-accounts.test.ts` sprawdza usunięcie reszty, dwukrotne `409`, brak wpisu przy powtórzeniach, usunięcie po zdjęciu blokady i rezerwację adresu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
