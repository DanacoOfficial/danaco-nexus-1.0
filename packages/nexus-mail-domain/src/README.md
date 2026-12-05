<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-domain/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod modelu domenowego

## Cel

Kod pakietu `@nexus-mail/domain`: czyste funkcje i typy poczty. Moduły kalendarza leżą w podkatalogu `calendar/`.

## Kto korzysta

Programiści i agenci Nexus Mail. Wejściem pakietu jest `index.ts`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `index.ts` | eksporty pakietu | zespół (git) | tak |
| `authentication.ts` | wynik uwierzytelnienia nadawcy z nagłówków (RFC 8601: SPF, DKIM, DMARC) i ostrzeżenie o podszywaniu | zespół (git) | tak |
| `brand-footer.ts` | `brandFooterHtml`: stopka Nexus Mail (znak 52 px i wiersz podpisu) do podpisu lub szablonu | zespół (git) | tak |
| `bodies.ts` | tekst i HTML wiadomości z części treści, zamiana tekstu na HTML | zespół (git) | tak |
| `categories.ts` | kategorie z kolorem jako słowa kluczowe wiadomości | zespół (git) | tak |
| `compose.ts` | lista adresów, temat odpowiedzi i przekazania, szkice odpowiedzi | zespół (git) | tak |
| `contacts.ts` | vCard (3.0 i 4.0), CSV, wyszukiwanie duplikatów kontaktów | zespół (git) | tak |
| `editor-html.ts` | oczyszczanie HTML pisanej wiadomości, obrazy w treści, podpis, cytat odpowiedzi | zespół (git) | tak |
| `follow-up.ts` | słowa kluczowe przypięcia, terminu do załatwienia i odłożenia | zespół (git) | tak |
| `html.ts` | oczyszczanie HTML odebranej wiadomości (ADR-0020) i dokument ramki czytnika | zespół (git) | tak |
| `image-marker.ts` | znacznik zdalnego obrazu pobieranego przez serwer | zespół (git) | tak |
| `notes.ts` | tekst, fragment, sortowanie i filtry notatek, powiązania z wiadomością i wydarzeniem | zespół (git) | tak |
| `protection.ts` | ochrona treści wiadomości (szyfrowanie, podpis) rozpoznana z nagłówków i części MIME | zespół (git) | tak |
| `registration.ts` | `registrationUrl`: adres rejestracji konta Nexus Home z powrotem do żądania logowania (ADR-0108) | zespół (git) | tak |
| `search.ts` | składnia wyszukiwania (`from:`, `to:`, `subject:`, `has:attachment`, `is:unread`, `label:`, `newer_than:` i inne) | zespół (git) | tak |
| `shortcuts.ts` | działania klawiatury, skróty domyślne i własne, konflikty | zespół (git) | tak |
| `sieve.ts` | reguły wiadomości i skrypt Sieve (RFC 5228) | zespół (git) | tak |
| `templates.ts` | wartości szablonu (`{{nazwa}}`) w tekście i HTML | zespół (git) | tak |
| `calendar/` | kalendarz; opis w [calendar/README.md](calendar/README.md) | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
