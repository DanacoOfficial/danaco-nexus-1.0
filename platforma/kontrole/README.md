<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Kontrole i pliki serwera

## Cel

Kontrole stanu serwera po rozruchu, powiadomienia o awariach jednostek, rotacja sekretów, oddzielenie stagingu od produkcji, ustawienia jądra, wartości serwera i renderer plików usług.

## Kto korzysta

Konto `danaco-official` (uruchamianie kontroli, instalacja), instalacja `nexus/deploy/instalacja.sh`, jednostki `danaco-nexus-monitor` i `danaco-nexus-alerts`; powiadomienia `danaco-notify@` (repozytorium konfiguracji serwera).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | danaco-official | tak |
| `ZIMNY-START.md`, `po-starcie.sh` | opis i kontrola serwera po rozruchu | danaco-official | tak |
| `POWIADOMIENIA.md` | opis powiadomień o awarii jednostek Nexus 1.0 (`danaco-notify@`) | danaco-official | tak |
| `ROTACJA-SEKRETOW.md` | wykaz sekretów i zasady rotacji | danaco-official | tak |
| `STAGING-SEPARATION.md` | oddzielenie przedsionka od production | danaco-official | tak |
| `sysctl-danaco-nexus.conf` | ustawienia jądra instalowane do `/etc/sysctl.d` | danaco-official | tak |
| `wartosci-ns341156.env` | wartości serwera dla rendererów jednostek i plików usług | danaco-official | tak |
| `renderuj.py` | renderer plików usług z szablonów (`{{NAZWA}}`) | danaco-official | tak |
| `sekrety-programow.sh`, `sekrety-programow.gitleaks.toml` | skan sekretów katalogu programów | danaco-official | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
