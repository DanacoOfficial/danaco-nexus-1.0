# Wdrożenie Nexusa

## Cel

Wszystko, co instaluje i konfiguruje Nexusa na serwerze: instalacja, szablony usług, zapis kluczy, wydania, SEO, wzorzec strony.

## Kto korzysta

Administrator serwera i skrypty wydań.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `android/` | budowa i kontrola podpisu APK | zespół (git) | tak |
| `chmura/` | Chmura (Nextcloud na FrankenPHP) | zespół (git) | tak |
| `claude/` | deploy/claude — konfiguracja Claude Code CLI agenta Nexusa | zespół (git) | tak |
| `jednostki/` | odwołanie do szablonów jednostek procesów pomocniczych, replik API i procesu roboczego (szablony leżą w platformie) | zespół (git) | tak |
| `lejek/` | Pulpit lejka: pliki historyczne (widoki zestawień); raport marży prowadzi Nexus Home | zespół (git) | tak |
| `poczta/` | Serwer poczty Stalwart (ns341156) | zespół (git) | tak |
| `postgres/` | szablony konfiguracji i role bazy PostgreSQL | zespół (git) | tak |
| `qdrant/` | szablon konfiguracji bazy wektorowej Qdrant | zespół (git) | tak |
| `seo/` | SEO: pomiar i czynności poza kodem | zespół (git) | tak |
| `strona-wzorzec/` | Wzorzec wyglądu strony produktu | zespół (git) | tak |
| `valkey/` | szablon konfiguracji Valkey | zespół (git) | tak |
| `wydania/` | Wydania: strefa robocza → przedsionek → produkcja | zespół (git) | tak |
| `instalacja.sh` | Instalacja i aktualizacja Danaco Nexus na serwerze ns341156 (bez Dockera) | zespół (git) | tak |
| `wdrozenie-kroczace.sh` | Wdrożenie kroczące: restart replik API i procesów po kolei z czekaniem na gotowość (`--sprawdz` tylko planuje) | zespół (git) | tak |
| `nexus-cli.sh` | Polecenia administracyjne Danaco Nexus z uprawnieniami usługi i konfiguracją etapu (`doctor`, `schemat`, `kolejka`, `porzadki` i inne) | zespół (git) | tak |
| `zapisz-klucz-google.sh` | Zapisuje klucz API Google Cloud dla rozmowy głosowej (google-api-key w katalogu sekretów etapu produkcji) | zespół (git) | tak |
| `zapisz-klucz-qdrant.sh` | Zakłada klucz API Qdranta: losowy klucz w dwóch plikach katalogu sekretów produkcji (Qdrant i Nexus) | zespół (git) | tak |
| `zapisz-klucz-semantic-scholar.sh` | Zapisuje klucz API Semantic Scholar dla modułu Research (semantic-scholar-key w katalogu sekretów etapu produkcji) | zespół (git) | tak |
| `zapisz-poczte.sh` | Dodaje (albo zastępuje) konto pocztowe modułu Poczta w dane/poczta.json; pozostałe konta zostają | zespół (git) | tak |
| `studio-projektowe-dostep.sh` | Nadaje kontu usługi stref (`danaco-srodowiska`) przejście do katalogu projektów etapu i odczyt jego drzewa (ACL), żeby studio projektowe mogło zamontować projekt klienta tylko do odczytu; uruchamiane przez sudo dla każdego etapu | zespół (git) | tak |
| `zapisz-token-qdrant-przedsionka.sh` | Token Qdranta przedsionka ograniczony do jego kolekcji: JWT HS256 podpisany kluczem API | zespół (git) | tak |
| `zapisz-token.sh` | Zapisuje token OAuth Claude Code CLI w profilu projektu | zespół (git) | tak |
| `uklad.sh` | układ katalogów etapów Nexusa dla skryptów (odpowiednik `backend/nexus/uklad.py`) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
