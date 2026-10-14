# models

## Cel

Tabele bazy danych Nexus Home (SQLAlchemy). Każdy plik definiuje tabele jednego modułu na wspólnej `db.Base`; import pakietu rejestruje je przed `create_all`. Kolumny dopisywane do istniejących tabel moduł zgłasza w liście `COLUMNS`, a indeksy w liście `INDEXES` (`db.Database.create_schema` tworzy je przy starcie).

## Kto korzysta

Logika w `nexus_home/`, trasy w `api/`, polecenie `nexus-home-cli schemat` oraz testy.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | wykrywanie modułów, zbiór `COLUMNS` i `INDEXES` | zespół (git) | tak |
| `administracja.py` | dziennik czynności administratora na kontach | zespół (git) | tak |
| `dziennik_bezpieczenstwa.py` | dziennik bezpieczeństwa konta | zespół (git) | tak |
| `konta.py` | konta, sesje w przeglądarce, tokeny odzyskiwania hasła, potwierdzenia i zmiany adresu | zespół (git) | tak |
| `logowanie_dwuetapowe.py` | sekret TOTP, kody zapasowe, klucze dostępu, wyzwania i liczniki prób | zespół (git) | tak |
| `marza.py` | parametry raportu marży planów | zespół (git) | tak |
| `oidc.py` | kody autoryzacji, urządzenia, rodziny i refresh tokeny | zespół (git) | tak |
| `platnosci.py` | rejestracja tabel płatności i kredytów (definicje w `platnosci/`) | zespół (git) | tak |
| `poczta.py` | kolejka wiadomości systemowych kont | zespół (git) | tak |
| `rezerwacje_nazw.py` | rezerwacje nazw adresów w trakcie rejestracji | zespół (git) | tak |
| `sso.py` | powiązania z kontami Google i Microsoft, przebiegi logowania, konfiguracja SAML | zespół (git) | tak |
| `sync.py` | kolejka usunięć danych kont w serwerze Sync | zespół (git) | tak |
| `wylogowanie_zaplecza.py` | kolejka wylogowania jednokrotnego klientów OIDC | zespół (git) | tak |
| `zdarzenia_aplikacji.py` | kolejka zdarzeń konta do aplikacji | zespół (git) | tak |
| `lejek.py` | zdarzenia lejka bez danych osoby | zespół (git) | tak |
| `zgody.py` | rejestr zgód z wersjami dokumentów | zespół (git) | tak |
| `znane_urzadzenia.py` | skróty przeglądarek i sieci, z których konto się logowało | zespół (git) | tak |

## Sprzątanie

Zmiany struktury wyłącznie przez model i wpis w `COLUMNS` (bez ręcznych poleceń w bazie). Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
