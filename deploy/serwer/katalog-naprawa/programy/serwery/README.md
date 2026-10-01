# serwery

Serwery do projektów klientów, uruchamiane na żądanie (instancja w katalogu projektu, tylko 127.0.0.1): bazy, wyszukiwarki, kolejki, poczta testowa, CalDAV, VPN, podgląd ekranu, SonarQube. Infrastruktura samego Nexusa leży poza tym katalogiem, w `/danaco/uslugi`.

| Katalog | Do czego |
|---|---|
| `caddy/` | Serwer WWW i odwrotne proxy Caddy 2.11.4 z automatycznym HTTPS; `caddy-limit` ma moduł rate_limit (wersja i sumy w `caddy/WERSJA`). Osobna kopia narzedzi agenta - brama danaco-caddy dziala z /danaco/uslugi/caddy. |
| `frankenphp/` | Serwer aplikacji PHP 8.5 na Caddy; takze php-cli (frankenphp php-cli). Wersja i sumy w `frankenphp/WERSJA`; osobna kopia narzedzi agenta - chmura danaco-nexus-chmura dziala z /danaco/uslugi/frankenphp. |
| `languagetool/` | LanguageTool 6.6 (wersja i SHA-256 w `languagetool/WERSJA`): pisownia, gramatyka i interpunkcja, takze po polsku; polecenie `languagetool` (nakladka w bin). Osobna kopia narzedzi agenta - usluga danaco-nexus-languagetool (127.0.0.1:8010) ma wlasna w /danaco/uslugi. Wprost: /danaco/programy/kod/java/jdk-21/bin/java -jar /danaco/programy/serwery/languagetool/languagetool-commandline.jar -l pl-PL plik.txt. |
| `postgresql/` | PostgreSQL 18.6: serwer bazy danych i narzedzia (psql, pg_dump, pg_ctl...; nakladki w bin ustawiaja biblioteki). Wersja i sumy w `postgresql/WERSJA`; osobna kopia narzedzi agenta - baza Nexusa danaco-nexus-postgres dziala z /danaco/uslugi/postgresql. |
| `qdrant/` | Wektorowa baza danych do wyszukiwania semantycznego i RAG (Qdrant 1.19.1). Wersja i sumy w `qdrant/WERSJA`; osobna kopia narzedzi agenta - danaco-nexus-qdrant dziala z /danaco/uslugi/qdrant. |
| `tika/` | Wykrywa format i wyciaga tresc oraz metadane pliku. Wprost: /danaco/programy/kod/java/jdk-21/bin/java -jar /danaco/programy/serwery/tika/tika-app-4.0.0.jar --text plik.pdf. |
| `valkey/` | Serwer Valkey 9.1.2 (zgodny z Redis): pamiec podreczna, kolejki, sesje. Wersja i sumy w `valkey/WERSJA`; osobna kopia narzedzi agenta - danaco-nexus-valkey dziala z /danaco/uslugi/valkey. |
| `novnc/` | Podgląd ekranu X w przeglądarce: x11vnc, websockify, noVNC (pakiety apt, tu tylko opis). |
| `sonarqube/` | SonarQube Community Build: serwer analizy jakości kodu na żądanie (`sonarqube KATALOG PORT`); skaner w `kod/sonar-scanner`. |
| `syncthing/` | Synchronizacja katalogów z urządzeniami użytkownika, instancja per użytkownik (pakiet apt, tu tylko opis). |
| `imgproxy/` | Serwer obrazow na zadanie (libvips): skalowanie, smart crop, AVIF/WebP; instancja per projekt. |
