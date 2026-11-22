<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# CAA oraz egzekwowanie DMARC i MTA-STS

Rekordy są gotowe w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/domeny/danaco-nexus.pl.json` (etapy `z58a`, `z58b`, `z58c`).
Zmiany w DNS wykonuje skrypt `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/domeny/ustaw-dns.py`, każdy krok najpierw z `--sprawdz`. Poświadczenia OVH: `/etc/danaco/secrets/api/ovh.env`.

## Stan bieżący (dig @1.1.1.1)

| Rekord | Wartość |
|---|---|
| `CAA danaco-nexus.pl` | brak (etap `z58a` niewykonany) |
| `_dmarc.danaco-nexus.pl` | `v=DMARC1; p=none; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s` |
| `_mta-sts.danaco-nexus.pl` | `v=STSv1; id=20260928000000`; polityka `mode: testing`, `max_age: 604800` |
| `_smtp._tls.danaco-nexus.pl` | `v=TLSRPTv1; rua=mailto:tlsrpt@danaco-nexus.pl` |
| `MX nexus.mail.pl` | `mail.danaco-nexus.pl`; `_dmarc.nexus.mail.pl` z `rua`, `mta-sts.` i `autoconfig.` wskazują serwer poczty |

## Harmonogram danaco-nexus.pl

| Krok | Kiedy | Polecenie | Sprawdzenie |
|---|---|---|---|
| z58a — CAA | od razu | `platforma/domeny/ustaw-dns.py --strefa danaco-nexus.pl --strefa nexus.mail.pl --etap z58a --sprawdz`, potem bez `--sprawdz` | `dig CAA danaco-nexus.pl` i `dig CAA nexus.mail.pl` → po 4 rekordy; `testssl.sh` bez `DNS_CAArecord`; `enforcement-check.sh --oczekuj z58a` → kod 0 |
| obserwacja | 2–4 tygodnie | raporty zbiorcze DMARC (`dmarc@`) i TLS-RPT (`tlsrpt@`): czy każdy nadawca w imieniu domeny przechodzi SPF/DKIM z wyrównaniem; czy nadawcy zdalni nie zgłaszają błędów TLS | lista nadawców w raportach = serwer poczty (5.39.69.152) i nic więcej |
| z58b — kwarantanna, MTA-STS enforce | po obserwacji | w `deploy/poczta/www/mta-sts/.well-known/mta-sts.txt` `mode: testing` → `mode: enforce`, `sudo deploy/poczta/instaluj.sh` (pliki statyczne), potem `ustaw-dns.py --strefa danaco-nexus.pl --strefa nexus.mail.pl --etap z58b` (nowe `id` — kolejność: najpierw plik, potem DNS; plik polityki jest jeden dla obu domen, więc obie zmieniają się jednym krokiem) | `curl https://mta-sts.danaco-nexus.pl/.well-known/mta-sts.txt` → `mode: enforce`; `dig TXT _dmarc.<domena>` → `p=quarantine`; `enforcement-check.sh --oczekuj z58b` → kod 0 |
| z58c — odrzucanie | 2 tygodnie po z58b, po raportach | `ustaw-dns.py --strefa danaco-nexus.pl --strefa nexus.mail.pl --etap z58c` | `dig TXT _dmarc.<domena>` → `p=reject`; `enforcement-check.sh --oczekuj z58c` → kod 0 |

**Bramka przed każdym krokiem (PL-027).** `platforma/domeny/enforcement-check.sh --oczekuj <poprzedni etap>` (tylko odczyt:
`dig` i `curl`) musi zakończyć się kodem 0 dla obu domen, a raporty zbiorcze DMARC (`dmarc@`) i TLS-RPT (`tlsrpt@`) z całego
okresu obserwacji muszą być przeczytane: każdy nadawca w imieniu domeny przechodzi SPF lub DKIM z wyrównaniem, żaden zdalny
serwer nie zgłasza błędów TLS. Bez raportów z `nexus.mail.pl` (adres `rua=mailto:dmarc@nexus.mail.pl`) nie przechodzi się do z58b:
najpierw sprawdzić, że skrzynka istnieje i przyjmuje raporty. Stan z 11.10.2026 (odczyt): oba CAA puste, DMARC `p=none`
w obu domenach, MTA-STS `mode: testing` z `id=20260928000000`; nic z z58a–c nie jest wykonane i ten commit niczego w DNS nie zmienia.

**Ryzyka egzekwowania.** `p=reject` odrzuca pocztę każdego nadawcy spoza SPF/DKIM domeny (zapomniany system wysyłkowy, formularz
na stronie, przekazywanie bez ARC), a `mode: enforce` odrzuca dostarczenie do hosta, którego certyfikat nie pasuje do wpisu `mx:`
(zmiana nazwy hosta poczty wymaga najpierw nowej polityki i odczekania `max_age`). Dlatego kroki idą pojedynczo, z obserwacją.

Cofnięcie: poprzedni etap (`--etap w5` przywraca `p=none` i poprzednie `id`; plik polityki z powrotem `mode: testing` i nowe `id`).
CAA usuwa się ręcznie w panelu OVH (skrypt nie kasuje rekordów spoza zakresu etapu).

**CAA a zapasowy wystawca.** Caddy z adresem e-mail w opcjach globalnych przy awarii Let's Encrypt bierze certyfikat
od ZeroSSL (CA Sectigo) — zapisuje go w innym katalogu magazynu (dlatego `danaco-mail-cert` kopiuje certyfikat poczty z dowolnego
katalogu wystawcy). CAA tylko z `letsencrypt.org` zablokuje ten zapas; stąd wpis `sectigo.com` —
do potwierdzenia przez Danaco Official. Bez zapasu: usunąć rekord `sectigo.com` z pliku strefy przed z58a.
