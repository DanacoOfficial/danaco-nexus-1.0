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
| Testy adapterów na żywych kontach Gmail, Microsoft 365, Exchange i IMAP | weryfikacja kont zewnętrznych (testy kontraktowe działają na odpowiedziach w kształcie dokumentacji dostawców) | właściciel (konta testowe) | ADR-0070 |
| Aplikacja OAuth Google (identyfikator i sekret klienta, ekran zgody, zakres `gmail.modify` wymaga weryfikacji CASA) | konta Gmail w webmailu; bez niej kreator pokazuje „logowanie przez dostawcę nie zostało skonfigurowane”, a `oauth/start` odpowiada 503 `provider-not-configured` | właściciel (konsola Google Cloud); `GOOGLE_OAUTH_CLIENT_ID` w `<etap>.env`, sekret w `google_oauth_client_secret`, adres powrotu `https://<host poczty>/auth/external/callback` | ADR-0070, `compose.external-accounts.yaml` |
| Aplikacja Entra ID (identyfikator, sekret, delegowane `Mail.ReadWrite`, `Mail.Send`, `User.Read`, `offline_access`) | konta Microsoft 365 i Outlook.com | właściciel (Azure); `MICROSOFT_OAUTH_CLIENT_ID`, `microsoft_oauth_client_secret`, dzierżawa `MICROSOFT_OAUTH_TENANT` (domyślnie `common`) | ADR-0070 |
| Klucz nadrzędny poświadczeń kont zewnętrznych (`connector_kek`: 32 bajty base64, np. `openssl rand -base64 32`) | włączenie kont zewnętrznych w etapie; bez pliku funkcja jest wyłączona | administrator etapu (wraz z tworzeniem sekretów etapu) | ADR-0070, `infrastruktura/deploy/stos/README.md` |
| Zakres `nexus.assistant` dozwolony dla klientów `nexus-mail-web`, `nexus-mail-desktop` i `nexus-mail-mobile` w Nexus Home (stała `HOME_SCOPE` w `aplikacja/packages/bff` żąda go przy każdym logowaniu webmaila, Account Center i panelu, więc klient bez tego zakresu nie zaloguje użytkownika; zmiana w Home, poza tym repozytorium) oraz odbiorca tokenu (`aud` jako lista `nexus-mail`, `nexus-api` albo druga wymiana z `resource=nexus-api`) | Asystent Nexus przez asystenta Nexusa (ADR-0073); bez tego usługa odpowiada 403 `assistant-sign-in-required` | administrator Home (klienci, zakresy), sesja Nexusa (przyjęcie tokenu `nexus-api` od klienta Mail) | ADR-0071, ADR-0073 |
| Poświadczenia bramy powiadomień push (MK-086): konto usługi projektu Firebase (`fcm_service_account`) i klucz `.p8` Apple z identyfikatorami klucza i zespołu (`apns_key`, `PUSH_APNS_KEY_ID`, `PUSH_APNS_TEAM_ID`) | wysyłka powiadomień do Androida i iOS; bez nich rejestracja urządzenia zwraca 503 `push-not-configured`, a dziennik ma wpis `push-disabled` | właściciel (Firebase, Apple Developer); pliki w sekretach etapu, `compose.push.yaml` | ADR-0074, `infrastruktura/deploy/stos/README.md` |
| Sprawdzenie JMAP push na żywym Stalwarcie (dostawa `PushVerification` i `StateChange` pod publiczny adres `/v1/push/receive/…`) oraz wysyłki do FCM i APNs z prawdziwymi poświadczeniami | działanie powiadomień od końca do końca | administrator hosta po dostarczeniu poświadczeń | ADR-0074 |
| Claim `sid` w tokenach dostępu Home i `backchannel_logout_session_supported` klientów `nexus-mail-*` | wylogowanie jednej sesji (token z samym `sid`); bez `sid` w tokenie działa wylogowanie konta (`sub`) | strumień bezpieczeństwa Home (PL-017) | ADR-0040 |
| Brak kopii zapasowych produkcji | odtwarzanie danych po awarii | właściciel (decyzja z 11.10.2026) | ADR-0034 |
