<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0078-catalog-keys-openpgp.md -->
<!-- Responsibility:   Documents 0078-catalog-keys-openpgp.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0078: Katalog kluczy OpenPGP (Web Key Directory) w płaszczyźnie sterowania

- Status: przyjęta
- Data: 2026-10-11
- Uzupełnia: ADR-0011 (E2E: OpenPGP z Autocrypt i WKD)
- Dotyczy: `serwer/apps/control-plane/src/wkd/`, migracja `0014_wkd_keys`, rekord `openpgpkey` w `serwer/packages/dns-zone/src/records.ts`

## Kontekst

ADR-0011 przewiduje publikację kluczy publicznych przez płaszczyznę sterowania pod `openpgpkey.<domena>`, lecz rekord DNS został usunięty, bo
nic nie obsługiwało katalogu. Klient zakłada klucz i potrzebuje miejsca, z którego znajdą go nadawcy.

## Rozważone warianty

| Kryterium | Metoda bezpośrednia (domena główna) | Metoda zaawansowana (`openpgpkey.<domena>`) | Autocrypt bez katalogu |
|---|---|---|---|
| Nie dotyka strony domeny klienta | nie | tak | tak |
| Obsługa przez nazwę usługi domeny (jak MTA-STS) | nie | tak (CNAME i certyfikat na żądanie) | nie dotyczy |
| Odnajdywanie klucza przed pierwszą wiadomością | tak | tak | nie |

## Decyzja

Metoda zaawansowana. Osoba publikuje binarny klucz publiczny swojego adresu: `PUT /v1/me/openpgp-keys/{adres}` z ciałem `{ "key": "<base64>" }`
(`GET` listuje, `DELETE` wycofuje); adres musi być adresem skrzynki osoby, a pierwszy oktet musi być nagłówkiem pakietu klucza publicznego
(tekst ASCII z pancerzem jest odrzucany). Katalog serwuje publicznie `GET /.well-known/openpgpkey/{domena}/hu/{skrót}` i `/policy` (pusta polityka) na
hoście `openpgpkey.<domena>` zweryfikowanej domeny; nazwa pliku to z-base-32 z SHA-1 małych liter części lokalnej. Rekord `openpgpkey` (CNAME na
host webowy) wraca do stref domen, a serwer Caddy wydaje dla niego certyfikat na żądanie po potwierdzeniu płaszczyzny sterowania (`/internal/tls-ask`).

Katalog jest treścią publiczną czytaną także z przeglądarki (webmail szuka kluczy rozmówców): każda odpowiedź pod `/.well-known/openpgpkey/*`, także 404, ma nagłówek
   `Access-Control-Allow-Origin: *`; zwykłe `GET` bez własnych nagłówków nie wymaga odpowiedzi na `OPTIONS`, więc jej nie ma. Nagłówek ustawia oprogramowanie pośredniczące
   aplikacji (`bootstrap.ts`), a nie trasa, żeby obejmował też odpowiedzi błędów.

## Konsekwencje

- Płaszczyzna sterowania przechowuje tylko klucze publiczne (tabela `wkd_keys`); usunięcie konta w Home usuwa klucze zadaniem `sync-accounts`.
- Generowanie klucza, Autocrypt i szyfrowanie po stronie klienta pozostają w zakresie klientów (ADR-0011).
- Wymaga wpisu `openpgpkey.<domena>` w strefie DNS (`GET /v1/domains/{domena}/dns`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
