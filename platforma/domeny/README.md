<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Rekordy DNS domen platformy

## Cel

Rekordy DNS domen `danaco-nexus.pl` i `nexus.mail.pl` w strefach OVH oraz skrypt, który je ustawia idempotentnie.

## Kto korzysta

Konto `danaco-official` (zmiany DNS; każdy krok najpierw z `--sprawdz`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | danaco-official | tak |
| `danaco-nexus.pl.json` | rekordy strefy `danaco-nexus.pl`: witryna, aplikacja, poczta (etapy `w3a`, `w3b`, `w5`), rekordy odkrywania klientów poczty (etap `odkrywanie`: SRV `pop3s`, `jmap`, `caldavs`, `carddavs`, `autodiscover`, CNAME `autodiscover` i `openpgpkey`, po zastosowaniu planu hosta), CAA i egzekwowanie poczty (etapy `z58a`, `z58b`, `z58c`) | danaco-official | tak |
| `nexus.mail.pl.json` | rekordy strefy `nexus.mail.pl` (adresy e-mail użytkowników; te same etapy poczty, odkrywania i egzekwowania) | danaco-official | tak |
| `ustaw-dns.py` | ustawia rekordy z plików JSON w strefach OVH (opis i opcje: nagłówek skryptu) | danaco-official | tak |
| `EGZEKWOWANIE-POCZTY.md` | stan rekordów poczty i harmonogram CAA, DMARC oraz MTA-STS | danaco-official | tak |
| `enforcement-check.sh` | kontrola odczytowa CAA, DMARC i MTA-STS obu domen przed każdym etapem egzekwowania (`--oczekuj ETAP`; `dig`, `curl`, bez zmian w DNS) | danaco-official | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
