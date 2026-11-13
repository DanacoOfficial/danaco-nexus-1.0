# CAA i egzekwowanie DMARC oraz MTA-STS, domena nexus.mail.pl

Rekordy są gotowe w `platforma/domeny/danaco-nexus.pl.json` (etapy `z58a`, `z58b`, `z58c`); zmiany w DNS robi Operator
skryptem `platforma/domeny/ustaw-dns.py` — każdy krok najpierw z `--sprawdz`. Poświadczenia OVH: `/etc/danaco/secrets/api/ovh.env`.

## Stan 29.09.2026 (dig @1.1.1.1)

| Rekord | Wartość |
|---|---|
| `CAA danaco-nexus.pl` | brak |
| `_dmarc.danaco-nexus.pl` | `v=DMARC1; p=none; rua=mailto:dmarc@danaco-nexus.pl; adkim=s; aspf=s` |
| `_mta-sts.danaco-nexus.pl` | `v=STSv1; id=20260928000000`; polityka `mode: testing`, `max_age: 604800` |
| `_smtp._tls.danaco-nexus.pl` | `v=TLSRPTv1; rua=mailto:tlsrpt@danaco-nexus.pl` |
| `MX nexus.mail.pl` | `mx1/mx2/mx3.mail.ovh.net` (poczta OVH), `_dmarc` bez `rua`, brak `mta-sts.`/`autoconfig.` |

## Harmonogram danaco-nexus.pl

| Krok | Kiedy | Polecenie | Sprawdzenie |
|---|---|---|---|
| z58a — CAA | od razu | `platforma/domeny/ustaw-dns.py --etap z58a --sprawdz`, potem bez `--sprawdz` | `dig CAA danaco-nexus.pl` → 4 rekordy; `testssl.sh` bez `DNS_CAArecord` |
| obserwacja | 2–4 tygodnie | raporty zbiorcze DMARC (`dmarc@`) i TLS-RPT (`tlsrpt@`): czy każdy nadawca w imieniu domeny przechodzi SPF/DKIM z wyrównaniem; czy nadawcy zdalni nie zgłaszają błędów TLS | lista nadawców w raportach = serwer poczty (5.39.69.152) i nic więcej |
| z58b — kwarantanna, MTA-STS enforce | po obserwacji | w `deploy/poczta/www/mta-sts/.well-known/mta-sts.txt` `mode: testing` → `mode: enforce`, `sudo deploy/poczta/instaluj.sh` (pliki statyczne), potem `ustaw-dns.py --etap z58b` (nowe `id` — kolejność: najpierw plik, potem DNS) | `curl https://mta-sts.danaco-nexus.pl/.well-known/mta-sts.txt` → `mode: enforce`; `dig TXT _dmarc.danaco-nexus.pl` → `p=quarantine` |
| z58c — odrzucanie | 2 tygodnie po z58b, po raportach | `ustaw-dns.py --etap z58c` | `dig TXT _dmarc.danaco-nexus.pl` → `p=reject` |

Cofnięcie: poprzedni etap (`--etap w5` przywraca `p=none` i `id` z etapu `w5`; plik polityki z powrotem `mode: testing` i nowe `id`).
CAA usuwa się ręcznie w panelu OVH (skrypt nie kasuje rekordów spoza zakresu etapu).

**CAA a zapasowy wystawca.** Caddy z adresem e-mail w opcjach globalnych przy awarii Let's Encrypt bierze certyfikat
od ZeroSSL (CA Sectigo) — zapisuje go w innym katalogu magazynu (dlatego zadanie „certyfikat poczty — zapasowy wystawca, timer dobowy i kontrola portów po każdej kopii” kopiuje certyfikat poczty z dowolnego
katalogu wystawcy). CAA tylko z `letsencrypt.org` (wariant z planu) zablokuje ten zapas; stąd wpis `sectigo.com` —
decyzja w raporcie toru R1 (pytanie do właściciela). Bez zapasu: usunąć rekord `sectigo.com` z pliku strefy przed z58a.

## nexus.mail.pl (decyzja D30)

Serwer Caddy podaje dziś nazwy `mta-sts.nexus.mail.pl` i `autoconfig.nexus.mail.pl` (`platforma/caddy/mail.caddy`), których
nie ma w DNS — Caddy od 28.09 próbuje zdobyć dla nich certyfikat (w `caddy.log` 609 wpisów o nexus.mail.pl, 220 błędów
ACME „NXDOMAIN”).

- **Skrzynki @nexus.mail.pl teraz:** `ustaw-dns.py --strefa nexus.mail.pl --etap w3b --dkim nexus.mail.pl=<plik> --sprawdz`,
  potem bez `--sprawdz` (MX na mail.danaco-nexus.pl — koniec poczty OVH w tej domenie), test odbioru i wysyłki; kryterium:
  `dig MX nexus.mail.pl` → `mail.danaco-nexus.pl`, `curl https://mta-sts.nexus.mail.pl/.well-known/mta-sts.txt` → polityka.
- **Odłożenie skrzynek @nexus.mail.pl:** z `platforma/caddy/mail.caddy` (plik konfiguracji Caddy — koordynator) usunąć `mta-sts.nexus.mail.pl` i
  `autoconfig.nexus.mail.pl` z nagłówków bloków (zostają nazwy danaco-nexus.pl), wdrożyć kopię i przeładować Caddy;
  cennik bez skrzynek @nexus.mail.pl (orkiestracja lejka). Kryterium: 24 h bez nowych błędów ACME dla nexus.mail.pl.
