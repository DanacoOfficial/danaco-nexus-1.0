# PRD — Nexus Mail

## Problem i cel

Ekosystem Nexus potrzebuje własnego systemu komunikacji na poziomie Outlook + Exchange Online, Gmail +
Workspace, Proton, Fastmail: poczta, kalendarz, zadania, kontakty i notatki, z kontami w domenie
`danaco-nexus.pl` i domenach klientów, dostępne w przeglądarce, na komputerze i telefonie, z asystentem AI,
który nie wynosi poczty poza kontrolę użytkownika.

## Użytkownicy

| Persona | Potrzeby | Główne powierzchnie |
|---|---|---|
| Osoba prywatna | darmowa skrzynka `@danaco-nexus.pl`, bezpieczeństwo konta (w panelu konta Nexus Home), aplikacje mobilne | Account Center, webmail, mobile |
| Pracownik firmy | poczta i kalendarz w domenie firmy, zaproszenia, współdzielenie | webmail, desktop, mobile |
| Administrator organizacji | domeny, użytkownicy, role, audyt, ślad wiadomości | portal administratora |
| Operator platformy | wdrożenie, monitoring, doręczalność, raporty DMARC | `infrastruktura`, runbook |

## Zakres (funkcje)

| Obszar | Wymagania | Realizacja |
|---|---|---|
| Serwer | SMTP/Submission, IMAP, POP3, JMAP, CalDAV, CardDAV, ManageSieve; DKIM (RSA+Ed25519), SPF, DMARC, ARC, MTA-STS, TLS-RPT, DANE; antyspam, antywirus; bez limitów wysyłania i odbierania zależnych od planu (ADR-0101) | Stalwart 0.16.24 + plan (ADR-0001) |
| Webmail | lista wirtualizowana, wątki, czytnik z bezpiecznym HTML, edytor HTML z szablonami, tożsamościami i podpisami, foldery użytkownika, kategorie, przypięcia, flagi z terminem, odkładanie, akcje zbiorcze, wyszukiwanie z operatorami (w tym `label:`), reguły Sieve z wieloma warunkami i autoresponder, delegacje i „wyślij jako”, opóźniona wysyłka i cofnięcie, potwierdzenia odczytu, druk i źródło wiadomości, skróty klawiszowe z własnymi przypisaniami, praca offline | `aplikacja/apps/web` (F7; ADR-0050…0055) |
| Moduły | Kalendarz (widoki dzień/tydzień/miesiąc/agenda, wiele kalendarzy i udostępnianie, powtarzanie z wyjątkami, strefy, iTIP/iMIP z odpowiedzią „może” i propozycją terminu, wolny/zajęty i asystent planowania, sale i zasoby, strony rezerwacji, przypomnienia, import i eksport ICS, subskrypcje adresów URL), Zadania, Kontakty (katalog organizacji, grupy, vCard i CSV, duplikaty, zdjęcia), Notatki, praca offline z synchronizacją przyrostową | F8 (ADR-0002, ADR-0060…0063; ADR-0015 zastąpiony) |
| Konto | rejestracja, weryfikacja e-mail, MFA, urządzenia i sesje, usunięcie konta, captcha — w Nexus Home (Account Center nie ma ekranów MFA ani captcha); skrzynkę osobistą zakłada Home przy rejestracji (ADR-0100), a aliasy i eksport są w Account Center | Nexus Home (ADR-0031), Account Center (F6, F10) |
| Samoobsługa | skrzynki, aliasy, grupy, własne domeny z kreatorem DNS | Account Center + control-plane (ADR-0022) |
| Wielokontowość | wiele kont i skrzynek udostępnionych Nexus w jednym kliencie; dowolny IMAP/SMTP, Gmail i M365 (OAuth) w klientach natywnych | ADR-0010, ADR-0023 (konta Nexus zrealizowane w webmailu; konta zewnętrzne — `dokumentacja/blokady.md`) |
| Nexus (asystent) | streszczenia, szkice odpowiedzi, ton, tłumaczenie, szybkie odpowiedzi, klasyfikacja, wydarzenia i zadania z poczty, pytania do skrzynki, pomoc w redaktorze; wyłącznie przez asystenta Nexusa, akcje po potwierdzeniu | ADR-0024, ADR-0073 (F12) |
| Administracja | RBAC 4 role, domeny, użytkownicy, audyt, ślad wiadomości | ADR-0025 (F13) |
| Aplikacje | desktop Windows/macOS/Linux (Tauri), Android/iOS (Expo) | F11 |
| Marka | logo spójne z Nexus, design system z 4 motywami (Light, Dark, AMOLED, Midnight), WCAG 2.2 AA | ADR-0009, ADR-0013 |

## Wymagania niefunkcjonalne

| Obszar | Wymaganie | Stan |
|---|---|---|
| Bezpieczeństwo | OWASP ASVS 5.0 L2; zero High/Critical w skanach | `dokumentacja/bezpieczenstwo/README.md` |
| Prywatność | logi bez treści i danych osobowych; poczta do asystenta Nexusa tylko na żądanie, rozmowa incognito | ADR-0024, ADR-0073 |
| Jakość | pokrycie ≥ 95% linii i gałęzi; E2E na żywym stosie | bramka lokalna wydania (ADR-0038); scenariusze E2E w `dokumentacja/testy-e2e.md` |
| Wydajność | przyjęcie poczty ≥ 30 wiad./s na hoście; p95 stron < 500 ms | `dokumentacja/wydajnosc/` (39,9 wiad./s; p95 35 ms) |
| Dostępność | brak kopii zapasowych produkcji (decyzja właściciela); powrót do poprzedniej wersji aplikacji jednym poleceniem | `dokumentacja/dr.md` |
| Dostępność cyfrowa | WCAG 2.2 AA (kontrast sprawdzany automatycznie, nawigacja klawiaturą) | design system |

## Miary sukcesu

- Odsetek wiadomości przyjętych przez Gmail/Outlook bez folderu spam ≥ 98% po rozgrzaniu IP.
- Czas od rejestracji do pierwszej wysłanej wiadomości < 3 min.
- Zero incydentów wycieku treści poczty; zero znalezisk High/Critical w kolejnych wydaniach.

## Poza zakresem pierwszego wydania

Wymiana EWS z Exchange on-premises (kontrakt adaptera bez wdrożenia), podpis aplikacji desktop i iOS oraz
publikacja w sklepach (zależne od kont deweloperskich — `dokumentacja/blokady.md`). E2E OpenPGP i S/MIME obejmuje web, desktop i
mobile (w tej kolejności; decyzja o pełnym zakresie).
