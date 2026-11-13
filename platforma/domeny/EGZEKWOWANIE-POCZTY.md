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
| z58a — CAA | od razu | `platforma/domeny/ustaw-dns.py --etap z58a --sprawdz`, potem bez `--sprawdz` | `dig CAA danaco-nexus.pl` → 4 rekordy; `testssl.sh` bez `DNS_CAArecord` |
| obserwacja | 2–4 tygodnie | raporty zbiorcze DMARC (`dmarc@`) i TLS-RPT (`tlsrpt@`): czy każdy nadawca w imieniu domeny przechodzi SPF/DKIM z wyrównaniem; czy nadawcy zdalni nie zgłaszają błędów TLS | lista nadawców w raportach = serwer poczty (5.39.69.152) i nic więcej |
| z58b — kwarantanna, MTA-STS enforce | po obserwacji | w `deploy/poczta/www/mta-sts/.well-known/mta-sts.txt` `mode: testing` → `mode: enforce`, `sudo deploy/poczta/instaluj.sh` (pliki statyczne), potem `ustaw-dns.py --etap z58b` (nowe `id` — kolejność: najpierw plik, potem DNS) | `curl https://mta-sts.danaco-nexus.pl/.well-known/mta-sts.txt` → `mode: enforce`; `dig TXT _dmarc.danaco-nexus.pl` → `p=quarantine` |
| z58c — odrzucanie | 2 tygodnie po z58b, po raportach | `ustaw-dns.py --etap z58c` | `dig TXT _dmarc.danaco-nexus.pl` → `p=reject` |

Cofnięcie: poprzedni etap (`--etap w5` przywraca `p=none` i poprzednie `id`; plik polityki z powrotem `mode: testing` i nowe `id`).
CAA usuwa się ręcznie w panelu OVH (skrypt nie kasuje rekordów spoza zakresu etapu).

**CAA a zapasowy wystawca.** Caddy z adresem e-mail w opcjach globalnych przy awarii Let's Encrypt bierze certyfikat
od ZeroSSL (CA Sectigo) — zapisuje go w innym katalogu magazynu (dlatego `danaco-mail-cert` kopiuje certyfikat poczty z dowolnego
katalogu wystawcy). CAA tylko z `letsencrypt.org` zablokuje ten zapas; stąd wpis `sectigo.com` —
do potwierdzenia przez Danaco Official. Bez zapasu: usunąć rekord `sectigo.com` z pliku strefy przed z58a.
