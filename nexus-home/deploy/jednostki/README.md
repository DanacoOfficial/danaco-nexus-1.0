# jednostki

## Cel
Szablony jednostek systemd kontroli cyklicznej Nexus Home. Repozytorium trzyma wyłącznie szablony; instalację
jednostek i ich wartości (`@NEXUS_HOME_PRODUKCJA_KOD@` i pozostałe) prowadzi platforma
(`platforma/jednostki/szablony/` w repozytorium głównym).

## Kto korzysta
Koordynator wdrożenia: przenosi szablony do `platforma/jednostki/szablony/` i renderuje je rendererem platformy.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `danaco-nexus-home-kontrola.service.szablon` | usługa jednorazowa: `nexus-home-cli kontrola` (płatności Stripe, usuwanie danych Sync, poczta systemowa); `OnFailure=` wysyła powiadomienie e-mail | człowiek | tak |
| `danaco-nexus-home-kontrola.timer.szablon` | uruchamia usługę co godzinę | człowiek | tak |

## Sprzątanie
Brak plików tymczasowych. Szablon, który trafił do platformy, zostaje w jednym miejscu: po przeniesieniu
usuwa się go stąd albo z platformy, żeby nie powstały dwie wersje.
