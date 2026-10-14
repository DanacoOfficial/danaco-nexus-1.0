# poczta

## Cel

Wiadomości systemowe kont: zapis w kolejce razem ze zdarzeniem, wysyłka w procesie roboczym przez konto SMTP, szablony w dwóch postaciach (HTML i tekst). Opis wiadomości, wyzwalaczy i kolejki: `dokumentacja/poczta-systemowa.md`. Skrzynki użytkowników prowadzi Nexus Mail, nie ten pakiet.

## Kto korzysta

Trasy w `api/`, `administracja_kont.py`, `platnosci/powiadomienia.py`, `aplikacje.py`, proces roboczy w `api/app.py`, polecenia `nexus-home-cli poczta` i `zmiana-dokumentow`, testy `test_poczta.py`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | opis pakietu | zespół (git) | tak |
| `szablony/` | szablony wiadomości i wykaz ich zmiennych | zespół (git) | tak |
| `kolejka.py` | kolejka wiadomości: zapis, wysyłka, ponowienia, adres kontaktowy konta, kontrola | zespół (git) | tak |
| `nowe_logowanie.py` | wiadomość o logowaniu z nieznanej przeglądarki i sieci | zespół (git) | tak |
| `smtp.py` | odczyt konta SMTP z pliku i wysyłka jednej wiadomości | zespół (git) | tak |
| `wiadomosci.py` | składanie wiadomości z szablonów Jinja2 (`multipart/alternative`) i zmienne wspólne | zespół (git) | tak |
| `zdarzenia_kont.py` | wiadomości zdarzeń konta zapisywane w transakcji zdarzenia | zespół (git) | tak |
| `zmiana_dokumentow.py` | informacja o nowej wersji regulaminu lub polityki prywatności | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Wiadomości wysłane znikają z kolejki po 30 dniach (kod `kolejka.py`).
