# Nexus One (wersja nexus-one2) — instalacja i sprawdzenie

## Windows
1. Uruchom instalator `dist/windows/NexusOne2-<wersja>-win-x64.exe` (instalacja dla bieżącego
   użytkownika, bez uprawnień administratora). Instalator nie jest jeszcze podpisany certyfikatem
   (BLOCKERS B-05) — Windows SmartScreen pokaże ostrzeżenie: „Więcej informacji” → „Uruchom mimo to”.
2. Przeglądarka instaluje się w `%LOCALAPPDATA%\Danaco\Nexus One`; skrót „Nexus One” w menu Start
   i na pulpicie. Nowsza wersja instaluje się na starszą (dane profilu zostają).
3. Pierwsze uruchomienie: strona powitalna → „Zaloguj się” → logowanie kontem Danaco Nexus
   (to samo konto co w aplikacji Nexus) → „Zalogowano”. Od tej chwili:
   - asystent (nowa karta, panel „Asystent Nexus”) to asystent Nexusa z tą samą historią,
   - panel „Nexus Cloud” to Twoje pliki Nexusa (przeglądanie, wysyłanie, edycja plików
     tekstowych, udostępnianie linkiem — także z prawem edycji, hasłem i datą wygaśnięcia;
     od 1003: nowy folder, zmiana nazwy, przenoszenie, kosz, wersje, ulubione),
   - panel asystenta ma „Historię” — te same rozmowy co w aplikacji Nexus, z kontynuacją (od 1003);
     spinacz przy polu rozmowy na nowej karcie dołącza pliki z Cloud albo z komputera,
   - zakładki, hasła i historia synchronizują się między przeglądarkami zalogowanymi tym kontem,
   - „Incognito” przy polu rozmowy: rozmowa nie zapisuje się w historii Nexusa (w oknie
     incognito przeglądarki zawsze),
   - nowa karta pokazuje „Dziś w kalendarzu” (kalendarz konta Nexus) i „Ostatnie w Cloud”,
     a tryb „Szukaj w plikach” przeszukuje Twoje pliki; u góry stan synchronizacji i miejsca
     w Cloud,
   - w pasku adresu `@nexus` + spacja + pytanie zadaje je asystentowi Nexusa (od wersji 1003).
4. Ustawienia Nexus (ikona koła zębatego na pasku modułów): strona lewa/prawa paska modułów
   i panelu, ukrywanie paska, zwijanie rozmowy na nowej karcie, ochrona przed niebezpiecznymi
   stronami, przeglądarka domyślna, motyw ciemny, konto i wylogowanie.

## Linux (Debian, Ubuntu)
Repozytorium apt podpisane kluczem pakietów Nexus One:

```bash
curl -fsSL https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.asc | sudo gpg --dearmor -o /usr/share/keyrings/nexus-one.gpg
echo "deb [signed-by=/usr/share/keyrings/nexus-one.gpg] https://api.danaco-nexus.pl/nexus-one2/update/repo stable main" | sudo tee /etc/apt/sources.list.d/nexus-one.list
sudo apt update && sudo apt install nexus-one
```

Odcisk klucza: `EE73 FA3A 7192 C7F1 E313  E439 267B 5DB6 40D4 B44E`.

## Linux (Fedora, RHEL, openSUSE)
Repozytorium dnf/yum, pakiety i indeks podpisane tym samym kluczem:

```bash
sudo curl -fsSL -o /etc/yum.repos.d/nexus-one.repo https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.repo
sudo dnf install nexus-one
```

## Znane problemy
- Jeśli logowanie kończy się stroną Nexusa „Błąd 404 — Tu nic nie ma” na adresie `/oauth/authorize`,
  to service worker aplikacji Nexus przejmuje przekierowanie logowania (BLOCKERS B-13). Poprawka jest
  w aplikacji Nexus (`/oauth/` w `denylist` service workera); przeglądarka nic tu nie zmieni.

## Czego jeszcze nie ma
macOS (BLOCKERS B-09), Android (B-10), podpis instalatora Windows (B-05), Google Safe Browsing
wymaga klucza Google w konfiguracji budowy. Na Windows nowszą wersję instaluje się ręcznie
instalatorem z `dist/windows` (automatyczne aktualizacje — ADR-0050, w przygotowaniu); na Linuksie
aktualizuje `apt upgrade` / `dnf upgrade`.
