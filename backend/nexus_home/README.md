# Pakiet nexus_home

## Cel

Kod usługi Nexus Home: konta, OIDC, plany, płatności, poczta transakcyjna.

## Kto korzysta

Usługa `danaco-nexus-home`, zespół Nexus Home.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `api/` | trasy HTTP: konto, logowanie, OIDC, płatności | zespół (git) | tak |
| `models/` | modele bazy danych; `models/administracja.py` — wpisy dziennika czynności administratora na kontach | zespół (git) | tak |
| `oidc/` | dostawca OpenID Connect dla aplikacji Nexus 1.0 | zespół (git) | tak |
| `platnosci/` | plany, kredyty i płatności Stripe; `platnosci/powiadomienia.py` — wiadomości e-mail o planie, płatnościach i końcu dostępu, `platnosci/synchronizacja_nabywcy.py` — dane konta w kliencie Stripe po zmianie profilu lub adresu | zespół (git) | tak |
| `poczta/` | poczta transakcyjna i klienci poczty | zespół (git) | tak |
| `__init__.py` | znacznik pakietu Pythona | zespół (git) | tak |
| `administracja_kont.py` | Czynności administratora na kontach klientów: pokaz, blokada, odblokowanie, plan (`nexus-home-cli konto`) | zespół (git) | tak |
| `aplikacje.py` | Usługi Nexus Home dla serwerów aplikacji (klucz aplikacji): rozliczenie konta i kredyty oraz wiadomość o wyczerpanym dostępie | zespół (git) | tak |
| `cli.py` | Polecenia Nexus Home: `schemat`, `oidc-klucze`, `klucz-aplikacji`, `przenies-konta`, `plany-platformy`, `platnosci`, `usuwanie-sync`, `poczta`, `zmiana-dokumentow`, `konto`, `kontrola`, `marza` | zespół (git) | tak |
| `aplikacje_konta.py` | Wykaz aplikacji platformy i ich stan w panelu konta z konfiguracji etapu | zespół (git) | tak |
| `config.py` | Konfiguracja Nexus Home ze zmiennych środowiskowych ``NEXUS_HOME_*`` | zespół (git) | tak |
| `db.py` | Dostęp do bazy PostgreSQL kont Nexus Home (SQLAlchemy, asyncio) | zespół (git) | tak |
| `dokumenty.py` | Wersje regulaminu i polityki prywatności obowiązujące w chwili zgody | zespół (git) | tak |
| `dokumenty_wersje.json` | Wersje dokumentów z `deploy/dokumenty/tresc.json` (zapisuje generator dokumentów) | generator | tak |
| `eksport_danych.py` | Eksport danych konta przechowywanych w Nexus Home (RODO art. 20) | zespół (git) | tak |
| `dostep.py` | Pytanie aplikacji o konto: kto to jest i czy ma dostęp do danej aplikacji | zespół (git) | tak |
| `konta.py` | Konta klientów: rejestracja, logowanie, sesje, profil, hasło, odzyskiwanie i usunięcie konta | zespół (git) | tak |
| `logging_setup.py` | Konfiguracja dziennika zdarzeń: konsola (journald) i plik z rotacją — bez pełnych adresów e-mail | zespół (git) | tak |
| `przeniesienie_kont.py` | Przeniesienie kont z bazy Nexusa do bazy Nexus Home | zespół (git) | tak |
| `przeniesienie_planow.py` | Przejście bazy Nexus Home na plany platformy z 07.10.2026 (``nexus-home-cli plany-platformy``) | zespół (git) | tak |
| `rodzina_firma.py` | Wywołania Nexusa (rodziny, organizacje) i serwera Sync (dane synchronizacji) w imieniu zalogowanego konta; punkty panelu: `api/rodzina_firma.py` | zespół (git) | tak |
| `sync_usuwanie.py` | Usuwanie danych synchronizacji usuniętych kont w serwerze Sync Nexus One | zespół (git) | tak |
| `zgody.py` | Zapis zgód konta z wersjami dokumentów (rejestracja, kasa, natychmiastowe wykonanie usługi) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
