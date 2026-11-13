# Rekordy DNS domen platformy

## Cel

Rekordy DNS domen `danaco-nexus.pl` i `nexus.mail.pl` w strefach OVH oraz skrypt, który je ustawia idempotentnie.

## Kto korzysta

Konto `danaco-official` (zmiany DNS; każdy krok najpierw z `--sprawdz`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | danaco-official | tak |
| `danaco-nexus.pl.json` | rekordy strefy `danaco-nexus.pl`: witryna, aplikacja, poczta (etapy `w3a`, `w3b`, `w5`), CAA i egzekwowanie poczty (etapy `z58a`, `z58b`, `z58c`) | danaco-official | tak |
| `nexus.mail.pl.json` | rekordy strefy `nexus.mail.pl` (adresy e-mail użytkowników) | danaco-official | tak |
| `ustaw-dns.py` | ustawia rekordy z plików JSON w strefach OVH (opis i opcje: nagłówek skryptu) | danaco-official | tak |
| `EGZEKWOWANIE-POCZTY.md` | stan rekordów poczty i harmonogram CAA, DMARC oraz MTA-STS | danaco-official | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
