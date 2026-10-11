# Integracja aplikacji z Nexus Home

| | |
|---|---|
| **Zakres** | `backend/nexus_home/api/dostep.py`, `dostep.py`, `aplikacje.py`, `sync_usuwanie.py`, `oidc/klienci.py` |
| **Czytelnik** | zespół aplikacji (Nexus, Nexus One, Nexus Mail), która loguje konta Nexus Home i pyta o plan |
| **Powiązane** | `oidc.md` (logowanie), `platnosci/README.md` (plany), `platnosci/KREDYTY.md` (księga kredytów), umowy `konta` i `sync` w repozytorium głównym |

## Spis treści

1. [Co daje Home aplikacji](#1-co-daje-home-aplikacji)
2. [Dodanie aplikacji](#2-dodanie-aplikacji)
3. [Pytanie o dostęp i plan](#3-pytanie-o-dostęp-i-plan)
4. [Rozliczenie pracy: kredyty](#4-rozliczenie-pracy-kredyty)
5. [Usunięcie konta i dane aplikacji](#5-usunięcie-konta-i-dane-aplikacji)
6. [Wejście z panelu konta](#6-wejście-z-panelu-konta)

## 1. Co daje Home aplikacji

Aplikacja nie ma własnych haseł, rejestracji ani sprzedaży. Z Home bierze: tożsamość (`sub` — UUID konta),
adres e-mail i nazwę, plan i usługi (`agent`), limity planu oraz księgę kredytów. Każde aktywne konto ma dostęp do
wszystkich aplikacji platformy w każdym planie (umowa planów z 07.10.2026); plan wpływa na usługi i limity, nie na
samo wejście.

## 2. Dodanie aplikacji

1. **Klient OIDC** w `oidc/klienci.py` (kod, nie baza) i — dla klienta bez adresów w kodzie — wpis
   `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` etapu (`oidc.md`, rozdz. 3).
2. **Nazwa aplikacji** w `APLIKACJE` (`nexus`, `nexus-one`, `nexus-mail`): tylko ona wchodzi do `nexus_apps` i do pytań
   o dostęp.
3. **Klucz aplikacji** dla jej serwera: `nexus-home-cli klucz-aplikacji <aplikacja>` drukuje klucz `nxa_…` raz;
   skrót SHA-256 wpisuje się do `NEXUS_HOME_KLUCZE_APLIKACJI` (`{"nexus": "<skrót>"}`), a klucz trafia do sekretów
   serwera aplikacji (plik 0600). Rotacja: nowy klucz, wpis skrótu, przeładowanie etapu, zmiana u aplikacji.
4. **Wejście w panelu konta**: wpis `NEXUS_HOME_APLIKACJE_WEJSCIA` z adresem wejścia, gdy aplikacja jest wydana;
   do tego czasu panel pokazuje „W przygotowaniu” i nie linkuje do wejścia (`strona/README.md`). Ten sam wpis steruje
   stanem na stronie produktu Nexus Mail (`/nexus-mail`); panel zawsze podaje też odsyłacz do tej strony.

## 3. Pytanie o dostęp i plan

Dwa sposoby, ta sama decyzja (`dostep.ocen_dostep`):

| Wywołanie | Uwierzytelnienie | Kiedy |
|---|---|---|
| `GET /api/dostep/ja?aplikacja=<kod>` | access token konta (`Authorization: Bearer`) | klient (komputer, telefon) pyta o własne konto |
| `GET /api/dostep/konta/{sub}` | klucz aplikacji (`Authorization: Bearer nxa_…`) | serwer aplikacji sprawdza konto przy każdym użyciu |

Odpowiedź: `sub`, `aplikacja`, `dostep` (bool), `powod` (`konto_nieznane`, `konto_nieaktywne` albo `null`),
`konto_aktywne`, `plan` (kod planu z asystentem albo `null`), `nexus_active`, `nexus_uslugi`,
`nexus_krotnosc_agenta`, `aplikacje`, `email`, `email_verified`, `name`; `grupa` jest zawsze `null`. Odpowiedzi
mają `Cache-Control: no-store`. Token z unieważnionej rodziny albo z konta zablokowanego daje `401`.

Wyszukanie konta po adresie dla zaufanej usługi (np. zakładanie skrzynki w Nexus Mail):
`GET /api/dostep/wyszukaj?email=<adres>` z kluczem aplikacji (`Authorization: Bearer nxa_…`). Odpowiedź 200:
`{"sub": "<UUID>", "konto_aktywne": true|false}`; nieznany adres to 404, brak adresu 422, zły albo brak klucza 401.
Trasa nie podaje żadnych innych danych konta i nie jest dostępna bez klucza aplikacji. Odnośnik z innych aplikacji do
ustawień zabezpieczeń konta: `https://danaco-nexus.pl/konto#bezpieczenstwo`.

Zalecenie: serwer aplikacji nie zakłada, że access token (15 minut) wystarcza do uznania konta za aktywne —
pyta Home kluczem aplikacji (z krótką pamięcią podręczną) przy tworzeniu sesji i przy pracy, która kosztuje.

Plan, usługi, limity i saldo: `GET /api/dostep/konta/{sub}/rozliczenie` (klucz aplikacji): `plan`, `nazwa_planu`,
`status`, `uslugi`, `krotnosc_agenta`, `limity`, `kredyty` (`saldo`, `przydzielone`, `zuzyte`). Limity planu
(`zadania_rownolegle`, `automatyzacje`, `konta`, `skrzynki`, `wersjonowanie`, `synchronizacja`,
`przestrzen_mb`; dzienny limit wysyłki poczty jest w katalogu planów, ale nie w tej mapie, do decyzji
o limitach planu w Nexus Mail) egzekwuje aplikacja. **`synchronizacja` to synchronizacja plików konta z komputerem w Nexusie**;
Sync Nexus One (zakładki, hasła) i skrzynka Nexus Mail działają w każdym planie niezależnie od tego limitu.

## 4. Rozliczenie pracy: kredyty

- Przed zleceniem: `POST /api/dostep/konta/{sub}/kredyty/przed-zleceniem` → `{"wystarczy": bool, "kredyty": {...}}`.
- Po pracy: `POST /api/dostep/konta/{sub}/kredyty/obciazenia` z `klucz` (unikalny w aplikacji, `[A-Za-z0-9:._-]`),
  `kredyty` (≥ 1), `opis`, opcjonalnie `przebieg` i `szczegoly`. Ten sam `klucz` drugi raz niczego nie zmienia
  (`powtorzone: true`). Saldo nie schodzi poniżej zera. Zablokowane konto nadal płaci za zakończoną pracę.
- Gdy obciążenie wyczerpuje dostęp, Home wysyła klientowi jedną wiadomość e-mail (`dostep-wyczerpany`);
  aplikacja pokazuje komunikat o wyczerpanym dostępie i odsyła na stronę Plan i płatności.
- Odpowiedź `402` dla zlecenia bez środków to decyzja aplikacji; komunikaty: `platnosci/KREDYTY.md`.

## 5. Usunięcie konta i dane aplikacji

Usunięcie konta w Home zapisuje w kolejce wpis dla serwera Sync Nexus One (`POST <sync>/wewnetrzne/konta/<sub>/usun`,
umowa `sync`); Nexus i Nexus Mail dowiadują się o usunięciu i blokadzie przez pytanie o dostęp (`konto_nieznane`,
`konto_nieaktywne`) i kasują dane konta po swojej stronie. Aplikacja, która przechowuje dane konta, **musi** obsłużyć
te dwa powody odmowy, bo Home nie wywołuje aplikacji zwrotnie.

## 6. Wejście z panelu konta

Panel konta (`/konto#aplikacje`) i `GET /api/konto/aplikacje` pokazują, czy aplikacja jest dostępna i pod jakim
adresem; to jedyne miejsce, które Home zna adres wejścia aplikacji. Zmiana stanu aplikacji na „dostępna” to wpis
w konfiguracji etapu i przeładowanie, bez zmiany kodu strony.
