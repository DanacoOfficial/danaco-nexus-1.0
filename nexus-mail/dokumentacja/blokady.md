# Nexus Mail — Rejestr blokad zewnętrznych

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Rejestr blokad zewnętrznych |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper · właściciel |
| **Przeznaczenie** | Wykazuje elementy przygotowane w Nexus Mail, których wykonanie wymaga zasobu, zatwierdzenia albo decyzji spoza tego repozytorium. |
| **Zakres** | blokady zewnętrzne, kto je rozstrzyga i gdzie są opisane |
| **Poza zakresem** | decyzje podjęte — [Rejestr decyzji](adr/README.md); stan wdrożenia — [Wdrożenie](deployment.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Wdrożenie](deployment.md) · [Runbook operacyjny](operations.md) · [Bezpieczeństwo](bezpieczenstwo/README.md) · [Rejestr decyzji](adr/README.md) |
| **Źródła normatywne** | [Rejestr decyzji](adr/README.md) · [Stos etapu](../infrastruktura/deploy/stos/README.md) |
| **Zasada nadrzędna** | Wpis znika po wykonaniu, razem z odwołaniem w dokumentacji. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wykaz blokad](#2-wykaz-blokad)

---

## 1. Przeznaczenie

Elementy, które kod i dokumentacja Nexus Mail przygotowały, ale których wykonanie wymaga zasobu, zatwierdzenia albo decyzji spoza tego repozytorium.
Wpis znika po wykonaniu, razem z odwołaniem w dokumentacji.

---

## 2. Wykaz blokad

| Blokada | Co wstrzymuje | Kto rozstrzyga | Gdzie opisane |
|---|---|---|---|
| Pakiet `clamav-milter` poza listą straży pakietów | antywirus poczty (EICAR) na hoście danaco-nexus | właściciel serwera (`sudo danaco-zatwierdz-pakiet clamav-milter`) | `infrastruktura/deploy/stos/README.md`, krok „Decyzje przed pracą” |
| Porty 143, 995 i 4190 w zaporze (`ufw`) | IMAP 143, POP3S, ManageSieve po zastosowaniu planu | administrator hosta | `nexus/deploy/poczta/README.md` |
| Hasła aplikacji kont systemowych (`noreply@` i inne) | przełączenie katalogu tokenów poczty jako domyślnego | administrator hosta | ADR-0032, `stos/README.md`, krok „Hasła aplikacji kont systemowych” |
| Wpisy klientów `nexus-mail-*` i klucz aplikacji w Nexus Home produkcji | logowanie do poczty na produkcji | administrator Home | `stos/README.md`, „Wpisy w Nexus Home” |
| `backchannel_logout_uri` klientów w Home (nadawca wylogowania) | natychmiastowe unieważnienie sesji poczty | administrator Home | ADR-0040 |
| Rekordy DNS: host, domeny, `_report._dmarc` dla domen klientów, PTR | dostarczalność i raporty DMARC | administrator DNS (`platforma/domeny/ustaw-dns.py`) | `dokumentacja/deployment.md` |
| Próby na żywym serwerze po pierwszym nałożeniu planu: pętla Sieve (limity `SieveUserInterpreter`), wysyłka ponad pułap rozgrzewania (`MtaOutboundThrottle` bez klucza), usunięcie skrzynki pod blokadą prawną (pięć wycofanych uprawnień); nazwy i typy zgadzają się ze schematem wydania | limity Sieve, limit rozgrzewania IP, ochrona przed usunięciem | administrator hosta (próby na przedsionku) | ADR-0003, ADR-0036, ADR-0037, ADR-0111 |
| Kontrola planu hosta wobec `/api/schema` działającego serwera (`zastosuj.sh --sprawdz`, klucz API konta `administrator`) po poprawce kontroli `plan.py` w repozytorium Nexusa (pole `nullable` typu `objectId`); odpytywanie list DNSBL (zestaw serwerów przychodzi z regułami `spam-filter`); ustawienia domyślne progów blokad po nieudanych logowaniach i uczenia klasyfikatora zostają (nazwy, typy i wartości zgodne ze schematem wydania 0.16.24, ADR-0111; Nexus Mail nie pieczętuje ARC, bo schemat nie ma obiektu pieczętowania) | pewność, że plan nałoży się na host bez odrzucenia, skuteczność filtra spamu | administrator hosta | ADR-0033, ADR-0111 |
| Pieczętowanie ARC wiadomości przekazywanych (listy dystrybucyjne, przekierowania Sieve): schemat Stalwarta 0.16.24 i 0.16.26 ma tylko weryfikację (`SenderAuth.arcVerify`) | część wymagania o ARC (pieczętowanie) | wydanie serwera poczty z pieczętowaniem ARC; aktualizację serwera decyduje administrator hosta (ADR-0001) | ADR-0033, ADR-0111 |
| DNSSEC strefy `danaco-nexus.pl` i resolver walidujący | publikacja rekordu DANE (TLSA) i weryfikacja DANE przy wysyłce | administrator DNS (OVH) | `serwer/packages/dns-zone/src/records.ts`, `dokumentacja/badania/standards.md` |
| Sekrety `home_service_token` i `home_event_secret` po stronie Nexus Home (te same wartości co w etapie Mail) oraz wdrożenie wywołań Home: trasa skrzynki przy rejestracji i zdarzenia konta | skrzynka osobista powstaje przy rejestracji konta, usunięcie konta kasuje dane Mail natychmiast | administrator Home i platformy | ADR-0100, ADR-0102 |
| Pierwsze nałożenie planu Stalwarta z `reconcile` na `MtaInboundThrottle` i anulowanie kolejki wychodzącej na żywym serwerze (nie sprawdzone) | usunięcie dawnych progów wysyłki z serwerów zakładanych wcześniej; usunięcie wiadomości kont w kolejce | administrator hosta (próba na przedsionku) | ADR-0101, ADR-0102 |
| Znak towarowy nazwy asystenta (badanie EUIPO, UPRP) | publiczny start | właściciel | ADR-0012 |
| Budowy Windows, macOS i iOS na natywnych maszynach | wydania desktopu i iOS; nie ma GitHub Actions ani wykonawców CI (decyzja właściciela z 12.10.2026 o wydaniach bez GitHub Actions), więc każda budowa wymaga maszyny podłączonej do lokalnej kontroli wydań | właściciel (zasób) | ADR-0005, ADR-0038 |
| Testy adapterów na żywych kontach Gmail, Microsoft 365, Exchange i IMAP | weryfikacja kont zewnętrznych (testy kontraktowe działają na odpowiedziach w kształcie dokumentacji dostawców) | właściciel (konta testowe) | ADR-0070 |
| Aplikacja OAuth Google (identyfikator i sekret klienta, ekran zgody, zakres `gmail.modify` wymaga weryfikacji CASA) | konta Gmail w webmailu; bez niej kreator pokazuje „logowanie przez dostawcę nie zostało skonfigurowane”, a `oauth/start` odpowiada 503 `provider-not-configured` | właściciel (konsola Google Cloud); `GOOGLE_OAUTH_CLIENT_ID` w `<etap>.env`, sekret w `google_oauth_client_secret`, adres powrotu `https://<host poczty>/auth/external/callback` | ADR-0070, `compose.external-accounts.yaml` |
| Aplikacja Entra ID (identyfikator, sekret, delegowane `Mail.ReadWrite`, `Mail.Send`, `User.Read`, `offline_access`) | konta Microsoft 365 i Outlook.com | właściciel (Azure); `MICROSOFT_OAUTH_CLIENT_ID`, `microsoft_oauth_client_secret`, dzierżawa `MICROSOFT_OAUTH_TENANT` (domyślnie `common`) | ADR-0070 |
| Klucz nadrzędny poświadczeń kont zewnętrznych (`connector_kek`: 32 bajty base64, np. `openssl rand -base64 32`) | włączenie kont zewnętrznych w etapie; bez pliku funkcja jest wyłączona | administrator etapu (wraz z tworzeniem sekretów etapu) | ADR-0070, `infrastruktura/deploy/stos/README.md` |
| Zakres `nexus.assistant` dozwolony dla klientów `nexus-mail-web`, `nexus-mail-desktop` i `nexus-mail-mobile` w Nexus Home (stała `HOME_SCOPE` w `aplikacja/packages/bff` żąda go przy każdym logowaniu webmaila, Account Center i panelu, więc klient bez tego zakresu nie zaloguje użytkownika; zmiana w Home, poza tym repozytorium) oraz odbiorca tokenu (`aud` jako lista `nexus-mail`, `nexus-api` albo druga wymiana z `resource=nexus-api`) | Asystent Nexus przez asystenta Nexusa (ADR-0073); usługa asystenta startuje z etapem (`NEXUS_API_URL` w `<etap>.env`), a bez tego zakresu odpowiada 403 `assistant-sign-in-required` | administrator Home (klienci, zakresy), sesja Nexusa (przyjęcie tokenu `nexus-api` od klienta Mail) | ADR-0071, ADR-0073 |
| Poświadczenia brokera powiadomień push: konto usługi projektu Firebase (`fcm_service_account`) i klucz `.p8` Apple z identyfikatorami klucza i zespołu (`apns_key`, `PUSH_APNS_KEY_ID`, `PUSH_APNS_TEAM_ID`) | wysyłka powiadomień do Androida i iOS; bez nich rejestracja urządzenia zwraca 503 `push-not-configured`, a dziennik ma wpis `push-disabled` | właściciel (Firebase, Apple Developer); pliki w sekretach etapu, `compose.push.yaml` | ADR-0074, `infrastruktura/deploy/stos/README.md` |
| Sprawdzenie JMAP push na żywym Stalwarcie (dostawa `PushVerification` i `StateChange` pod publiczny adres `/v1/push/receive/…`) oraz wysyłki do FCM i APNs z prawdziwymi poświadczeniami | działanie powiadomień od końca do końca | administrator hosta po dostarczeniu poświadczeń | ADR-0074 |
| Claim `sid` w tokenach dostępu Home i `backchannel_logout_session_supported` klientów `nexus-mail-*` | wylogowanie jednej sesji (token z samym `sid`); bez `sid` w tokenie działa wylogowanie konta (`sub`) | administrator Home | ADR-0040 |
| Klucz podpisu aktualizacji desktopu (`updater-klucz`, `updater-haslo`), manifest `latest.json` z pakietami w katalogu `data/desktop-releases` etapu i przekazanie `/desktop-releases/*` przez produkcyjny serwer Caddy (`platforma/caddy`) do płaszczyzny sterowania; sama trasa jest w płaszczyźnie sterowania (ADR-0079) | automatyczne aktualizacje desktopu; aplikacja wyłącza sprawdzanie, gdy adres zwraca 404 albo build nie ma klucza, i pokazuje to w ustawieniach (Ogólne, „Aktualizacje”) | zespół wydań (manifest i serwer Caddy), właściciel (klucz podpisu) | ADR-0079, `aplikacja/apps/desktop/README.md`, `aplikacja/apps/desktop/src/updates.ts` |
| Sprawdzenie na urządzeniu: `react-native-quick-crypto` jako WebCrypto Hermesa dla pieczętowania kluczy, S/MIME i kopii lokalnej telefonu (ADR-0097, ADR-0099), obecność `ReadableStream` i `TextDecoder` w Hermesie dla `openpgp.js` oraz hasła plików `.p12` (kodowanie hasła w PKCS#12 i starsze szyfry RC2 nie są obsłużone) oraz odczytu starych wpisów tokenów w `expo-secure-store` po zmianie poziomu dostępności | szyfrowanie wiadomości i kopii lokalnej w telefonie; kod napisany i sprawdzony tylko typami | przebieg na urządzeniach (emulator Androida, iPhone) w kontroli wydania | ADR-0097, ADR-0099 |
| Sprawdzenie na urządzeniu: okno źródła wiadomości, druk przez `expo-print`, przesył załączników fragmentami i przypomnienia zaplanowane w systemie na telefonie (ADR-0120, ADR-0121) | pewność działania w czytniku i oknie wiadomości na telefonie; kod sprawdzony tylko typami | przebieg na urządzeniach (emulator Androida, iPhone) w kontroli wydania | ADR-0120 |
| Wykaz licencji składników przy wydaniu aplikacji (openpgp.js na LGPL-3.0-or-later, pkijs i asn1js na BSD-3-Clause) z adresami źródeł | spełnienie warunków LGPL przy dystrybucji aplikacji | kontrola wydań | ADR-0096 |

---

*Koniec dokumentu. Rejestr blokad zewnętrznych — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
