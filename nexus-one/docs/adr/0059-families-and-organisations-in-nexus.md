# ADR-0059: Rodziny i organizacje w Nexusie, zasady jako zasady Chromium

- Status: zaakceptowana wyłącznie w części „dane starych rodzin w Sync zostają” (decyzja właściciela, pozycja 31); reszta proponowana (wykonana w kodzie; sprawdzenie na żywo po wydaniu, warunek: scalenie etapu E5 w Nexusie)
- Data: 2026-10-11
- Powiązane: ADR-0028, ADR-0033 (częściowo zastąpiona), ADR-0048, ADR-0051; repozytorium Nexusa: etap E5

## Kontekst
Po ADR-0051 konta prowadzi Nexus Home, a panel webowy Nexus One Account zniknął. Filtry rodzinne (ADR-0033) mają
API w usłudze konta (`/v1/me/family/*`) i dostarczanie przez Sync (prefy `nexus.family.*`), ale nie mają klienta,
a tokeny, które by je otwierały (`aud=account`, zakres `nexus.account`), wydawał już usunięty portal. Nexus ma
natomiast punkt `GET /api/nexus-one/zasady-profilu` (ADR-0048), który przeglądarka stosuje jako zasady obowiązkowe
profilu, ale zwracał zawsze profil zwykły (NX-075, NO-036). Persony Rodzic i Administrator IT (PRD §2) nie mają
żadnego miejsca zarządzania.

## Decyzja
1. **Organizacje i rodziny prowadzi Nexus** (tabele `rodziny*`, `organizacje*`; etap E5 kontraktu). Konto to `sub`
   Home. Rodzic zakłada rodzinę i zaprasza kodem (dziecko albo drugi rodzic); administrator zakłada organizację
   i zaprasza kodem (członek albo administrator). Dziecko nie opuszcza rodziny i nie zmienia ustawień; ostatni rodzic
   i ostatni administrator nie odchodzą, dopóki są od nich zależni członkowie. Organizacja ma pierwszeństwo przed
   rodziną, więc dziecko pod nadzorem nie zakłada organizacji ani do niej nie dołącza (byłaby drogą ucieczki).
2. **Zasady dziecka i organizacji docierają do przeglądarki wyłącznie jako zasady Chromium** z
   `GET /api/nexus-one/zasady-profilu` (`ProfilePolicyProvider`, ADR-0048). Dla dziecka: `URLBlocklist` (tryb blokady)
   albo `URLBlocklist: ["*"]` z `URLAllowlist` (tryb listy dozwolonych), `ForceGoogleSafeSearch`,
   `ForceYouTubeRestrict: 2`, `IncognitoModeAvailability: 1` i zawsze `DeveloperToolsAvailability: 2`. Dla organizacji:
   zasady z katalogu `GET /api/nexus-one/katalog-zasad`, wyłącznie zasady Chromium działające w profilu
   (`per_profile`). Zasady ustawione na komputerze (rejestr, plist, JSON) mają pierwszeństwo (zakres komputera).
3. **Przeglądarka bierze filtr stron dziecka wyłącznie z zasad od Nexusa** (`URLBlocklist`, `URLAllowlist`). Usunięto
   `FamilyNavigationThrottle`, `FamilyFilter`, `NormalizeFilterHost`, prefy `nexus.family.*` (i ich identyfikatory
   190003–190005 w łatce 070), test synchronizacji `family_prefs_sync_test.cc` oraz synchronizację prefu
   `nexus.profile.kind` (identyfikator 190002): rodzaj profilu i zasady przychodzą na każde urządzenie z Nexusa, więc
   druga, niezależna ścieżka tylko by się z nimi rozchodziła. Stare API `/v1/me/family/*` w usłudze Sync zostaje jako
   zaślepka: zapisy (zaproszenie, przyjęcie kodu, filtr, usunięcie dziecka) odpowiadają 410 Gone w formacie Problem
   Details (`family_moved`), a odczyty (`children`, `parents`) zwracają pusty stan. **Dane starych rodzin w bazie Sync
   zostają** (decyzja właściciela): tabele i wiersze nie są usuwane ani migrowane, nic ich już nie czyta; ich usunięcie
   to osobna decyzja.
4. **Panel zarządzania jest w panelu konta Nexus Home**, nie w przeglądarce ani w Nexusie. Panel działa na sesji Home
   (ciasteczko), więc Home woła Nexusa i Sync po stronie serwera przez pętlę zwrotną z sekretami współdzielonymi
   (jak usuwanie danych Sync): `/api/wewnetrzne/konta/{sub}/…` w Nexusie (sekret `X-Nexus-Home-Sekret`) i
   `/wewnetrzne/konta/{sub}/sync` w Sync (`X-Nexus-One-Sekret`). Przeglądarka klienta nie widzi tych tras (brama
   zwraca 404). Umowa: repozytorium główne, `umowy/rodzina-firma`.
5. **Dane Sync (widok i czyszczenie, SY-04)** panel czyta z Sync przez nowe wewnętrzne punkty (liczby elementów
   według typu, przeglądarki zarejestrowane w Sync), a „Zalogowane aplikacje” (urządzenia Nexus One, AC-06) zostają
   w Home, który już je ma.
6. **Usunięcie konta** usuwa członkostwa i wpisy dziennika; po odejściu ostatniego rodzica nadzór nad dziećmi
   kończy się (nikt nie mógłby go zdjąć) — do potwierdzenia przez właściciela.

## Konsekwencje
- Zmiana zasad przez rodzica albo administratora dociera do przeglądarki przy następnym odświeżeniu: start, logowanie
  i co 3 godziny (`NexusAccountService`); panel informuje o tym użytkownika.
- Zasady Chromium blokują nawigację stron, nie blokują zawartości osadzonej przez JavaScript ani adresów w
  historii; przeglądarka bez konta (gość, nowy profil, inna przeglądarka) omija nadzór. Zasady `BrowserGuestModeEnabled`
  i `BrowserAddPersonEnabled` mają zakres komputera (`per_profile: false`), więc nie wchodzą w katalog zasad z konta;
  dziecko może utworzyć nowy profil, o ile komputer go nie zablokuje zasadami komputera.
- W trybie listy dozwolonych lista zablokowanych jest pomijana (otwiera się tylko to, co na liście dozwolonych), a w
  trybie blokady pomijana jest lista dozwolonych. Dotychczasowy `FamilyFilter` z prefów dawał blokadzie pierwszeństwo
  także w trybie listy dozwolonych.
- W trybie listy dozwolonych Nexus dopisuje do `URLAllowlist` strony Nexus One otwierane w karcie
  (`chrome://nexus-newtab`, `chrome://nexus-settings`, `chrome://nexus-welcome`), bo `URLBlocklist: ["*"]` blokowałby
  też nową kartę. Hosty z polskimi znakami Nexus zapisuje jako punycode, bo przeglądarka porównuje hosty w ASCII.
- Klucz rejestru zasad Windows: własny `Software\Policies\Danaco\NexusOne` (decyzja właściciela 12.10.2026, ADR-0075; wcześniej
  `Software\Policies\Chromium`).
- Zastępuje ADR-0033 w części „panel rodzica i dostarczanie filtra”; reszta (kod zaproszenia 15 minut, jedno
  powiązanie rodzic–dziecko w obie strony, audyt) została przeniesiona do Nexusa.
