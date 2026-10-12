# Instalacja Nexus One

Instrukcja dla użytkownika. Pakiety pojawią się na stronie produktu w Nexus Home po opublikowaniu wydania; do tego
czasu adresy poniżej nie wskazują jeszcze gotowych plików. Do logowania potrzebne jest konto Nexus z adresem `@nexus.mail.pl`, które zakłada się w Nexus Home.

## Windows
1. Pobierz instalator ze strony produktu i sprawdź jego sumę SHA-256 z wykazu na stronie.
2. Uruchom instalator. Instalacja jest dla bieżącego użytkownika i nie wymaga uprawnień administratora; skrót
   „Nexus One” pojawi się w menu Start.
3. Dopóki instalator nie jest podpisany certyfikatem wydawcy, Windows SmartScreen pokaże ostrzeżenie. Wybierz
   „Więcej informacji”, a potem „Uruchom mimo to”, jeśli suma SHA-256 pliku zgadza się z wykazem.
4. Po instalacji przeglądarka aktualizuje się sama.

## Linux (Debian, Ubuntu)
```bash
curl -fsSL https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.asc | sudo gpg --dearmor -o /usr/share/keyrings/nexus-one.gpg
echo "deb [signed-by=/usr/share/keyrings/nexus-one.gpg] https://api.danaco-nexus.pl/nexus-one2/update/repo stable main" | sudo tee /etc/apt/sources.list.d/nexus-one.list
sudo apt update && sudo apt install nexus-one
```
Odcisk klucza pakietów: `EE73 FA3A 7192 C7F1 E313  E439 267B 5DB6 40D4 B44E`. Aktualizacje przychodzą z `apt upgrade`.

## Linux (Fedora, RHEL, openSUSE)
```bash
sudo curl -fsSL -o /etc/yum.repos.d/nexus-one.repo https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.repo
sudo dnf install nexus-one
```
Aktualizacje przychodzą z `dnf upgrade`.

## Inne dystrybucje Linuksa
Pobierz archiwum `.tar.xz` ze strony produktu i rozpakuj je do `/opt`. Aktualizacje wymagają ponownego pobrania archiwum.

## Pierwsze uruchomienie
1. Konto zakłada się w Nexus Home, nie w przeglądarce: przy rejestracji powstaje konto z adresem `@nexus.mail.pl`, które
   jest jednocześnie Twoim kontem, skrzynką e-mail i kontem przeglądarki, i wybierasz plan. Na stronie powitalnej wybierz
   „Załóż konto” (otwiera rejestrację w Nexus Home) albo, jeśli już masz konto, „Zaloguj się”.
2. Wybierz rodzaj profilu (osobisty, służbowy, rodzinny). Zmiana rodzaju jest możliwa tylko z profilu osobistego.
3. Asystent, pliki, kalendarz i synchronizacja zakładek, haseł i historii działają po zalogowaniu. Asystent i pliki
   wymagają aktywnego planu płatnego; konto bez planu zobaczy w ustawieniach Nexus napis „Bez planu” i przycisk wyboru
   planu.

## Gdy logowanie się nie udaje
Jeśli po wyborze „Zaloguj się” widzisz stronę „Błąd 404” na adresie `/oauth/authorize`, napisz do wsparcia z podaniem
wersji przeglądarki (`nexus://version`).

## macOS i Android
Wersje na macOS i Androida są w przygotowaniu.
