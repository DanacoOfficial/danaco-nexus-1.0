<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0001-server-mail-stalwart.md -->
<!-- Responsibility:   Documents 0001-server-mail-stalwart.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0001. Serwer pocztowy: Stalwart 0.16.24, NestJS jako płaszczyzna sterowania

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |
| **Dotyczy** | `nexus-mail-server`, `nexus-mail-infra` |

## Kontekst

Nexus Mail wymaga SMTP (25/587/465), IMAP4rev2, POP3, JMAP (RFC 8620, 8621, 8887), CalDAV, CardDAV,
Sieve, DKIM/SPF/DMARC/ARC, MTA-STS, TLS-RPT, DANE, antyspamu, antywirusa, kolejek z FUTURERELEASE,
limitów, quota i ACL (RFC 4314). Pisanie protokołów od zera jest wykluczone (ryzyko bezpieczeństwa
i zgodności). Na serwerze produkcyjnym działa już produkcyjnie Stalwart 0.16.24 (jednostka
`danaco-mail-server`) z deklaratywnym planem konfiguracji — zespół zna jego API zarządzania.

## Rozważone warianty

| Kryterium | Stalwart 0.16.24 | Postfix + Dovecot + Rspamd + ClamAV (+ Radicale) |
|---|---|---|
| JMAP Mail / WebSocket push | tak (RFC 8621, 8887) | brak — wymagany trzeci serwer (na przykład Cyrus) albo własne proxy |
| JMAP Calendars / Contacts / FileNode | tak (draft-ietf-jmap-calendars, RFC 9610, filenode) | brak |
| CalDAV / CardDAV | wbudowane, RFC 6638 scheduling | osobny serwer (Radicale/SOGo), osobne konta |
| Sieve, ManageSieve, vacation | tak, wszystkie zarejestrowane rozszerzenia | Pigeonhole — tak |
| DKIM (rotacja), SPF, DMARC, ARC, MTA-STS, TLS-RPT, DANE | wbudowane | Rspamd + Postfix (DANE), MTA-STS przez dodatkowy demon |
| Antyspam | wbudowany (reguły, Bayes, DNSBL, greylisting, reputacja, pułapki) | Rspamd — dojrzały |
| Antywirus | przez milter (`x:MtaMilter`) prowadzi do `clamav-milter` | `clamav-milter` / Rspamd `antivirus` |
| API zarządzania | JMAP `x:*` (konta, domeny, DKIM, listy, limity), SCIM 2 | brak — SQL w tabelach + przeładowania |
| Uwierzytelnianie zewnętrzne | katalog OIDC per domena (JWT/JWKS), hasła aplikacji, OAUTHBEARER | Dovecot `oauth2` passdb |
| Procesy do utrzymania | 1 | 4–6 |
| Dojrzałość, baza wiedzy | młodszy (2023+), wydania co tydzień | 20+ lat, ogromna baza wiedzy |
| Licencja | AGPL-3.0-only lub SEL (komercyjna) | IPL/EPL, MIT, Apache, GPL |

Licencja Stalwarta: rdzeń AGPL-3.0-only. Funkcje oznaczone w schemacie wydania jako Enterprise
(`x:Tenant`, `x:Trace`, `x:TracingStore`, `x:MetricsStore`, `x:Alert`, `x:ArchivedItem`,
`x:MaskedEmail`, `x:AiModel`, `x:SpamLlm`) wymagają licencji SEL. Nexus Mail uruchamia Stalwarta
jako **niezmodyfikowany, odrębny program** komunikujący się przez protokoły sieciowe i API —
kod Nexus Mail nie jest utworem zależnym, a obowiązek z §13 AGPL dotyczy tylko modyfikacji samego
Stalwarta. Nie modyfikujemy go; w dokumentacji wdrożenia wskazujemy źródło używanej wersji.

## Decyzja

Stalwart 0.16.24 (wersja przypięta, suma SHA-256 jak w produkcji). Funkcje Enterprise nie są
używane: śledzenie wiadomości (message trace), wielodzierżawność organizacji i archiwizacja
realizuje płaszczyzna sterowania NestJS na podstawie webhooków Stalwarta (`x:WebHook`) i własnej
bazy (ADR-0019). Antywirus: ClamAV (`clamd` + `clamav-milter`) podpięty obiektem `x:MtaMilter`.
Płaszczyzna sterowania (`serwer/apps/control-plane`, NestJS) zarządza Stalwartem
wyłącznie przez API JMAP `x:*` i deklaratywny plan NDJSON (`stalwart-cli apply`).

## Konsekwencje

- Jeden proces pocztowy: mniejsza powierzchnia konfiguracji, ale awaria procesu gasi wszystkie
  protokoły — kompensuje to nadzór systemd/Kubernetes, kontrole zdrowia i plan DR (ADR-0016, faza infrastruktury).
- Aktualizacje Stalwarta tylko świadomą decyzją po lekturze `UPGRADING` (konfiguracja zmienia się
  między wydaniami pobocznymi); testy integracyjne fazy serwera poczty są kontrolą aktualizacji.
- Zależność od SEL w przyszłości (na przykład wielodzierżawność natywna) to decyzja zakupowa, nie techniczna.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
