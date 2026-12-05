<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0032-one-address-and-server-mail-host.md -->
<!-- Responsibility:   Documents 0032-one-address-and-server-mail-host.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0032: Jeden adres poczty i serwer poczty serwera produkcyjnego

- Status: przyjęta
- Data: 2026-10-07
- Uzupełnia: ADR-0021 (uwierzytelnianie klientów web), ADR-0026 (wdrożenie Compose), ADR-0031 (konta Nexus Home)

## Kontekst

Właściciel (07.10.2026): poczta jak w Gmailu — konto Nexus Home jest kontem poczty, wszystko pod jednym
adresem w domenie głównej (`poczta.danaco-nexus.pl`), bez osobnych stron „kont” i „skrzynek”. Serwerem poczty
Nexus Mail na serwerze produkcyjnym jest działający Stalwart 0.16.24 (`danaco-poczta`, domeny danaco-nexus.pl
i nexus.mail.pl, plan w `nexus/deploy/poczta`) — drugiego serwera poczty nie ma.

Próba na odizolowanym Stalwarcie 0.16.24 (07.10.2026, osobna przestrzeń sieci, atrapa wystawcy tokenów):

| Ustawienie | Hasło konta | Hasło aplikacji | Token poczty (Bearer) | Klucz API |
|---|---|---|---|---|
| katalog OIDC tylko przy domenie | działa | — | nie działa | — |
| katalog OIDC także domyślny (`Authentication.directoryId`) | nie działa (wszystkie domeny) | działa | działa | działa |

Ponowne nałożenie planu z polem `credentials` kont usuwa hasła aplikacji tych kont.

## Decyzja

1. **Jeden adres.** Webmail w korzeniu `PUBLIC_HOST`, ustawienia poczty (dawne Account Center) pod `/ustawienia`,
   portal administratora pod `/admin` (`basePath` Next.js, `apps/*/src/base-path.ts`). Każda aplikacja ma własne
   ciasteczka (`cookieNames` w `@nexus-mail/bff`), bo `__Host-` obejmują cały host. Konto bez skrzynki trafia
   z webmaila od razu do wyboru adresu; webmail ma odnośnik „Ustawienia poczty”.
2. **Serwer poczty hosta.** Na serwerze produkcyjnym stos Nexus Mail działa bez własnego Stalwarta, inicjalizatora,
   milteru i Caddy (`compose.host-mail.yaml`); usługi słuchają na 127.0.0.1 w sieci hosta, PostgreSQL i Valkey
   w sieci wewnętrznej z portami na 127.0.0.1. Serwer Caddy Nexus 1.0 kieruje `/jmap*`, `/.well-known/jmap`, `/dav/*`
   do Stalwarta hosta, `/v1/me/mail-token` do płaszczyzny sterowania, `/ustawienia*` i `/admin*` do aplikacji.
3. **Katalog tokenów poczty domyślnym katalogiem Stalwarta hosta.** Konta Home logują się tokenami poczty
   (ADR-0031). Konta systemowe (`noreply@`, `postmaster@`, `abuse@`, `dmarc@`, `tlsrpt@`, `support@`,
   `administrator@`, skrzynki testowe) używają haseł aplikacji, założonych ich dotychczasowymi hasłami przed
   przełączeniem katalogu; płaszczyzna sterowania i skrypty administracyjne — klucza API.
4. **Plan końcowy serwera poczty bez haseł kont.** Plan końcowy `nexus/deploy/poczta` (po przełączeniu katalogu) nie ustawia `credentials` kont,
   żeby kolejne `zastosuj.sh` nie kasowały haseł aplikacji. Przed przełączeniem katalogu obowiązuje etap pierwszy planu (konta systemowe
   z haseł w plikach, bez katalogu tokenów), zobacz ADR-0036.

## Konsekwencje

- Zwykłe hasła kont przestają działać po przełączeniu; programy pocztowe kont systemowych logują się hasłem
  aplikacji (pliki sekretów konsumentów, na przykład `poczta-systemowa.json` Nexusa, przechodzą na hasła aplikacji).
- Nowe konto systemowe dostaje hasło aplikacji przez API (klucz administratora), nie z planu.
- Instalacje z własnym Stalwartem (ADR-0026) działają bez zmian; `compose.host-mail.yaml` dotyczy tylko hosta
  ze współdzielonym serwerem poczty.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
