# Kontrole i pliki serwera

## Cel

Kontrole stanu serwera po rozruchu, powiadomienia o awariach jednostek, rotacja sekretów, oddzielenie przedsionka od produkcji, ustawienia jądra, wartości serwera i renderer plików usług.

## Kto korzysta

Konto `danaco-official` (uruchamianie kontroli, instalacja), instalacja `nexus/deploy/instalacja.sh`, jednostki `danaco-nexus-kontrola` i `danaco-powiadom@`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | danaco-official | tak |
| `ZIMNY-START.md`, `po-starcie.sh` | opis i kontrola serwera po rozruchu | danaco-official | tak |
| `POWIADOMIENIA.md`, `danaco-powiadom` | powiadomienia e-mail o awarii jednostki systemd | danaco-official | tak |
| `ROTACJA-SEKRETOW.md` | wykaz sekretów i zasady rotacji | danaco-official | tak |
| `STAGING-SEPARATION.md` | oddzielenie przedsionka od production | danaco-official | tak |
| `sysctl-danaco-nexus.conf` | ustawienia jądra instalowane do `/etc/sysctl.d` | danaco-official | tak |
| `wartosci-ns341156.env` | wartości serwera dla rendererów jednostek i plików usług | danaco-official | tak |
| `renderuj.py` | renderer plików usług z szablonów (`{{NAZWA}}`) | danaco-official | tak |
| `sekrety-programow.sh`, `sekrety-programow.gitleaks.toml` | skan sekretów katalogu programów | danaco-official | tak |
| `sumy-programow.py`, `indeks-skilli.py`, `programy` | sumy programów, indeks instrukcji i wykaz programów katalogu programów | danaco-official | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
