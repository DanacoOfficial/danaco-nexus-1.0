# ADR-0033: Antyspam: ustawienia domyślne Stalwarta, greylisting wyłączony

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/packages/stalwart-plan` (`SpamSettings`), `serwer/stalwart/environments/host-production.json`

## Kontekst

Serwer poczty ma odrzucać spam i nie gubić poczty prawdziwej. Stalwart 0.16.24 ma filtr oparty na regułach, klasyfikatorze Bayesa i listach
DNSBL oraz opcjonalny greylisting. Zlecenie wymaga udokumentowanej decyzji o tych mechanizmach (zlecenie, F14).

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
- Antywirus (ClamAV przez milter) jest osobnym mechanizmem; na hoście wymaga zatwierdzenia pakietu `clamav-milter` przez właściciela.

## Dopisek z 11.10.2026 (A2): stan Bayesa i DNSBL, greylisting, ARC

- **Bayes i DNSBL** działają na ustawieniach domyślnych Stalwarta. Plan nie ustawia ich jawnie, a repozytorium nie ma testu, który potwierdzałby
  uczenie klasyfikatora ani odpytywanie list; potwierdzenie na żywym serwerze jest wpisem w `dokumentacja/blokady.md`.
- **Greylisting wyłączony** jest wariantem wykonawców uzasadnionym powyżej, a nie decyzją właściciela. Zlecenie (F4) wymienia greylisting; odstępstwo
  wymaga potwierdzenia właściciela (ścieżka „analiza, tabela, wybór, ADR” z rozdz. 11 zlecenia). Przy zmianie decyzji wystarczy
  `SPAM_GREYLIST_MINUTES` (pole `greylistFor` w `SP/plan.ts`).
- **ARC**: plan włącza tylko weryfikację łańcucha (`SenderAuth.arcVerify`). Pieczętowania ARC wiadomości przekazywanych (listy, przekierowania Sieve) nie
  skonfigurowano: nazwy obiektów pieczętowania w schemacie Stalwarta 0.16.24 nie zostały potwierdzone na serwerze (wpis w `dokumentacja/blokady.md`),
  a wpisanie niepotwierdzonego obiektu mogłoby odrzucić cały plan przy nakładaniu. Do czasu potwierdzenia Nexus Mail nie pieczętuje ARC.
