# Uwagi porcji W2b-1 (KR-2) dla koordynatora

Piaskownica procesu CLI agenta, terminala modułu Kod i `run_program` nie ma sieci hosta; internet
idzie wyłącznie przez pośrednika sieci (`backend/nexus/agent/posrednik_sieci.py`, klasa `Lacze`).

## 1. Wpis w `nexus.env` na ns341156

Do wspólnego pliku zmiennych (`PRODUKCJA_ENV_WSPOLNE` i `PRZEDSIONEK_ENV_WSPOLNE` z
`deploy/serwer/wartosci-ns341156.env`, gałąź `przeprowadzka/integracja`):

```
NEXUS_POSREDNIK_ADRESY_WLASNE=5.39.69.152,2001:41d0:8:8798::/64
```

Adresy interfejsów pośrednik odczytuje sam przy starcie (`/proc/net/fib_trie`,
`/proc/net/if_inet6`), ale interfejs pokazuje jeden adres IPv6, a nie całą pulę /64 serwera.
`NEXUS_PIASKOWNICA_SIEC` i `NEXUS_POSREDNIK_PORTY` zostają domyślne (`posrednik`, `80,443`).
Na starym serwerze wpis nie jest potrzebny — jego adresy (193.70.46.37, 2001:41d0:303:c25::)
pośrednik wykrywa z interfejsów.

## 2. Zgodność wsteczna na starym serwerze

- `piaskownica.dostepna()` sprawdza teraz `bwrap` bez `--share-net`, czyli także założenie
  własnej przestrzeni sieciowej. Jednostki w `deploy/systemd/` (baza i `przeprowadzka/integracja`)
  nie mają `RestrictNamespaces=`, `PrivateNetwork=`, `PrivateUsers=` ani `SystemCallFilter=`, więc
  nic w nich tego nie blokuje. Gdyby jednak przestrzeń sieciowa była na serwerze zablokowana
  (np. profil AppArmor usługi), `dostepna()` zwróci `False` i agent ruszy bez piaskownicy —
  dlatego po wdrożeniu sprawdzić w dzienniku procesu roboczego brak ostrzeżenia
  „Piaskownica agenta wyłączona: bwrap niedostępny”.
- Wyjście awaryjne: `NEXUS_PIASKOWNICA_SIEC=host` przywraca `--share-net` dla CLI i terminala Kod
  (stan sprzed KR-2); `run_program` zawsze idzie przez pośrednika, jak od d39246b.
- Pliki czytane na żywo przez stary serwer — bez zmian.

## 3. Sprawdzenia wykonane w porcji (stary serwer, bez pytest)

Skrypty w `.tmp/dowod/` worktree (poza repozytorium):

- `piaskownica_bez_sieci.py` — jedno polecenie z `piaskownica.polecenie()` (domyślne ustawienia):
  brak `--share-net`; `6335 brak`, `8930 brak`, `8940 brak`, podczas gdy z hosta 6335 odpowiada.
- `reguly_posrednika.py` — `dozwolony('5.39.69.152')` = False przy adresie na liście własnych,
  `8.8.8.8` = True; `CONNECT example.com:25`, `:8443` i `GET http://example.com:8080/` → 403
  „port … jest zablokowany”; `CONNECT 5.39.69.152:443` → 403; terminal Kod:
  `git ls-remote https://example.com:25/` i `https://5.39.69.152/` → „CONNECT tunnel failed,
  response 403”.
- `terminal_kod.py` — terminal Kod: `git ls-remote http://127.0.0.1:<port>/` do nasłuchu na
  hoście → „Failed to connect”.
- `internet_przez_posrednika.py` — z piaskownicy przez pośrednika: `git ls-remote` do GitHuba
  działa, `curl https://api.anthropic.com/` → HTTP 404 (połączenie z API modelu jest).

## 4. Do sprawdzenia przez koordynatora

- pytest: `test_programy.py`, `test_piaskownica.py`, `test_agent.py`, `test_kod_terminal.py`
  (nowe przypadki KR-2; `test_posrednik_przepuszcza_ruch_do_dozwolonych_adresow` dostał
  podmianę listy portów, bo serwer testowy słucha na porcie losowym);
- rozmowa z agentem na przedsionku dochodzi do modelu przez pośrednika (proces CLI w piaskownicy
  bez sieci hosta, `HTTPS_PROXY=http://127.0.0.1:3128`);
- `deploy/wydania/dym-izolacji.py --api https://<przedsionek> --adres-serwera 5.39.69.152` na
  ns341156 (W4 pkt 4): część „terminal Kod” oczekuje odrzucenia `bash -c`, braku połączenia
  z 127.0.0.1:8930/6335/8940 i odmowy 403 dla adresu serwera, portu 993 i portu 25.
