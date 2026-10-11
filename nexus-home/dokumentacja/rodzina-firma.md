# Rodzina, organizacja i dane Sync w panelu konta

Kod: `backend/nexus_home/rodzina_firma.py`, `backend/nexus_home/api/rodzina_firma.py`, komponenty `strona/komponenty/panel-*`.
Umowy: `umowy/rodzina-firma/openapi.yaml` (Nexus) i `umowy/sync/openapi.yaml` (Sync) w repozytorium głównym.

## Kto z kim rozmawia
Panel działa na sesji konta Home (ciasteczko, nagłówek `X-Nexus-Request`). Przeglądarka woła wyłącznie Home
(`/api/konto/rodzina…`, `/api/konto/organizacja…`, `/api/konto/sync`). Home woła po stronie serwera, przez pętlę zwrotną:

| Dane | Usługa | Trasa | Sekret |
|---|---|---|---|
| rodzina, organizacja, zasady | Nexus | `/api/wewnetrzne/konta/{sub}/…` | `X-Nexus-Home-Sekret` z `NEXUS_HOME_NEXUS_SEKRET_PLIK` |
| katalog zasad organizacji | Nexus | `GET /api/nexus-one/katalog-zasad` (publiczna) | brak |
| dane synchronizacji i ich czyszczenie | Sync | `/wewnetrzne/konta/{sub}/sync` | `X-Nexus-One-Sekret` z `NEXUS_HOME_SYNC_SEKRET_PLIK` |

Konto, w imieniu którego Home działa, to `sub` z sesji; przeglądarka nie podaje go nigdzie. Brama publiczna odpowiada 404 na
`/api/wewnetrzne` i `/wewnetrzne`.

## Odpowiedzi
- Sukces: treść usługi bez zmian (`Cache-Control: no-store`) albo 204.
- Odmowa użytkownika (4xx z Nexusa): `{"detail": komunikat, "kod": kod, "pola": {…}}`, ten sam status; `detail` jest po polsku.
- Awaria, niezgodny sekret (401 i 403 od usługi) i brak połączenia: 503 `{"detail": …, "kod": "usluga_niedostepna"}`.
- Brak adresu usługi albo pustego pliku sekretu: 200 `{"wylaczone": true, "komunikat": …}` — panel pokazuje „Ta część konta będzie
  dostępna wkrótce.” (stan etapu, nie błąd).
- `DELETE /api/konto/sync` wymaga hasła (`{"password": …}`) i ma licznik błędnych haseł jak zmiana hasła.

## Konfiguracja etapu
`NEXUS_HOME_NEXUS_URL` i `NEXUS_HOME_NEXUS_SEKRET_PLIK` (`deploy/zainstaluj-etap.sh --nexus URL`); sekret ma te same bajty co
`home-sekret-wewnetrzny` Nexusa. `NEXUS_HOME_SYNC_URL` i `NEXUS_HOME_SYNC_SEKRET_PLIK` są wspólne z usuwaniem danych Sync.

## Usunięcie konta
Home niczego nie wysyła do Nexusa przy usunięciu konta: członkostwa w rodzinach i organizacjach znikają przy dobowym uzgodnieniu
kont Nexusa z Home albo poleceniem `nexus-cli usun-dane-konta <sub>`. Dane Sync usuwa kolejka z `sync_usuwanie`.
