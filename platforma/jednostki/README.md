# Jednostki systemd platformy

## Cel

Szablony jednostek systemd usług Nexusa (`szablony/<jednostka>.szablon`) i renderer, który zastępuje symbole `@NAZWA@` wartościami serwera.

## Kto korzysta

Instalacja `nexus/deploy/instalacja.sh` (kopiuje wyrenderowane jednostki do `/etc/systemd/system`), konto `danaco-official`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | danaco-official | tak |
| `renderuj.py` | renderuje jednostki z szablonów i pliku `../kontrole/wartosci-ns341156.env` | danaco-official | tak |
| `szablony/` | szablony jednostek i zegarów; repozytorium nie trzyma wyrenderowanych jednostek | danaco-official | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
