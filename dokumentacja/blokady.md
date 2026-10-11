# Rejestr blokad zewnętrznych

Elementy, które kod i dokumentacja Nexus Mail przygotowały, ale których wykonanie wymaga zasobu, zatwierdzenia albo decyzji spoza tego repozytorium.
Wpis znika po wykonaniu, razem z odwołaniem w dokumentacji.

| Blokada | Co wstrzymuje | Kto rozstrzyga | Gdzie opisane |
|---|---|---|---|
| Pakiet `clamav-milter` poza listą straży pakietów | antywirus poczty (EICAR) na hoście danaco-nexus | właściciel serwera (`sudo danaco-zatwierdz-pakiet clamav-milter`) | `infrastruktura/deploy/stos/README.md`, krok 1 |
| Porty 143, 995 i 4190 w zaporze (`ufw`) | IMAP 143, POP3S, ManageSieve po zastosowaniu planu | administrator hosta | `nexus/deploy/poczta/README.md` |
| Hasła aplikacji kont systemowych (`noreply@` i inne) | przełączenie katalogu tokenów poczty jako domyślnego | administrator hosta | ADR-0032, `stos/README.md`, krok 5 |
| Zakładanie skrzynek `@nexus.mail.pl` przez Nexus (PL-020) | etap końcowy planu hosta | właściciel (plan dokończenia Nexus 1.0) | ADR-0036 |
| Wpisy klientów `nexus-mail-*` i klucz aplikacji w Nexus Home produkcji | logowanie do poczty na produkcji | administrator Home | `stos/README.md`, „Wpisy w Nexus Home” |
| `backchannel_logout_uri` klientów w Home (nadawca wylogowania) | natychmiastowe unieważnienie sesji poczty | strumień bezpieczeństwa Home (PL-017) | ADR-0040 |
| Rekordy DNS: host, domeny, `_report._dmarc` dla domen klientów, PTR | dostarczalność i raporty DMARC | administrator DNS (`platforma/domeny/ustaw-dns.py`) | `dokumentacja/deployment.md` |
| Potwierdzenie na żywym serwerze: pola `SieveUserInterpreter`, `MtaOutboundThrottle` bez klucza, pięć uprawnień legal hold | limity Sieve, limit rozgrzewania IP, ochrona przed usunięciem | administrator hosta (`plan.py sprawdz --schemat`, próby) | ADR-0003, ADR-0036, ADR-0037 |
| Testy integracyjne i E2E nie były uruchamiane w pracy nad kodem | potwierdzenie działania na Stalwarcie i Home | bramka wydania (`zbuduj.sh nexus-mail`) | ADR-0038 |
| Limit na urządzenie (MS-052) w Account Center | część wymagań konta | strumień klientów (`aplikacja/apps/account-center`) | `dokumentacja/prd.md` |
| Znak towarowy nazwy asystenta (badanie EUIPO, UPRP) | publiczny start | właściciel | ADR-0012 |
| Budowy Windows i macOS desktopu na runnerach natywnych | wydania desktopu | właściciel (zasób) | ADR-0005 |
| Testy konektora na żywych kontach Gmail, Microsoft 365 | weryfikacja kont zewnętrznych | właściciel (konta testowe) | ADR-0010 |
| Brak kopii zapasowych produkcji | odtwarzanie danych po awarii | właściciel (decyzja z 11.10.2026) | ADR-0034 |
