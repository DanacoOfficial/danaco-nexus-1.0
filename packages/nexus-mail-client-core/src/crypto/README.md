<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-client-core/src/crypto/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Szyfrowanie wiadomości w klientach

## Cel

Szyfrowanie i podpisywanie wiadomości po stronie klienta, na życzenie osoby (decyzja 54, ADR-0082): OpenPGP i S/MIME, klucze własne i rozmówców, ochrona klucza prywatnego na urządzeniu, wyszukiwanie w odszyfrowanych wiadomościach. Klucz prywatny nie opuszcza urządzenia (ADR-0096, ADR-0097, ADR-0098).

## Kto korzysta

Moduły `client-core` (redaktor, czytnik, ustawienia) oraz aplikacje desktop i mobile przez eksporty pakietu; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `types.ts` | typy wspólne: protokół, podsumowanie klucza, raport podpisu, `CryptoError` | zespół (git) | tak |
| `pgp.ts` | OpenPGP: tworzenie i zmiana hasła klucza, szyfrowanie, podpis, odczyt (openpgp.js ładowany leniwie) | zespół (git) | tak |
| `packet-list.ts` | `concat` listy pakietów openpgp.js zwraca `PacketList` także w Hermes (React Native bez `Symbol.species`); bez tego odczyt każdej wiadomości na telefonie kończył się błędem | zespół (git) | tak |
| `smime.ts` | S/MIME: certyfikaty, odczyt pliku `.p12`, WebCrypto | zespół (git) | tak |
| `vault.ts` | pieczętowanie klucza prywatnego hasłem i kluczem urządzenia z magazynu kluczy systemu (ADR-0097) | zespół (git) | tak |
| `keyring.ts` | `KeyRing`: klucze własne i rozmówców jednej skrzynki na urządzeniu | zespół (git) | tak |
| `directory.ts` | klucze rozmówców z nagłówków Autocrypt i katalogów WKD, publikacja własnego klucza w katalogu kluczy (ADR-0078, ADR-0098) | zespół (git) | tak |
| `service.ts` | `CryptoService`: stan kluczy, wybór klucza adresata, tworzenie, import i kopia klucza | zespół (git) | tak |
| `mime.ts` | pomocnicze funkcje MIME: nagłówki, kodowanie, składanie części | zespół (git) | tak |
| `protect.ts` | `protectWithPgp`, `protectWithSmime`: złożenie wiadomości chronionej | zespół (git) | tak |
| `compose.ts` | ochrona wiadomości w redaktorze (`sessionProtector`) | zespół (git) | tak |
| `open.ts` | `openProtectedMessage`, `openInlinePgp`: otwarcie wiadomości zaszyfrowanej i raport podpisu | zespół (git) | tak |
| `read.ts` | odszyfrowanie wiadomości otwartej w czytniku i widok wyniku | zespół (git) | tak |
| `search.ts` | indeks tekstu odszyfrowanych wiadomości na urządzeniu (ADR-0096) | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Kluczy ani haseł do kluczy nie umieszcza się w repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
