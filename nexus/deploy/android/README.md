# Budowa APK

## Cel

Budowa pakietu Android i porównanie odcisku certyfikatu podpisu z wartością zapisaną w repozytorium.

## Kto korzysta

Administrator przy wydaniu aplikacji Android.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `buduj-apk.sh` | Odtwarzalna budowa podpisanej aplikacji Android Nexusa (APK wydania) | zespół (git) | tak |
| `dopisz-assetlinks.sh` | Dopisuje odciski certyfikatów podpisu (klucz wydania APK, Play App Signing) pakietu do `assetlinks.json` etapu production; waliduje wejście, nie zgaduje wartości | zespół (git) | tak |
| `odcisk-certyfikatu.txt` | publiczny odcisk SHA-256 certyfikatu podpisu aplikacji Android | zespół (git) | tak |
| `porownaj-odcisk.sh` | Czy klucz w magazynie podpisu APK to ten, którym podpisano opublikowaną aplikację | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
