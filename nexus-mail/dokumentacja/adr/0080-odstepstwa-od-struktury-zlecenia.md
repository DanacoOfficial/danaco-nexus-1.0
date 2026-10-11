# ADR-0080: Odstępstwa od struktury zlecenia: jedno repozytorium i brama Caddy

- Status: przyjęta (zapis stanu; odstępstwa wprowadzono wcześniej bez ADR)
- Data: 2026-10-11
- Dotyczy: `CLAUDE.md`, `infrastruktura/compose/caddy/Caddyfile`, `zlecenie.md` rozdz. 5

## Kontekst

Zlecenie (rozdz. 5, Definicja Ukończenia) wymaga sześciu repozytoriów (klienci, serwer, konta, asystent, administracja, infrastruktura) i bramy Nginx. W
wykonaniu powstało jedno repozytorium `nexus-mail` z pięcioma składnikami w katalogach, a bramą jest Caddy. Odstępstwa nie miały ADR.

## Rozważone warianty

| Kryterium | Sześć repozytoriów | Jedno repozytorium, składniki w katalogach |
|---|---|---|
| Zgodność ze zleceniem | tak | nie |
| Spójność wydań na jednym hoście (jedna bramka wydania) | wymaga koordynacji wersji | jedna wersja |
| Wspólne pakiety (`bff`, kontrakty) | publikowane pakiety | przestrzenie robocze |
| Brama: Nginx | ręczne certyfikaty | — |
| Brama: Caddy | — | ACME i certyfikaty na żądanie dla domen klientów (ADR-0035) |

## Decyzja

Zostaje jedno repozytorium z katalogami `aplikacja/`, `serwer/`, `asystent/`, `administracja/`, `infrastruktura/` (konta wyłącznie w Nexus Home, ADR-0031).
Brama to Caddy: certyfikaty na żądanie dla nazw usług domen klientów wymagają mechanizmu `on_demand_tls`, którego Nginx nie ma w podstawowej postaci.

## Konsekwencje

- Zapis nie jest decyzją właściciela; jeśli właściciel zażąda sześciu repozytoriów, podział katalogów jest gotowy do wydzielenia.
- Wskazania „repozytorium” w zleceniu odczytuje się jako „składnik w katalogu”.
