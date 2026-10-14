# Certyfikat poczty i przekaźnik — próby i protokół

## 1. Odnowienie certyfikatu `mail.danaco-nexus.pl`

Caddy odnawia certyfikat witryny `mail.danaco-nexus.pl` (`repozytorium/platforma/caddy/mail.caddy`) i zapisuje go w magazynie
`/var/lib/caddy/certificates/<wystawca>/mail.danaco-nexus.pl/` (certmagic: `.key`, potem `.crt`, potem `.json`,
każdy plik atomowo — plik tymczasowy i `rename`). Stalwart czyta własną kopię w `/etc/danaco/secrets/danaco-mail/tls/`;
przenosi ją `danaco-poczta-cert.service`, uruchamiana przez `danaco-poczta-cert.path` (podmiana w magazynie) i
`danaco-poczta-cert.timer` (raz na dobę). Po kopii ta sama usługa sprawdza porty 25/465/587/993 i termin ważności.

### Próba na atrapie (29.09.2026, przed pierwszym odnowieniem)

Menedżer użytkownika systemd, jednostka `.path` z repozytorium z podmienionym katalogiem magazynu, skrypt
`danaco-poczta-cert` z repozytorium na parach testowych (`openssl req -x509`, EC P-256). Skrypt próby:
skrypt `proba-odnowienia.sh` w drzewie roboczym toru serwerowego (poza gitem).

| Scenariusz | Jednostki sprzed poprawki | Po poprawce |
|---|---|---|
| start `.path` bez zmiany plików | bez przebiegu (kopię przy instalacji robi `instaluj.sh`) | to samo |
| odnowienie jak certmagic: `.key`, `.crt`, `.json`, zapis atomowy | wychwycone, 1 kopia | wychwycone |
| zapis w miejscu (ten sam i-węzeł) | wychwycone | wychwycone |
| `.crt` 4 s przed `.key` | wychwycone — skrypt czeka na zgodną parę | wychwycone |
| certyfikat od zapasowego wystawcy (ZeroSSL, inny katalog) | **nie wychwycone — także przy ręcznym starcie usługi** (stały katalog Let's Encrypt): Stalwart podawałby stary certyfikat do jego wygaśnięcia | wychwycone przez `.path` (druga ścieżka) i przez start usługi (wybór pary z najpóźniejszym terminem) |

Kontrola `danaco-poczta-cert --kontrola` na serwerze (29.09.2026, jako root, tylko odczyt): „porty 465 993 587 25
podają certyfikat z /var/lib/caddy/certificates/acme-v02.api.letsencrypt.org-directory/mail.danaco-nexus.pl, ważny
jeszcze 89 dni” — kod 0.

### Potwierdzenie przy pierwszym odnowieniu (ok. listopada 2026)

Certyfikat z 28.09.2026 jest ważny do 27.12.2026; Caddy odnawia go na ok. 30 dni przed końcem. Po odnowieniu:

```
journalctl -u danaco-poczta-cert.service --since '-2 days' --no-pager
#   „certyfikat skopiowany: notAfter=… 2027 GMT”, „Stalwart przeładował certyfikaty…”,
#   „kontrola: porty 465 993 587 25 podają certyfikat z …, ważny jeszcze 8x dni”
sudo sh -c 'for c in /var/lib/caddy/certificates/*/mail.danaco-nexus.pl/mail.danaco-nexus.pl.crt; do echo "$c"; openssl x509 -noout -enddate -in "$c"; done'
for p in 465 993; do openssl s_client -connect mail.danaco-nexus.pl:$p -servername mail.danaco-nexus.pl </dev/null 2>/dev/null | openssl x509 -noout -enddate; done
```

Kryterium: `notAfter` z portu 465 równe najnowszemu certyfikatowi w magazynie Caddy. Wpis do protokołu niżej.
Gdyby `.path` przeoczył podmianę, kopię zrobi timer tej samej doby; gdyby Caddy nie odnowił, kontrola zgłosi błąd
21 dni przed końcem ważności (powiadomienie przez `danaco-powiadom@`).

## 2. Test otwartego przekaźnika (po zgodzie właściciela)

Z hosta **poza serwerem** (z serwera Stalwart może traktować połączenie jako lokalne — wynik byłby bez znaczenia),
z wyjściem na port 25 (łącza domowe często go blokują — wtedy tymczasowa maszyna u dostawcy chmury). Test
kończy się po `RCPT` — żadna wiadomość nie powstaje.

```
python3 - <<'EOF'
import smtplib, ssl
for port in (25, 587):
    s = smtplib.SMTP("mail.danaco-nexus.pl", port, timeout=30)
    s.ehlo("proba-przekaznika.invalid")
    s.starttls(context=ssl.create_default_context())
    s.ehlo("proba-przekaznika.invalid")
    print(port, "MAIL", s.mail("proba@example.org"))
    print(port, "RCPT", s.rcpt("proba@example.com"))
    s.rset()
    s.quit()
EOF
```

Oczekiwane: na obu portach `RCPT` (albo już `MAIL` na 587) → kod 5xx (odmowa przekazania / wymagane
uwierzytelnienie). Kod 2xx przy `RCPT` na obcą domenę bez uwierzytelnienia = otwarty przekaźnik: natychmiast
zatrzymać przyjmowanie (`systemctl stop danaco-mail-server`) i zgłosić incydent (`dokumentacja/eksploatacja/INCYDENTY.md`).

## Protokół

| Data (UTC) | Co | Skąd | Wynik | Kto |
|---|---|---|---|---|
| 2026-09-29 | próba odnowienia na atrapie (sekcja 1) | ns341156, menedżer użytkownika | podmiany wychwycone: 3 z 4 na jednostkach sprzed poprawki (bez ZeroSSL), 4 z 4 po poprawce; po każdej dokładnie jedna kopia | wykonawca toru serwerowego |
| 2026-09-29 | `danaco-poczta-cert --kontrola` | ns341156 (root, odczyt) | 465/993/587/25 — certyfikat z magazynu, 89 dni | wykonawca toru serwerowego |
| — | pierwsze odnowienie w działaniu | ns341156 | (listopad 2026) | Operator |
| — | test przekaźnika | host zewnętrzny | (po zgodzie właściciela) | Operator |
