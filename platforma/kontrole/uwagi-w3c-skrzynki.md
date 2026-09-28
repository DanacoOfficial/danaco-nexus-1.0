# Uwagi porcji w3c-skrzynki — wpisy do scalenia przez koordynatora

Moduł skrzynek użytkowników (`backend/nexus/skrzynki/`) jest wyłączony, dopóki proces nie zna
adresu API zarządzania Stalwarta i klucza API. Na starym serwerze nic się nie zmienia: bez
`NEXUS_SKRZYNKI_*` trasy `/api/poczta/skrzynki` odpowiadają „niedostępne”, sekcja w interfejsie
się nie pokazuje, a praca okresowa w procesie roboczym kończy się od razu.

## 1. Zmienne środowiska (tylko `produkcja.env` na ns341156)

| Zmienna | Wartość | Uwagi |
|---|---|---|
| `NEXUS_SKRZYNKI_STALWART_URL` | `http://127.0.0.1:8080` | API zarządzania, tylko pętla zwrotna (Załącznik C) |
| `NEXUS_SKRZYNKI_STALWART_KLUCZ_PLIK` | `/danaco/nexus/aplikacja/produkcja/konfiguracja/stalwart-klucz` | plik `0600 danaco-nexus:danaco-nexus`, jedna linia z kluczem; plik ma pierwszeństwo przed `NEXUS_SKRZYNKI_STALWART_KLUCZ` |
| `NEXUS_SKRZYNKI_KONTA` | puste do G5; potem wykaz kont testowych (adresy albo identyfikatory, po przecinku); `*` przy otwarciu dla wszystkich | bramka zakładania, niezależna od planu |
| `NEXUS_SKRZYNKI_SERWER_POCZTY` | `mail.danaco-nexus.pl` (domyślnie) | nazwa z certyfikatu — `nexus.mail` sprawdza ją przy IMAP/SMTP |
| `NEXUS_SKRZYNKI_DOMENA` | `nexus.mail.pl` (domyślnie) | |

Pozostałe mają wartości domyślne z planu: `KARENCJA_DNI=30`, `ZAPAS_EKSPORTU_DNI=7`,
`LISTA_NOWYCH=nowe-skrzynki`, `NOWE_GODZIN=72`, `HASLA_APLIKACJI=5`, `UZGODNIENIE_CO_GODZIN=24`.

**Przedsionek nie dostaje tych zmiennych.** Jego proces roboczy uzgadniałby własną bazę z tym samym
Stalwartem (przeładowania list, skrzynki „zakladana”).

## 2. Jednostki systemd

- Nowy timer **nie jest potrzebny**: uzgodnienie biegnie w `danaco-nexus-worker.service`
  (co 5 minut zlecone eksporty, raz na `UZGODNIENIE_CO_GODZIN` pełne uzgodnienie). Plan usługi
  poczty (rozdz. 4.2) przewidywał `danaco-nexus-skrzynki.timer` — zastąpiony pętlą procesu roboczego.
- Uzgodnienie zakłada **jeden** proces roboczy produkcji. Przy kilku procesach ten sam eksport
  mógłby pójść dwa razy — wtedy dopisać blokadę doradczą PostgreSQL w `PracaSkrzynek.krok`.
- Blokada zakładania skrzynek jednego konta (`uslugi._blokady`) działa w obrębie jednego procesu
  API. Przy kilku procesach `uvicorn` dwa równoległe żądania mogłyby przekroczyć liczbę skrzynek
  planu o jedną (adres i tak jest unikalny w bazie) — wtedy nadmiar wstrzyma uzgodnienie.
- `danaco-nexus-worker.service` i `danaco-nexus-api.service` muszą mieć dostęp do
  `127.0.0.1:8080` (HTTP, API Stalwarta) i do `mail.danaco-nexus.pl:993` (IMAP: eksport,
  wiadomość powitalna). Jeśli szablony W2 dostaną `IPAddressDeny=`/`RestrictAddressFamilies=`,
  zostawić pętlę zwrotną i adres publiczny serwera.
- Odczyt pliku klucza: `ReadOnlyPaths=` albo zwykłe prawa właściciela `danaco-nexus`.

## 3. Konfiguracja Stalwarta (plan `deploy/poczta/konfiguracja.ndjson`, W3a)

1. **Klucz API dla Nexusa** z uprawnieniami do obiektów `x:Account` (get, query, set — create,
   update, destroy), `x:Domain` (get, query), `x:MemoryLookupKey` (get, query, set) i `x:Action`
   (set: `ReloadLookupStores`). Nic więcej — bez ustawień serwera, DKIM, nasłuchów.
2. **Lista w pamięci `nowe-skrzynki`** (magazyn wyszukiwania typu pamięć; klucze to pełne adresy
   skrzynek, tak jak `authenticated_as`).
3. **Limit nowych skrzynek**: osobny `MtaInboundThrottle` z
   `match: key_exists('nowe-skrzynki', authenticated_as)`, 30 wiadomości na 1 dobę (Załącznik C).
4. **Domena `nexus.mail.pl`** musi istnieć przed pierwszym założeniem (klient szuka jej przez
   `x:Domain/query`; brak domeny = odmowa 503).
5. Skrzynki systemowe (`postmaster@`, `abuse@`, `dmarc@`, `tlsrpt@` w `nexus.mail.pl`) zakłada
   wdrożenie — te nazwy i każda z członem `nexus`/`danaco` są zastrzeżone po stronie Nexusa.

## 4. Do sprawdzenia na ns341156 po W3a, przed otwarciem (G5)

Klient powstał na podstawie dokumentacji Stalwarta 0.16 bez działającego serwera. Pełny wykaz
niepotwierdzonych elementów jest w docstringu `backend/nexus/skrzynki/klient.py`; najważniejsze:

- `x:Account.name` to część przed `@`, logowanie IMAP/SMTP pełnym adresem;
- wstrzymanie (`permissions: Merge` z `disabledPermissions`) — `emailReceive` wyłączone daje 5xx
  przy `RCPT TO`, a skrzynka dalej loguje się i czyta przez IMAP (eksport po wstrzymaniu);
- `x:AppPassword/set` wywołane Basic-iem samego konta zwraca `secret` w `created`;
- `authenticated_as` w wyrażeniu limitu to pełny adres (klucz listy `nowe-skrzynki`).

Próba: konto testowe w `NEXUS_SKRZYNKI_KONTA`, założenie skrzynki z interfejsu, odczyt w module
Poczta, hasło aplikacji w Thunderbirdzie, wstrzymanie (`status=anulowana` w bazie przedsionka
nie wystarczy — użyć konta testowego produkcji), eksport, usunięcie; potem przegląd dziennika
`uzgodnienie skrzynek` w logach procesu roboczego.

## 5. Nie w tej porcji

- zawiadomienia o wstrzymaniu i terminie skasowania (po 7, 21 i 29 dniach) na adres kontaktowy
  konta — wymagają poczty portalu przez własny serwer (W3c pkt 1);
- szybka ścieżka z webhooka Stripe (`_subskrypcja_zmieniona`/`_usunieta`) — dziś wystarcza
  uzgodnienie dobowe, bo Nexus nie ma własnego webhooka na wspólnym koncie Stripe;
- rozdział regulaminu i polityki prywatności o poczcie (W3c pkt 5).
