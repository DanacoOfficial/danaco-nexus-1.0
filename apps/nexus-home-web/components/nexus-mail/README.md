<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/nexus-mail/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# nexus-mail

## Cel
Strona produktu Nexus Mail (`/nexus-mail`, `nexus-mail.html`): czym jest poczta z adresem `@nexus.mail.pl` i domenami własnymi, kalendarz, zadania, kontakty, notatki, asystent Nexus w poczcie, konta zewnętrzne (Gmail, Microsoft 365, IMAP), aplikacje, plany i pytania. Treści opisują stan kodu Nexus Mail (gałąź `integracja`); strona niczego o planach nie dopisuje. Znak produktu to „Wysyłka” w palecie „Głębia” (zatwierdzony znak; zasoby w `assets/nexus-mail/`, księga znaku w repozytorium nexus-mail): strona pokazuje logo poziome, ma ikony karty i obraz udostępniania Nexus Mail, a w obrębie `main` akcent turkusu Głębi (`#0B7378`, po najechaniu `#095B69`).

## Kto korzysta
Odwiedzający danaco-nexus.pl (z karty `#nexus-mail` strony głównej, ze stopki i z panelu konta) oraz wydanie strony (koordynator). Adres `poczta.` ma po uruchomieniu production wskazywać webmail, a nie tę stronę.

## Stan z konfiguracji
Wejście do poczty, zakładanie skrzynki i stan przeglądarki pochodzą z `GET /api/konto/aplikacje` (`DANACO_NEXUS_1_HOME_APPS_INPUTS`, kod `nexus-mail`), tak jak w sekcji „Aplikacje” panelu. Bez adresu https strona pokazuje „W przygotowaniu” i nie ma żadnego odsyłacza do webmaila. Z adresem pokazuje „Otwórz Nexus Mail” (adres wejścia) i „Załóż skrzynkę” (`/ustawienia` na tym samym hoście, ADR-0032 Nexus Mail). Aplikacje na komputer i telefon są „W przygotowaniu”, dopóki kod strony nie dostanie ich adresów.

## Dane planów
Tabela „Co daje plan” bierze nazwy, ceny netto, limit `skrzynki` oraz informację o asystencie z `GET /api/konto/platnosci/cennik`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `nexus-mail.js` | moduł strony: menu, stan konta, stan wejścia i tabela planów | ręcznie | tak |
| `nexus-mail.css` | reguły z przedrostkiem `nexus-mail-`; kolory i kroje wyłącznie ze zmiennych `css/page.css` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy (`kontener`, `sekcja`, `przycisk`, `stan`, `pytania`) pochodzą z `css/page.css`; komponent ich nie zmienia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
