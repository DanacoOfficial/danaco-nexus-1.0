# serwery

Serwery do projektów klientów, uruchamiane na żądanie (instancja w katalogu projektu, tylko 127.0.0.1): bazy, wyszukiwarki, kolejki, poczta testowa, CalDAV, VPN, podgląd ekranu, SonarQube. Infrastruktura samego Nexusa leży poza tym katalogiem, w `/danaco/uslugi`.

| Katalog | Do czego |
|---|---|
| `caddy/` | Serwer WWW i odwrotne proxy Caddy z automatycznym HTTPS (na serwerze jako danaco-caddy). |
| `frankenphp/` | Serwer aplikacji PHP 8.5 na Caddy; takze php-cli (frankenphp php-cli). |
| `languagetool/` | LanguageTool 6.6 (wersja i SHA-256 w `languagetool/WERSJA`): pisownia, gramatyka i interpunkcja, takze po polsku; polecenie `languagetool` (nakladka w bin). Osobna kopia narzedzi agenta - usluga danaco-nexus-languagetool (127.0.0.1:8010) ma wlasna w /danaco/uslugi. Wprost: /danaco/programy/kod/java/jdk-21/bin/java -jar /danaco/programy/serwery/languagetool/languagetool-commandline.jar -l pl-PL plik.txt. |
| `postgresql/` | PostgreSQL 18: serwer bazy danych (zwykle przez pg_ctl albo usluge systemd). |
| `qdrant/` | Wektorowa baza danych do wyszukiwania semantycznego i RAG. |
| `tika/` | Wykrywa format i wyciaga tresc oraz metadane pliku. Wprost: /danaco/programy/kod/java/jdk-21/bin/java -jar /danaco/programy/serwery/tika/tika-app-4.0.0.jar --text plik.pdf. |
| `valkey/` | Serwer Valkey (zgodny z Redis): pamiec podreczna, kolejki, sesje. |
| `novnc/` | Podgląd ekranu X w przeglądarce: x11vnc, websockify, noVNC (pakiety apt, tu tylko opis). |
| `sonarqube/` | SonarQube Community Build: serwer analizy jakości kodu na żądanie (`sonarqube KATALOG PORT`); skaner w `kod/sonar-scanner`. |
| `syncthing/` | Synchronizacja katalogów z urządzeniami użytkownika, instancja per użytkownik (pakiet apt, tu tylko opis). |
| `imgproxy/` | Serwer obrazow na zadanie (libvips): skalowanie, smart crop, AVIF/WebP; instancja per projekt. |
