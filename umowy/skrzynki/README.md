# Umowa skrzynek Nexus i Nexus Mail na serwerze Stalwart

## Cel
Stan docelowy (decyzje 33, 34, 37; operacja `zaproponowane`): skrzynkę osobistą zakłada Nexus Home przy rejestracji konta trasą usługową płaszczyzny sterowania Nexus Mail `POST /v1/service/accounts/{sub}/mailbox`; Nexus i Account Center skrzynek nie zakładają, a poczta nie ma limitów wysyłania, odbierania i korzystania ze skrzynki. Poniżej zachowany opis stanu obecnego na Stalwarcie, do wycofania w części Nexusa.

Opis (OpenAPI 3.1) stanu obecnego: skrzynki w domenie `nexus.mail.pl` zakładają dwie aplikacje, każda własnym klientem API zarządzania Stalwarta (JMAP z rozszerzeniem `urn:stalwart:jmap`, obiekty `x:...`, wyłącznie pętla zwrotna serwera poczty): Nexus jako część planu konta (moduł `skrzynki`), Nexus Mail przez Account Center niezależnie od planu. Specyfikacja zawiera sposób uwierzytelnienia, użyte obiekty i metody, porównanie reguł obu stron (kto może założyć skrzynkę, nazwy, limity miejsca, wstrzymanie, uzgodnienie, lista nowych adresów) oraz znane rozbieżności. Wybór jednego właściciela skrzynek (PL-020) rozstrzygają decyzje 33 i 34: właścicielem jest Nexus Mail, a skrzynkę zakłada Home.

## Kto korzysta
Nexus Home (klient trasy usługowej Nexus Mail); Nexus Mail (`serwer/apps/control-plane`, pakiet `serwer/packages/stalwart-client`) jako klient Stalwarta, a do wycofania także Nexus (`backend/nexus/skrzynki`); operator serwera poczty (`danaco-poczta`). Plany i limity skrzynek: umowa `konta/`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w klientach Stalwarta | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu klientów | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z sekcji „Testy” | nie (w `.gitignore`) |

## Testy
Testy czytają źródła Nexusa (`NEXUS_KOD`) i Nexus Mail (`NEXUS_MAIL_KOD`; domyślnie repozytorium główne; kod umowy jest w gałęzi `integracja`, a trasy usługowe (`/v1/service/accounts/{sub}/mailbox`, `DELETE /v1/service/accounts/{sub}`, `GET /v1/service/addresses/{nazwa}`, blokada prawna 409 `legal-hold`, rezerwacja adresu 365 dni) w `realizacja-2-mail-serwer`, więc do ich scalenia wskazać odpowiednie drzewo w `worktrees/nexus-mail/`), nie uruchamiają ich: obiekty Stalwarta po obu stronach, wspólna domena i lista nowych skrzynek, reguły nazw i limity z tabeli, warunek założenia skrzynki.

```bash
cd umowy/skrzynki
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Do scalenia gałęzi `integracja` z `main` Nexus Mail wskazać jej drzewo w `NEXUS_MAIL_KOD`; potem wystarczy domyślne repozytorium główne. Klucze API Stalwarta leżą w plikach o prawach 600 poza repozytorium; wartości nie trafiają do dzienników ani dokumentów.
