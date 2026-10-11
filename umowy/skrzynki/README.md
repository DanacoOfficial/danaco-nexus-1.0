# Umowa skrzynek Nexus i Nexus Mail na serwerze Stalwart

## Cel
Opis (OpenAPI 3.1) stanu obecnego: skrzynki w domenie `nexus.mail.pl` zakładają dwie aplikacje, każda własnym klientem API zarządzania Stalwarta (JMAP z rozszerzeniem `urn:stalwart:jmap`, obiekty `x:...`, wyłącznie pętla zwrotna serwera poczty): Nexus jako część planu konta (moduł `skrzynki`), Nexus Mail przez Account Center niezależnie od planu. Specyfikacja zawiera sposób uwierzytelnienia, użyte obiekty i metody, porównanie reguł obu stron (kto może założyć skrzynkę, nazwy, limity miejsca, wstrzymanie, uzgodnienie, lista nowych adresów) oraz znane rozbieżności. To nie jest wybór docelowy: wybór jednego właściciela skrzynek (PL-020; kierunek z audytu - Nexus Mail, Nexus jako klient) czeka na scalenie Nexus Mail. Po decyzji umowa zostanie przepisana na operacje „Nexus prosi Nexus Mail o skrzynkę”.

## Kto korzysta
Nexus (`backend/nexus/skrzynki`) i Nexus Mail (`serwer/apps/control-plane`, pakiet `serwer/packages/stalwart-client`) jako klienci Stalwarta; operator serwera poczty (`danaco-poczta`). Plany i limity skrzynek: umowa `konta/`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w klientach Stalwarta | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu klientów | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z sekcji „Testy” | nie (w `.gitignore`) |

## Testy
Testy czytają źródła Nexusa (`NEXUS_KOD`) i Nexus Mail (`NEXUS_MAIL_KOD`; domyślnie drzewo gałęzi `serwer-produkcja`), nie uruchamiają ich: obiekty Stalwarta po obu stronach, wspólna domena i lista nowych skrzynek, reguły nazw i limity z tabeli, warunek założenia skrzynki.

```bash
cd umowy/skrzynki
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

## Sprzątanie
Środowisko `.venv/` można usunąć i odtworzyć. Po scaleniu gałęzi `serwer-produkcja` do `main` Nexus Mail wskazać repozytorium główne w `NEXUS_MAIL_KOD`. Klucze API Stalwarta leżą w plikach o prawach 600 poza repozytorium; wartości nie trafiają do dzienników ani dokumentów.
