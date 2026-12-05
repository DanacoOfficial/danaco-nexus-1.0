<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0033-antyspam.md -->
<!-- Responsibility:   Documents 0033-antyspam.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0033: Antyspam: ustawienia domyślne Stalwarta, greylisting wyłączony

- Status: przyjęta (wyłączenie greylistingu to decyzja właściciela z 12.10.2026)
- Data: 2026-10-11
- Dotyczy: `serwer/packages/stalwart-plan` (`SpamSettings`), `serwer/stalwart/environments/host-production.json`

## Kontekst

Serwer poczty ma odrzucać spam i nie gubić poczty prawdziwej. Stalwart 0.16.24 ma filtr oparty na regułach, klasyfikatorze Bayesa i listach
DNSBL oraz opcjonalny greylisting. Zlecenie wymaga udokumentowanej decyzji o tych mechanizmach (zlecenie, faza bezpieczeństwa).

## Rozważone warianty

| Kryterium | Greylisting włączony | Greylisting wyłączony, filtr domyślny Stalwarta | Własne reguły i własne listy |
|---|---|---|---|
| Spam odcięty przed treścią | część botów nie ponawia | nie | zależnie od reguł |
| Opóźnienie pierwszej wiadomości od nowego nadawcy | kilka minut (kod 4xx) | brak | brak |
| Ryzyko utraty poczty prawdziwej | niskie, ale opóźnia kody weryfikacyjne i resetowanie haseł | brak dodatkowego | wysokie przy błędnej regule |
| Utrzymanie | strojenie czasu | brak | stałe |

## Decyzja

Greylisting jest wyłączony (`SPAM_GREYLIST_MINUTES=0`, wartość domyślna w planie). Klasyfikator Bayesa i listy DNSBL zostają przy ustawieniach
domyślnych Stalwarta; plan nie dodaje własnych reguł punktowych. Powód: wiadomości z kodami weryfikacyjnymi i resetem hasła z Nexus Home muszą
dochodzić bez opóźnienia, a ochronę przed spamem dają uwierzytelnianie nadawców (SPF, DKIM, DMARC, ARC), limity wysyłki i filtr domyślny.

## Konsekwencje

- Zmiana czasu greylistingu to zmiana zmiennej i ponowne nałożenie planu.
- Skuteczność filtra trzeba ocenić na ruchu produkcyjnym (kwarantanna w portalu, ADR-0029); wynik oceny może uzasadnić własne reguły.
- Antywirus (ClamAV przez milter) jest osobnym mechanizmem. Decyzja właściciela z 15.11.2026: `clamav-milter` włączony
  najpierw na stagingu, potem w planie hosta; przy niedostępnym antywirusie poczta przechodzi (fail-open: `MtaMilter.tempFailOnError:
  false`, `OnFail Accept` w `clamav-milter.conf`), a zdarzenia `milter.*` trafiają do śladu wiadomości (webhook) i alarmu
  (`AntivirusDown` w `infrastruktura/compose/observability/alerts.yml`; na hoście sonda `danaco-poczta-sondy --stan`).

## Dopisek z 11.10.2026: stan Bayesa i DNSBL, greylisting, ARC

- **Klasyfikator spamu i DNSBL** działają na ustawieniach domyślnych Stalwarta. Plan nie ustawia ich jawnie. Schemat wydania 0.16.24 potwierdza, że klasyfikator jest włączony
  (model FTRL z haszowaniem cech), uczy się z książki adresowej, odpowiedzi i pułapek i trenuje co 12 godzin po zebraniu co najmniej 100 próbek każdego rodzaju (ADR-0111).
  Odpytywanie list DNSBL zależy od zestawu serwerów z reguł `spam-filter` v3.0.2 i jest do potwierdzenia na żywym serwerze (`docs/architecture/nexus/blokady.md`); repozytorium nie ma testu,
  który to sprawdza.
- **Greylisting wyłączony** to decyzja właściciela z 12.10.2026, uzasadniona powyżej, mimo że zlecenie (faza serwera poczty) go wymienia. Przy zmianie decyzji wystarczy
  `SPAM_GREYLIST_MINUTES` (pole `greylistFor` w `SP/plan.ts`).
- **ARC**: plan włącza tylko weryfikację łańcucha (`SenderAuth.arcVerify`). Schemat Stalwarta 0.16.24 nie ma obiektu pieczętowania ARC, więc Nexus Mail nie pieczętuje
  wiadomości przekazywanych (listy, przekierowania Sieve); potwierdzono to na schemacie wydania (ADR-0111). Pieczętowanie wymagałoby nowszego wydania serwera.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
