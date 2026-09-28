# W2b-4 — sekret logowania jednokrotnego do Nextcloud: integracja i test

Do scalenia przez koordynatora razem z szablonami usług pomocniczych z W2-4 (gałąź
`przeprowadzka/w2-04`, dziś na `przeprowadzka/integracja`). Gałąź `przeprowadzka/w2b-4`, rewizja
bazowa `edc5c4e`. Plan: W2b pkt 4, ustalenie przeglądu K-07.

## Problem

Caddy hosta w bloku `cloud.danaco-nexus.pl` usuwa `X-Nexus-User` od klienta i dokłada go
z `forward_auth` (`/api/auth/sso`). Serwer chmury (FrankenPHP, 127.0.0.1:8940) przyjmuje jednak
ten nagłówek od każdego, kto do niego dojdzie, np. z piaskownicy z siecią hosta. user_saml
w trybie `environment-variable` loguje wtedy wskazane konto (`HTTP_X_NEXUS_USER`) i nie ma pola
na sekret, więc `deploy/chmura/konfiguracja.sh` zostaje bez zmian.

## Co zmienia gałąź

| Plik | Zmiana |
|---|---|
| `deploy/caddy/danaco-nexus.caddy` (blok `cloud`) | `request_header -X-Nexus-Sekret` obok `-X-Nexus-User`; w `reverse_proxy 127.0.0.1:8940` wpis `header_up X-Nexus-Sekret {file./etc/danaco/chmura-sso-sekret}` |
| `deploy/chmura/sso-sekret.caddy` (nowy) | fragment dla bloku witryny serwera chmury; argument `{args[0]}` to bezwzględna ścieżka pliku sekretu |
| `deploy/chmura/sprawdz-sso-sekret.sh` (nowy) | test curl dla koordynatora |
| `docs/architektura/STAN-OBECNY.md` | akapit w „Logowanie jednokrotne do chmury” |

`deploy/chmura/Caddyfile` (stary serwer czyta go na żywo) jest bez zmian:
`git diff edc5c4e -- deploy/chmura/Caddyfile` jest pusty.

### Działanie fragmentu `sso-sekret.caddy`

```caddy
route {
	@sso_bez_sekretu {
		not {
			vars {http.request.header.X-Nexus-Sekret} {file.{args[0]}}
			not vars {file.{args[0]}} ""
		}
	}
	request_header @sso_bez_sekretu -X-Nexus-User
	request_header -X-Nexus-Sekret
}
```

- `X-Nexus-User` dociera do PHP tylko wtedy, gdy plik sekretu ma treść i `X-Nexus-Sekret` jest
  jej równy. Brak pliku, pusty plik, brak nagłówka, zły sekret albo dwa nagłówki
  `X-Nexus-Sekret` (Caddy łączy je przecinkiem) usuwają `X-Nexus-User`.
- `X-Nexus-Sekret` jest usuwany zawsze, więc PHP go nie widzi.
- `{file.*}` czyta plik przy każdym żądaniu i obcina końcowy znak nowego wiersza. Zmiana sekretu
  działa bez przeładowania.
- Dopasowanie przez `vars`, a nie `expression`. CEL nie przyjmuje skrótu `{file./ścieżka}`,
  bo `/` nie należy do nazwy placeholdera. Funkcja `ph(req, …)` działa, ale nie jest opisana
  w dokumentacji.
- `route` utrzymuje kolejność: najpierw warunkowe usunięcie użytkownika, potem sekretu. W JSON
  po `adapt` trasa stoi przed `php` (patrz niżej).

## Pliki sekretu na ns341156 (W4 pkt 3, przed pierwszym startem chmury i Caddy)

Jeden sekret w dwóch plikach o tej samej treści:

| Plik | Właściciel, prawa | Kto czyta |
|---|---|---|
| `/etc/danaco/chmura-sso-sekret` | `root:caddy`, 0640 | Caddy hosta (`header_up`) |
| `/danaco/nexus/aplikacja/produkcja/konfiguracja/chmura/sso-sekret` | `danaco-nexus`, 0600 | serwer chmury (`sso-sekret.caddy`) |

Polecenie jest idempotentne: nie zmienia istniejącego sekretu i zawsze odtwarza kopię Caddy
z pliku konta usług. Sekret nie trafia do argumentów procesów:

```bash
K=/danaco/nexus/aplikacja/produkcja/konfiguracja/chmura
sudo -u danaco-nexus sh -c '
  set -eu; umask 077; mkdir -p "$1"
  [ -s "$1/sso-sekret" ] || openssl rand -hex 32 > "$1/sso-sekret"
  chmod 600 "$1/sso-sekret"
' sh "$K"
sudo install -d -m 0755 /etc/danaco
sudo -u danaco-nexus cat "$K/sso-sekret" | sudo install -o root -g caddy -m 0640 /dev/stdin /etc/danaco/chmura-sso-sekret
sudo -u danaco-nexus cat "$K/sso-sekret" | sudo cmp - /etc/danaco/chmura-sso-sekret
```

Wymiana sekretu: nowy `openssl rand -hex 32 >` do pliku konta usług, potem to samo polecenie.
Przeładowanie nie jest potrzebne. Między zapisem obu plików logowanie jednokrotne przez chwilę
nie działa (zamknięte przy awarii), a hasła aplikacji i WebDAV działają dalej.

## Integracja z szablonem chmury z W2-4

Fragment trzeba wstawić do bloku witryny w `deploy/chmura/Caddyfile.szablon`. Test
`backend/tests/test_uslugi_pomocnicze.py` (na `integracja`) ma jednak dwa warunki, których
zwykły dopisany wiersz nie spełnia:

1. szablon z wartościami ns3066572 ma dać bajt w bajt `deploy/chmura/Caddyfile`, a wiersz
   `import` musiałby się pojawić także tam;
2. z wartościami ns341156 każda ścieżka `/danaco/…` ma zaczynać się od
   `/danaco/nexus/aplikacja/produkcja/dane/`, a sekret leży w `konfiguracja/`.

Recepta, sprawdzona na kopii plików z `przeprowadzka/integracja` (renderer, szablon i oba pliki
wartości w katalogu roboczym):

**a) `deploy/serwer/renderuj.py` — wiersz warunkowy `{{?NAZWA}}`**, jak `@?NAZWA@`
w `deploy/systemd/renderuj.py`. Brak NAZWA w pliku wartości to błąd, pusta wartość usuwa
wiersz razem z `\n`:

```diff
+WARUNEK = re.compile(r"\{\{\?(" + NAZWA.pattern + r")\}\}")
+
+
+def wiersze_warunkowe(tekst: str, wartosci: dict[str, str]) -> str:
+    """``{{?NAZWA}}`` na początku wiersza: wiersz zostaje (bez znacznika), gdy NAZWA ma wartość.
+
+    Brak NAZWA w pliku wartości to błąd, jak dla zwykłego symbolu; pusta wartość usuwa wiersz
+    razem ze znakiem nowego wiersza — tak szablon daje bajt w bajt plik bez tego wiersza.
+    """
+    wynik = []
+    for numer, wiersz in enumerate(tekst.splitlines(keepends=True), start=1):
+        warunek = WARUNEK.match(wiersz)
+        if warunek is None:
+            wynik.append(wiersz)
+            continue
+        if warunek.group(1) not in wartosci:
+            raise BladSzablonu(f"wiersz {numer}: brak wartości: {warunek.group(1)}")
+        if wartosci[warunek.group(1)]:
+            wynik.append(wiersz[warunek.end() :])
+    return "".join(wynik)
+
+
 def renderuj(tekst: str, wartosci: dict[str, str]) -> str:
+    tekst = wiersze_warunkowe(tekst, wartosci)
     brakujace: set[str] = set()
```

Do tego akapit o składni w docstringu modułu. `{{?…}}` w środku wiersza nadal zatrzymuje
renderowanie („bez poprawnego symbolu”).

**b) `deploy/chmura/Caddyfile.szablon`** — jeden wiersz po `bind 127.0.0.1` (znacznik
w kolumnie 0, tabulator za nim):

```diff
 http://127.0.0.1:8940, http://localhost:8940 {
 	bind 127.0.0.1
+{{?CHMURA_SSO_SEKRET}}	import sso-sekret.caddy {{CHMURA_SSO_SEKRET}}
 	root * {{DANE}}/nextcloud/nextcloud
```

**c) pliki wartości:**

```
# deploy/serwer/wartosci/ns3066572.txt
# Logowanie jednokrotne do chmury bez sekretu (pusta wartość usuwa wiersz importu).
CHMURA_SSO_SEKRET=

# deploy/serwer/wartosci/ns341156.txt
# Plik sekretu logowania jednokrotnego do chmury (deploy/chmura/sso-sekret.caddy).
CHMURA_SSO_SEKRET=/danaco/nexus/aplikacja/produkcja/konfiguracja/chmura/sso-sekret
```

**d) `test_uslugi_pomocnicze.py`** — w `test_wartosci_ns341156_daja_uklad_nowego_serwera`
dopuścić też prefiks `/danaco/nexus/aplikacja/produkcja/konfiguracja/`. Warto dopisać testy:
`{{?X}}` z pustą wartością usuwa wiersz, z wartością zostawia go bez znacznika, bez wpisu
kończy się błędem, a wynik ns341156 dla chmury zawiera `import sso-sekret.caddy`.

Wynik sprawdzenia recepty:

- ns3066572: `cmp` z `deploy/chmura/Caddyfile` — identyczne;
- ns341156: względem wyniku ns3066572 zmieniają się tylko ścieżki danych i dochodzi wiersz
  `	import sso-sekret.caddy /danaco/nexus/aplikacja/produkcja/konfiguracja/chmura/sso-sekret`;
- plik wartości bez `CHMURA_SSO_SEKRET` daje kod 2 („wiersz 29: brak wartości”);
- renderer bez punktu a) odrzuca szablon z b) kodem 2, więc nie wyrenderuje go po cichu źle.

**e) kopia fragmentu.** `import sso-sekret.caddy` jest względny: Caddy szuka go w katalogu
wyrenderowanego `Caddyfile`, nie w katalogu roboczym procesu (sprawdzone `adapt` z `cwd=/`).
Obok `…/konfiguracja/chmura/Caddyfile` musi więc leżeć `…/konfiguracja/chmura/sso-sekret.caddy`
(kopia `deploy/chmura/sso-sekret.caddy`, danaco-nexus, 0640). `instalacja.sh` na `integracja`
nie renderuje jeszcze plików chmury do `konfiguracja/`. Tam, gdzie powstanie ten krok (W2c albo
koordynator), trzeba kopiować oba pliki razem. Bez fragmentu FrankenPHP nie wystartuje
(`import`: brak pliku), więc nie da się go pominąć po cichu.

**Bez zmian:** jednostka `danaco-nexus-chmura.service` (szablon W2-3), bo `ProtectSystem=strict`
pozwala czytać `konfiguracja/`, a plik jest czytany w czasie żądania. Bez zmian zostaje też
`deploy/chmura/konfiguracja.sh`.

## Caddy hosta (`deploy/caddy/danaco-nexus.caddy`)

- Na ns341156 plik `/etc/danaco/chmura-sso-sekret` jest **wymagany**, bo bez niego logowanie
  jednokrotne do chmury nie działa. Serwer chmury z fragmentem odrzuca wtedy `X-Nexus-User`,
  a hasła aplikacji i WebDAV działają dalej. Do kontroli `deploy/serwer/sprawdz.sh` warto dodać
  test na istnienie pliku, jego niepustą treść i zgodność z plikiem konta usług.
- Bez pliku konfiguracja nadal się ładuje, bo `{file.*}` to placeholder czasu żądania, a nie
  `import`. `X-Nexus-Sekret` jest wtedy pusty, a Caddy zapisuje przy każdym żądaniu chmury
  błąd `placeholder: failed to read file`. Tak zadziała kopia tego pliku na starym serwerze,
  gdyby ktoś ją tam wgrał: stary serwer chmury sekretu nie sprawdza, więc logowanie działa
  jak dziś. Dziennik zaśmiecą jednak błędy, więc na starym serwerze lepiej kopii nie
  aktualizować.
- `request_header -X-Nexus-Sekret` usuwa sekret podany przez klienta. `header_up` jest tylko
  w `reverse_proxy 127.0.0.1:8940`, więc sekret nie trafia do `forward_auth` (API Nexusa).

## Test (koordynator, na ns341156 po starcie chmury)

```bash
deploy/chmura/sprawdz-sso-sekret.sh --sprawdz                      # plan bez żądań
deploy/chmura/sprawdz-sso-sekret.sh --dziennik /danaco/nexus/…/logi/sprawdz-sso-sekret.log
# kontrola dodatnia (zakłada sesję Nextcloud konta admin):
sudo -u danaco-nexus deploy/chmura/sprawdz-sso-sekret.sh \
  --z-sekretem /danaco/nexus/aplikacja/produkcja/konfiguracja/chmura/sso-sekret
```

- Odpowiada to `curl -H 'X-Nexus-User: admin' http://127.0.0.1:8940/index.php/apps/files/`
  → strona logowania.
- Skrypt nie szuka konkretnego adresu strony logowania, bo przy user_saml z kilkoma sposobami
  logowania może to być wybór sposobu. Wysyła trzy żądania z podążaniem za przekierowaniami:
  a) bez nagłówków, b) `X-Nexus-User: admin`, c) to samo ze złym `X-Nexus-Sekret`.
- Wynik dobry (kod 0): b i c dają ten sam kod HTTP i adres końcowy co a, a a nie jest stroną
  plików.
- Kod 1 z adresami w dzienniku oznacza, że nagłówek dociera do PHP. Gdyby adresy różniły się
  tylko losowym parametrem, trzeba je porównać ręcznie.
- Z `--z-sekretem` wynik z poprawnym sekretem musi różnić się od a.

Sprawdzone tutaj, na starym serwerze bez ruszania usług: FrankenPHP v1.12.7 i Caddy v2.11.4
na portach 1895x w katalogu roboczym, atrapa `index.php` przekierowuje bez nagłówka na
`/index.php/login`, a z nagłówkiem zwraca „pliki”:

| Konfiguracja | a | b | c | d (dobry sekret) | Kod |
|---|---|---|---|---|---|
| wyrenderowany Caddyfile ns341156 + fragment | login | login | login | pliki | 0 |
| ten sam bez wiersza `import` (jak dziś) | login | pliki | pliki | — | 1 |

Na tej samej parze sprawdzone także:

- pełna ścieżka przez atrapę Caddy hosta z wierszami bloku `cloud`: przeglądarka dostaje konto
  z `forward_auth`, a podrobione `X-Nexus-User` i `X-Nexus-Sekret` od klienta nie przechodzą;
- brak pliku po stronie chmury albo Caddy hosta, pusty plik i pusty nagłówek usuwają
  `X-Nexus-User`;
- nie przechodzą: dwa nagłówki sekretu, sekret z dopisanym znakiem, bez ostatniego znaku,
  w cudzysłowie i wielkimi literami. Spacje na brzegach wartości obcina już parser HTTP, więc
  sekret ze spacją przechodzi; nie osłabia to ochrony.

## JSON po `adapt` (kryterium: bez poprawnego sekretu `X-Nexus-User` nie dociera do PHP)

Wyrenderowany Caddyfile ns341156 (ścieżki podmienione na katalog roboczy `<E>`) + fragment,
`frankenphp adapt` z `cwd=/`. Kolejność tras w bloku witryny: `vars`(root), `headers`,
`headers+request_body`, `static_response`×2, `rewrite`, **`encode`+`subroute` (fragment)**,
`static_response`, `static_response`, `rewrite`, **`php`**, `file_server`. Fragment:

```json
{
 "handler": "subroute",
 "routes": [
  {
   "handle": [{"handler": "headers", "request": {"delete": ["X-Nexus-User"]}}],
   "match": [{"not": [{
     "not": [{"vars": {"{file.<E>/konf/chmura/sso-sekret}": [""]}}],
     "vars": {"{http.request.header.X-Nexus-Sekret}": ["{file.<E>/konf/chmura/sso-sekret}"]}
   }]}]
  },
  {"handle": [{"handler": "headers", "request": {"delete": ["X-Nexus-Sekret"]}}]}
 ]
}
```

Caddy hosta: `caddy adapt` kopii `deploy/caddy/danaco-nexus.caddy` z importem
`/etc/danaco/przedsionek-haslo` podmienionym na atrapę daje kod 0. W bloku `cloud` kolejno:
`delete X-Nexus-User`, `delete X-Nexus-Sekret`, `forward_auth` (`copy_headers X-Nexus-User`),
potem `reverse_proxy` z:

```json
{"request": {"set": {"X-Nexus-Sekret": ["{file./etc/danaco/chmura-sso-sekret}"]}}}
```

## Ustalenia przy okazji

- **FrankenPHP pomija nagłówki z podkreśleniem.** Nazwy `X_Nexus_User`, `X-Nexus_User`
  i `x_nexus-user` nie dają `HTTP_X_NEXUS_USER` (sprawdzone na v1.12.7), więc obejście przez
  podkreślenie nie działa ani przez Caddy hosta, ani bezpośrednio.
- **Wartość nagłówka nie jest rozwijana jako placeholder.** `X-Nexus-Sekret: {file./…/sso-sekret}`
  od klienta nie przechodzi.
- **Porównanie nie jest w stałym czasie** (`vars` porównuje zwykłe napisy). Dopuszczalne:
  pętla zwrotna i sekret o 64 znakach szesnastkowych.
- **Chmura pod domeną na starym serwerze zwraca pustą stronę — osobna usterka, poza tym
  zadaniem.** `curl https://cloud.danaco-nexus.pl/` daje HTTP 200 z `content-length: 0`
  (bez nagłówków Nextcloud). Przyczyna: `reverse_proxy` Caddy hosta przekazuje
  `Host: cloud.danaco-nexus.pl`, a witryna serwera chmury ma adresy tylko `127.0.0.1`
  i `localhost`. Żadna trasa nie pasuje, więc Caddy odpowiada pustym 200 (odtworzone na atrapie).
  - Dotyczy też ns341156 z szablonem W2-4. Logowanie jednokrotne przez domenę nie zadziała
    niezależnie od sekretu.
  - Naprawa do decyzji koordynatora: `header_up Host {upstream_hostport}` w tym samym
    `reverse_proxy` bloku `cloud`. Nextcloud powinien wtedy wziąć domenę z `X-Forwarded-Host`,
    bo 127.0.0.1 jest w `trusted_proxies`, ale tego tutaj nie sprawdzono. Druga możliwość:
    domena chmury w adresie witryny serwera chmury (szablon W2-4).
  - Przed zmianą warto sprawdzić to na przedsionku.
