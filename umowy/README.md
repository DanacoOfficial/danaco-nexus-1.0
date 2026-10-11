# Umowy między aplikacjami

Każda umowa to specyfikacja OpenAPI z testami zgodności. Aplikacja udostępniająca API sprawdza w bramce, że zmiana
nie łamie umowy; aplikacje korzystające sprawdzają, że działają z wersją z produkcji.

| Katalog | Udostępnia | Korzystają | Co |
|---|---|---|---|
| `konta/` | Nexus Home | Nexus, Nexus One, Nexus Mail | logowanie OIDC (klienci wszystkich aplikacji, w tym Nexus Mail), dostęp, rozliczenie i kredyty |
| `sync/` | Nexus One Sync | Nexus Home | usuwanie danych Sync konta usuniętego w Nexus Home oraz widok i czyszczenie danych Sync w panelu konta |
| `rodzina-firma/` | Nexus | Nexus Home, Nexus One | zasady profilu przeglądarki, katalog zasad organizacji oraz rodziny i organizacje zarządzane z panelu konta Nexus Home |

Nexus Mail nie ma osobnej umowy: korzysta wyłącznie z umowy `konta/` (klienci i zakres `nexus.mail`).
