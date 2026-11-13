# Powiadomienia z serwera ns341156 (zadanie „powiadomienia z serwera — OnFailure= we wszystkich usługach, kontrola cykliczna, e-mail przez sendmail”)

Awaria usługi, nieudana kopia, czerwona kontrola cykliczna, degradacja RAID (mdadm) i ostrzeżenie
SMART (smartd) kończą się wiadomością e-mail do właściciela. Wszystko idzie jedną drogą: `sendmail`
(pakiet `msmtp-mta`) → konto systemowe w Stalwarcie → adres z aliasu `root` w `/etc/aliases`.

| Element | Plik | Rola |
|---|---|---|
| `danaco-powiadom@.service` | szablon `platforma/jednostki/szablony/`, program `/usr/local/sbin/danaco-powiadom` (z `platforma/kontrole/danaco-powiadom`) | cel `OnFailure=` każdej usługi Nexusa; stan jednostki i 20 wierszy dziennika; najwyżej jedna wiadomość na jednostkę na godzinę |
| `OnFailure=danaco-powiadom@%n.service` | wszystkie szablony `danaco-nexus-*.service` i `deploy/poczta/danaco-mail-server.service` | usługa z `Restart=` przechodzi przez stan „failed” przy każdym upadku (`RestartMode=normal`, systemd 259) — powiadomienie przychodzi, a samoczynny restart zostaje |
| `danaco-nexus-kontrola.service` + `.timer` | szablony | `nexus-cli doctor --cykliczny` dwa razy dziennie, 06:00 i 18:00 Europe/Warsaw (lekkie kontrole offline, bez zapytań do kont silnika; pełna diagnostyka offline trwa ok. 6 s); czerwona kontrola → kod 1 → `OnFailure=` |
| `/etc/msmtprc`, `/etc/danaco/msmtp-haslo`, `/etc/aliases` | konfiguracja hosta (root, 600 dla hasła) | konto wysyłki i adresat |

## Instalacja (Operator, pod blokadą promocji)

Kolejność: najpierw kopia (zadanie „kopia zapasowa w układzie ns341156 — pełny zakres, przerwanie przy braku składnika, próbne odtworzenie”) i wydanie z trybem `doctor --cykliczny` (zadanie „rejestr kontroli doctor w modułach, tryb --cykliczny, przełącznik pętli produkcyjnych”) — bez nich kontrola
cykliczna świeciłaby na czerwono przy każdym przebiegu (brak kopii) albo nie znałaby opcji `--cykliczny`.

1. Pakiety: `sudo apt install msmtp-mta bsd-mailx` (`/usr/sbin/sendmail` dla mdadm i powiadomień,
   `/usr/bin/mail` dla smartd — skrypt `/etc/smartmontools/run.d/10mail` bez niego nic nie wysyła).
2. Hasło konta nadawcy (to samo konto co poczta systemowa portalu), bez wypisywania:
   `sudo sh -c 'umask 077; python3 -c "import json,sys; print(json.load(open(sys.argv[1]))[\"password\"])" /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/poczta-systemowa.json > /etc/danaco/msmtp-haslo'`
3. `/etc/msmtprc` (root, 600):
   ```
   defaults
   auth on
   tls on
   tls_trust_file /etc/ssl/certs/ca-certificates.crt
   syslog LOG_MAIL
   aliases /etc/aliases

   account powiadomienia
   host mail.danaco-nexus.pl
   port 465
   tls_starttls off
   from noreply@danaco-nexus.pl
   user noreply@danaco-nexus.pl
   passwordeval "cat /etc/danaco/msmtp-haslo"

   account default : powiadomienia
   ```
4. `/etc/aliases`: `root: support@danaco-nexus.pl` (adres alarmów rozstrzygnięty decyzją właściciela w sprawie adresu alarmów; drugi adres po przecinku, jeśli ma być druga osoba).
   `mdadm.conf` (`MAILADDR root`) i `smartd.conf` (`-m root`) zostają bez zmian — alias kieruje je dalej.
5. `sudo install -m 755 -o root -g root platforma/kontrole/danaco-powiadom /usr/local/sbin/danaco-powiadom`
6. Jednostki: render (`platforma/jednostki/renderuj.py --wartosci platforma/kontrole/wartosci-ns341156.env --do /tmp/jednostki`),
   `sudo install -m 644` do `/etc/systemd/system/` (wszystkie `danaco-nexus-*.service`, `danaco-powiadom@.service`,
   `danaco-nexus-kontrola.timer`), `deploy/poczta/danaco-mail-server.service` — przez `deploy/poczta/instaluj.sh`
   albo `install` tak samo, `sudo systemctl daemon-reload`. Restart usług nie jest potrzebny: `OnFailure=`
   działa od przeładowania.
7. `sudo systemctl enable --now danaco-nexus-kontrola.timer`

## Sprawdzenie

- `echo test | sudo sendmail -v root` — wiadomość dochodzi do właściciela.
- Jednostka próbna: `sudo systemd-run --unit=proba-powiadomien -p OnFailure=danaco-powiadom@proba-powiadomien.service.service /bin/false`
  → wiadomość „[danaco-nexus] awaria: proba-powiadomien.service”; potem `sudo systemctl reset-failed proba-powiadomien.service`.
- `grep -l OnFailure /etc/systemd/system/danaco-nexus-*.service /etc/systemd/system/danaco-mail-server.service` —
  wszystkie usługi (poza `danaco-nexus-seo-agregaty.service` spoza szablonów tego katalogu).
- `systemctl list-timers danaco-nexus-kontrola.timer`; `journalctl -u danaco-nexus-kontrola -n 20` — bez
  zapytań online (brak wierszy „claude online”), czas przebiegu < 30 s.
- mdadm: `sudo mdadm --monitor --scan --test --oneshot`; smartd: jednorazowo dopisać `-M test` do wiersza
  `DEVICESCAN` i przeładować smartd (po próbie usunąć).

Próba mechanizmu 28.09.2026 (menedżer usług użytkownika, szablon w `/run/user`, mailpit na 127.0.0.1):
jednostka oneshot z kodem 1 → jedna wiadomość; usługa `Restart=always` upadająca co 2 s → 6 wyzwoleń
`OnFailure=` w 12 s, jedna wiadomość, usługa restartowała się dalej (NRestarts=5).

## Cofnięcie

`sudo systemctl disable --now danaco-nexus-kontrola.timer`; poprzednie jednostki (bez `OnFailure=`) z kopii
i `daemon-reload`; `sudo apt remove msmtp-mta bsd-mailx`, usunięcie `/etc/msmtprc`, `/etc/danaco/msmtp-haslo`,
`/etc/aliases`, `/usr/local/sbin/danaco-powiadom`.
