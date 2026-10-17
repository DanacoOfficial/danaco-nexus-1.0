# Skrypty aplikacji Android

## Cel

Skrypty pomocnicze do aplikacji Android: ikony i test mostka między stroną a aplikacją.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `deploy/wydania`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `ikony.py` | Ikony aplikacji Android z pakietu marki (marka/logo/pwa) | zespół (git) | tak |
| `test-mostek.mjs` | Test skryptów wstrzykiwanych do WebView (assets/nexus/most.js i panel.js) w Node, bez zależności: | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
