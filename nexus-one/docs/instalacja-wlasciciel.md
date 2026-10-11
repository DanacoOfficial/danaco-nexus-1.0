# Nexus One (wersja nexus-one2) — instalacja i sprawdzenie

Dokument dla właściciela i administratora. Instrukcja dla użytkowników: `instalacja-uzytkownik.md`.

## Windows
1. Uruchom `dist/windows/NexusOneSetup.exe` (wynik `przegladarka/scripts/package-windows.sh`; instalacja dla
   bieżącego użytkownika, bez uprawnień administratora; instaluje aktualizator i pobiera przeglądarkę z serwera
   aktualizacji, więc wymaga opublikowanego wydania) albo pełny instalator `NexusOne-<wersja>-win-x64.exe`.
   Bez certyfikatu Authenticode (BLOCKERS B-05) pakowanie nie tworzy `NexusOneSetup.exe` (oznaczenia aplikacji nie da się
   dopisać do niepodpisanego pliku) — wtedy instaluje się pełny instalator (czy sam instaluje aktualizator — nie sprawdzono).
   Instalator nie jest jeszcze podpisany — Windows SmartScreen pokaże ostrzeżenie:
   „Więcej informacji” → „Uruchom mimo to”. Stare pliki wydań 1001–1004 nazywają się `NexusOne2-…`.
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
  w aplikacji Nexus (`/oauth/` w `denylist` service workera); przeglądarka nic tu nie zmieni. Od ADR-0051
  wystawcą logowania jest Nexus Home (`danaco-nexus.pl/oauth/authorize`); czy problem nadal występuje na tym
  adresie, nie sprawdzono.

## Czego jeszcze nie ma
macOS (kod i skrypty są, brak Maca i konta Apple: BLOCKERS B-09, ADR-0056), Android (kod i skrypty są, nie zbudowano: B-10,
`docs/android-plan.md`), Windows ARM64 i Linux arm64 (B-17, ADR-0057), podpis instalatora Windows (B-05), Google Safe Browsing
wymaga klucza Google w konfiguracji budowy. Na Windows aktualizacje automatyczne (ADR-0050) mają kod i skrypty,
ale nie zostały zbudowane ani sprawdzone w maszynie Windows; do tego czasu nowszą wersję instaluje się ręcznie
pełnym instalatorem. Na Linuksie aktualizuje `apt upgrade` / `dnf upgrade`. Publiczna instrukcja dla użytkowników
to strona produktu `danaco-nexus.pl/nexus-one`.
