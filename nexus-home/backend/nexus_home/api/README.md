# api

## Cel

Trasy HTTP usługi Nexus Home zgrupowane według dziedzin oraz fabryka aplikacji FastAPI. Trasy tylko przyjmują żądanie, sprawdzają dane wejściowe i wołają logikę z pakietu `nexus_home`; opis tras: `dokumentacja/accounts-and-sessions.md`, `dokumentacja/oidc.md`, `dokumentacja/platnosci/`.

## Kto korzysta

Usługa `danaco-nexus-home` (`app.create_app`), testy z `backend/tests/` (klient `TestClient`), strona z `strona/` oraz serwery aplikacji platformy (trasy `dostep` i `oidc`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | znacznik pakietu | zespół (git) | tak |
| `app.py` | fabryka aplikacji, start i zatrzymanie procesów roboczych (poczta, Sync, zdarzenia, wylogowanie, zachowanie danych) | zespół (git) | tak |
| `auth.py` | Argon2, skróty tokenów, adres IP klienta, ochrona przed żądaniami z obcych witryn, limity prób | zespół (git) | tak |
| `dostep.py` | `/api/dostep/*`: dostęp konta do aplikacji (token konta albo klucz aplikacji) | zespół (git) | tak |
| `dwuetapowe.py` | drugi składnik: aplikacja uwierzytelniająca, kody zapasowe, klucze dostępu | zespół (git) | tak |
| `konto.py` | `/api/konto/*`: rejestracja, dostępność adresu, logowanie, profil, hasło, adres, usunięcie, eksport, kontakt | zespół (git) | tak |
| `oidc.py` | dostawca OIDC: odkrywanie, klucze, authorize, token, userinfo, revoke, end-session | zespół (git) | tak |
| `platnosci.py` | `/api/konto/platnosci/*`: cennik, zakup, portal rozliczeniowy, rezygnacja, kupony, faktury, kredyty, webhook Stripe | zespół (git) | tak |
| `rodzina_firma.py` | panel konta: rodzina, organizacja i dane synchronizacji Nexus One | zespół (git) | tak |
| `saml.py` | konfiguracja SAML organizacji i metadane usługodawcy | zespół (git) | tak |
| `administracja.py` | zestawienie lejka dla administratorów platformy (`/api/konto/administracja/lejek`) | zespół (git) | tak |
| `sesje.py` | lista i zakończenie sesji, dziennik bezpieczeństwa | zespół (git) | tak |
| `sso.py` | logowanie kontem Google lub Microsoft i powiązania konta | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem. Nowa trasa dostaje wpis w tym wykazie i w dokumentacji tras; zbędny plik usuwa się poleceniem `git rm`.
