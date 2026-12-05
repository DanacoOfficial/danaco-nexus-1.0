<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_accounts/mail/templates/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# szablony

## Cel

Szablony wiadomości systemowych kont w dwóch postaciach (HTML i tekst) oraz wykaz wiadomości z tematami i zmiennymi. Wykaz `wiadomosci.json` jest jedynym źródłem listy wiadomości: każda wiadomość ma jeden szablon HTML i jeden tekstowy, a zmienne użyte w szablonach muszą należeć do wykazu.

## Kto korzysta

Moduł `mail/messages.py` (wczytanie wykazu i render Jinja2), proces roboczy wysyłki, testy `services/nexus-api/tests/test_mail.py`. Opis wiadomości i wyzwalaczy: `docs/architecture/nexus/poczta-systemowa.md`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `wiadomosci.json` | wykaz wiadomości: kod, temat, zmienne | zespół (git) | tak |
| `_layout.html` | wspólny układ wiadomości HTML (nagłówek, stopka, obrazy z `strona/brand/e-mail/v1/`) | zespół (git) | tak |
| `_macros.html`, `_macros.txt` | wspólne makra wiadomości: powitanie, akapit, przycisk, odsyłacz, pola ze szczegółami, ramka | zespół (git) | tak |
| `<kod>.html`, `<kod>.txt` | po jednej parze na wiadomość z wykazu `wiadomosci.json` (na przykład `potwierdzenie-adresu`, `reset-hasla`, `konto-usuniete`, `zmiana-dokumentow`) | zespół (git) | tak |

## Sprzątanie

Nowa wiadomość to wpis w `wiadomosci.json` i para szablonów; usunięcie wiadomości usuwa wpis i oba pliki razem (`git rm`). Szablony nie zawierają sekretów ani danych osobowych poza zmiennymi podstawianymi przy wysyłce.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
