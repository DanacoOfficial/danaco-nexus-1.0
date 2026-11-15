<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Pakiet nexus_home

## Cel

Kod usługi Nexus Home: konta i logowanie, dostawca OpenID Connect dla aplikacji platformy, plany i płatności Stripe, kredyty, poczta systemowa kont oraz zdarzenia konta wysyłane do aplikacji. Moduły w tym katalogu to logika dziedziny; trasy HTTP leżą w `api/`, tabele w `models/`. Program kont przenosi się do pakietu `backend/nexus_accounts` porcjami (plan wykonawczy, P1 krok 4): moduły kont i sesji (`accounts.py`, `browser_sessions.py`, `admin.py`, `api/account.py`, `api/sessions.py`, `api/auth.py`) są już tam; aplikacja `api.app` Nexus Home nadal włącza ich trasy, dopóki program kont nie działa jako osobna usługa.

## Kto korzysta

Usługa `danaco-nexus-home` (uruchamia `api.app`), polecenie `nexus-home-cli` (`cli.py`, wywoływane przez `deploy/nexus-home-cli.sh`) oraz testy z `backend/tests/`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | znacznik pakietu | zespół (git) | tak |
| `api/` | trasy HTTP | zespół (git) | tak |
| `dwuetapowe/` | drugi składnik logowania: aplikacja uwierzytelniająca, kody zapasowe, klucze dostępu | zespół (git) | tak |
| `models/` | tabele bazy danych | zespół (git) | tak |
| `oidc/` | dostawca OpenID Connect | zespół (git) | tak |
| `platnosci/` | plany, subskrypcje, faktury, kredyty i zdarzenia Stripe | zespół (git) | tak |
| `poczta/` | wiadomości systemowe kont: kolejka, szablony, wysyłka SMTP | zespół (git) | tak |
| `account_directory.py` | interfejs kont dla planów i płatności: dane konta (identyfikator, adres, nazwa, dane nabywcy), wiadomość do konta, zdarzenia dla aplikacji; plany i płatności nie importują modułów kont | zespół (git) | tak |
| `account_events.py` | interfejs zdarzeń konta: obsługi rejestrowane przez płatności (usunięcie, aktywacja, rejestracja, eksport, profil, podsumowanie administratora, plany startowe, organizacja konta) | zespół (git) | tak |
| `app_keys.py` | klucze serwerów aplikacji (`nxa_…`): rozpoznanie aplikacji po kluczu; wspólne dla programu kont i Nexus Home | zespół (git) | tak |
| `admin_actions.py` | wspólne elementy czynności administratora: wykonawca, wpis w `administracja_czynnosci`, błąd czynności | zespół (git) | tak |
| `aplikacje.py` | usługi dla serwerów aplikacji (klucz aplikacji): rozliczenie konta, kredyty, wiadomość o wyczerpanym dostępie | zespół (git) | tak |
| `aplikacje_konta.py` | wykaz aplikacji platformy i ich stan w panelu konta | zespół (git) | tak |
| `captcha.py` | kontrola Cloudflare Turnstile przy zakładaniu konta | zespół (git) | tak |
| `cli.py` | polecenia `nexus-home-cli` | zespół (git) | tak |
| `config.py` | konfiguracja ze zmiennych `NEXUS_HOME_*` | zespół (git) | tak |
| `db.py` | dostęp do bazy (SQLAlchemy, asyncio), tworzenie tabel i kolumn | zespół (git) | tak |
| `dokumenty.py` | wersje regulaminu i polityki prywatności zapisywane przy zgodzie | zespół (git) | tak |
| `dokumenty_wersje.json` | wersje dokumentów z `deploy/dokumenty/tresc.json` | generator dokumentów | tak |
| `dostep.py` | odpowiedź na pytanie aplikacji, kto to jest i czy ma dostęp | zespół (git) | tak |
| `dziennik_bezpieczenstwa.py` | zapis i odczyt dziennika bezpieczeństwa konta (180 dni) | zespół (git) | tak |
| `eksport_danych.py` | eksport danych konta w JSON (RODO art. 20) | zespół (git) | tak |
| `konta_startowe.py` | konta startowe wydania z listy etapu (`nexus-home-cli konta-startowe`) | zespół (git) | tak |
| `limity_prob.py` | trwałe limity nieudanych prób logowania, odzyskiwania hasła i kodów | zespół (git) | tak |
| `logging_setup.py` | dziennik zdarzeń: konsola i plik z rotacją, bez pełnych adresów e-mail | zespół (git) | tak |
| `plany_reczne.py` | plany nadawane ręcznie (`bez_limitu`, `pro_goscinny`): nadanie (`nexus-home-cli konto plan`, konta startowe) i przydziały kredytów | zespół (git) | tak |
| `przeniesienie_kont.py` | przeniesienie kont z bazy Nexusa do bazy Nexus Home | zespół (git) | tak |
| `lejek.py` | zdarzenia lejka (rejestracja, aktywacja, zakup, zmiana planu, rezygnacja, koniec planu) i zestawienie dla administracji | zespół (git) | tak |
| `przeniesienie_planow.py` | przejście bazy na plany z 07.10.2026 | zespół (git) | tak |
| `rodzina_firma.py` | wywołania Nexusa (rodziny, organizacje) i serwera Sync w imieniu zalogowanego konta | zespół (git) | tak |
| `saml.py` | konfiguracja dostawcy tożsamości SAML organizacji i metadane usługodawcy | zespół (git) | tak |
| `skrzynki_kont.py` | adres konta jako skrzynka Nexus Mail: nazwa, dostępność, rezerwacja, założenie konta ze skrzynką | zespół (git) | tak |
| `sso.py` | logowanie kontem Google lub Microsoft (OpenID Connect z PKCE) | zespół (git) | tak |
| `sync_usuwanie.py` | kolejka usunięć danych kont w serwerze Sync Nexus One | zespół (git) | tak |
| `wylogowanie_zaplecza.py` | wylogowanie jednokrotne wywołaniem zwrotnym klientów OIDC | zespół (git) | tak |
| `zachowanie_danych.py` | 30 dni zachowania danych po braku opłaty i zdarzenie o danych ponad plan bezpłatny | zespół (git) | tak |
| `zdarzenia_aplikacji.py` | kolejka zdarzeń konta do Nexusa, Sync i Mail z ponowieniami | zespół (git) | tak |
| `zdarzenia_logowania.py` | zdarzenia logowania i drugiego składnika zapisywane w dzienniku bezpieczeństwa | zespół (git) | tak |
| `zgody.py` | zapis zgód konta z wersjami dokumentów, w tym warunków usługi z umowami powierzenia przy rejestracji | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia; katalogi `__pycache__` ignoruje `.gitignore`.
