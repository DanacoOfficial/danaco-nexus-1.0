<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0070-accounts-external-in-plane-control.md -->
<!-- Responsibility:   Documents 0070-accounts-external-in-plane-control.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0070: Konta zewnętrzne obsługuje serwer, w tym webmail

- Status: przyjęta
- Data: 2026-10-11
- Zastępuje: ADR-0023 (konta zewnętrzne tylko w klientach natywnych) — unieważniona
- Zmienia: ADR-0010 (usługa `connector` jako osobna aplikacja; reszta decyzji obowiązuje)
- Dotyczy: `serwer/packages/mail-connectors`, `serwer/apps/control-plane` (moduł `external-accounts`),
  `aplikacja/apps/web`, `infrastruktura/compose`
- Faza: wielokontowość, decyzja bazowa 10 zlecenia

## Kontekst

Zlecenie wymaga Gmaila, Microsoft 365, Exchange on-premises i dowolnego IMAP/SMTP z autokonfiguracją, Unified Inbox
i szyfrowanych tokenów OAuth z odświeżaniem — także w webmailu. ADR-0010 (2026-09-29) rozstrzygał to usługą
serwerową `connector`; ADR-0023 (2026-09-30) przeciwnie: konta zewnętrzne wyłącznie w klientach natywnych, serwer
nie przechowuje cudzych poświadczeń. Obie decyzje stały obok siebie, usługi `connector` nie ma, a desktop i mobile
nie mają IMAP. Przeglądarka nie otworzy gniazda TCP, więc bez proxy webmail nie obsłuży żadnego konta
zewnętrznego.

Stan EWS (Microsoft Learn, „Deprecation of Exchange Web Services in Exchange Online”): w Exchange Online od 1.10.2026
domyślnie wyłączony, od 1.04.2027 trwale. EWS dotyczy więc wyłącznie Exchange Server on-premises.

## Rozważone warianty

| Kryterium | A. Tylko klienci natywni (ADR-0023) | B. Osobna usługa `connector` (ADR-0010) | C. Adaptery w pakiecie, moduł w płaszczyźnie sterowania |
|---|---|---|---|
| Webmail obsługuje konta zewnętrzne (wymóg zlecenia) | nie | tak | tak |
| Poświadczenia cudzych kont na serwerze | brak | tak, szyfrowane | tak, szyfrowane |
| Nowe uwierzytelnianie, baza, migracje, jednostka wdrożeniowa | brak | nowe (kopia wzorca control-plane) | brak: wspólne z `control-plane` |
| Powtórzony kod (token Home, RFC 9457, migracje, audyt) | brak | duży | brak |
| Wydzielenie procesu później | nie dotyczy | nie dotyczy | mechaniczne: adaptery są pakietem bez frameworka |
| Obciążenie połączeniami IMAP w procesie provisioningu | brak | rozdzielone | wspólne (połączenia otwiera żądanie i zamyka po odpowiedzi) |

## Decyzja

Wybrany wariant: adaptery w pakiecie i moduł w płaszczyźnie sterowania. ADR-0023 przestaje obowiązywać; ADR-0010 zostaje w części o adapterach, treści i tokenach, a miejsce
usługi zmienia się z osobnej aplikacji na moduł.

- `serwer/packages/mail-connectors` — biblioteka bez frameworka: adaptery `imap` (imapflow + nodemailer), `gmail`
  (Gmail API; zakres `gmail.modify` obejmuje czytanie, zmiany i wysyłkę), `microsoft` (Microsoft Graph:
  `Mail.ReadWrite`, `Mail.Send`, `offline_access`) i `ews` (Exchange Server on-premises, SOAP, Basic przez HTTPS),
  autokonfiguracja (Mozilla autoconfig na domenie klienta, baza dostawców Thunderbirda, SRV RFC 6186, wykrycie
  dostawcy po MX), OAuth 2.0 z PKCE i szyfrowanie kopertowe poświadczeń.
- Moduł `external-accounts` płaszczyzny sterowania: trasy `/v1/me/external-accounts` (token Home zakresu
  `nexus.mail`, właścicielem jest zawsze `sub` tokenu), tabele `external_accounts` i `external_oauth_requests`,
  zadanie czyszczące konta usuniętych kont Home (`sync-accounts`), wpisy audytu.
- Webmail woła moduł przez BFF (`/api/control/*` z listą dozwolonych tras, `x-requested-with`, token tylko po
  stronie serwera). Powrót z OAuth obsługuje `/auth/external/callback`: kod trafia do płaszczyzny sterowania, przeglądarka
  widzi tylko przekierowanie.
- Wspólna skrzynka: serwer łączy konta zewnętrzne w jednej odpowiedzi (`/unified`, kursor złożony z kursorów kont,
  strona każdego konta zwracana w całości, więc nic pobranego nie ginie), przeglądarka dokłada konta JMAP i sortuje.
  Akcje (przeczytana, flaga, archiwum, kosz) działają na wiadomościach obu rodzajów; wiadomość konta zewnętrznego
  jest pokazywana wyłącznie jako tekst, HTML dostawcy nie trafia do strony.
- Równoległe sesje kont: przeglądarka trzyma po jednej sesji JMAP na otwarte konto (`AccountSessions`), więc
  przełączenie nie rozłącza ani nie kasuje stanu; wylogowanie zamyka i czyści wszystkie.

### Poświadczenia i tokeny

- Szyfrowanie kopertowe AES-256-GCM: klucz danych na konto, opakowany kluczem nadrzędnym; oba poziomy związane z
  identyfikatorem konta, więc zaszyfrowana wartość przeniesiona do innego konta się nie otwiera. Klucz nadrzędny
  (`CONNECTOR_KEK`, kilka kluczy po przecinku: pierwszy szyfruje, wszystkie otwierają) pochodzi z pliku sekretu
  (`CONNECTOR_KEK_FILE`). Bez klucza funkcja jest wyłączona, a interfejs mówi to wprost.
- Odświeżanie tokenu dostępu 5 minut przed wygaśnięciem, jedno odświeżenie na wielu równoległych wywołujących;
  obrócony token odświeżający zapisuje się przed użyciem nowego dostępu. Odmowa `invalid_grant` ustawia stan
  `reauth_required` — kolejne wywołania kończą się od razu błędem 409 `external-account/auth`, a ustawienia kont
  oferują ponowne zalogowanie (OAuth) albo nowe hasło.
- Aplikacje OAuth Google i Entra ID są zasobami właściciela: `GOOGLE_OAUTH_CLIENT_ID`/`_SECRET`,
  `MICROSOFT_OAUTH_CLIENT_ID`/`_SECRET`/`_TENANT`. Brak aplikacji = dostawca niedostępny, kreator pokazuje
  czytelny komunikat, a trasa startu zwraca 503 `provider-not-configured`.

### Ochrona przed użyciem serwera jako narzędzia ataku

Adres serwera poczty wpisuje klient. Każde połączenie IMAP, SMTP i EWS oraz każde pobranie konfiguracji przechodzi przez
`resolvePublicHost`/`assertPublicHttpsUrl`: nazwa musi się rozwiązywać wyłącznie na adresy publiczne (odrzucane:
pętla zwrotna, prywatne, link-local, CGNAT, multicast, unique-local, IPv4 odwzorowane). IMAP i SMTP łączą się z
rozwiązanym adresem z nazwą w SNI (bez drugiego rozwiązywania). Szczątkowe ryzyko: pobrania HTTP (EWS, autokonfiguracja)
używają nazwy i rozwiązują ją ponownie przy połączeniu; ograniczają je HTTPS bez przekierowań, limity rozmiaru i
czasu oraz limit 20 wykryć na minutę na osobę. Połączenia nieszyfrowane nie są oferowane.

## Konsekwencje

- Serwer widzi treść kont zewnętrznych w pamięci w czasie żądania; nie zapisuje jej (w bazie są tylko ustawienia,
  zaszyfrowane poświadczenia i stan). RODO: przetwarzanie poczty spoza usługi — do opisu w polityce prywatności.
- Zmiana klucza nadrzędnego: dopisać nowy na początku listy, po `needsResealing` zaszyfrować wartości ponownie, stary
  usunąć z listy.
- Testy kontraktowe Gmaila, Graph i EWS działają na odpowiedziach w kształcie dokumentacji dostawców; testy na żywych
  kontach i weryfikacja aplikacji Google (CASA) oraz Entra ID — `docs/architecture/nexus/blokady.md`.
- NTLM i Kerberos dla EWS nie są obsługiwane (Basic przez HTTPS); serwery wymagające NTLM pozostają poza zakresem.
- Push (IMAP IDLE, `users.watch`, subskrypcje Graph) nie jest zaimplementowany: konta zewnętrzne odświeża się
  zapytaniem, co jest zgodne z żądaniem, nie z powiadomieniem.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
