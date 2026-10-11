# ADR-0033: Antyspam: ustawienia domyślne Stalwarta, greylisting wyłączony

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/packages/stalwart-plan` (`SpamSettings`), `serwer/stalwart/environments/host-production.json`

## Kontekst

Serwer poczty ma odrzucać spam i nie gubić poczty prawdziwej. Stalwart 0.16.24 ma filtr oparty na regułach, klasyfikatorze Bayesa i listach
DNSBL oraz opcjonalny greylisting. Zlecenie wymaga udokumentowanej decyzji o tych mechanizmach (MS-021).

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
