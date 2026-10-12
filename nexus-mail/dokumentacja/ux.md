# UX Nexus Mail

## Zasady

1. **Szybkość odczuwalna** — lista wirtualizowana, replika IndexedDB (otwarcie skrzynki bez czekania na
   sieć), optymistyczne akcje z kolejką offline i komunikatem o konflikcie.
2. **Bezpieczeństwo bez tarcia** — obrazy zdalne dopiero na żądanie (przez proxy), ostrzeżenia przy
   podszywaniu się (DMARC), akcje asystenta zawsze do potwierdzenia; drugi składnik logowania i passkeys
   należą do Nexus Home (konto jest tam jedno), nie do aplikacji pocztowych.
3. **Jedna marka, cztery motywy** — Light, Dark, AMOLED, Midnight z tokenów W3C; kontrast WCAG 2.2 AA
   sprawdzany automatycznie; ruch tylko `transform`/`opacity`, z `prefers-reduced-motion`.
4. **Klawiatura na równi z myszą** — skróty w stylu Gmaila/Outlooka, pomoc pod „?”, widoczny fokus.
5. **Język polski jako pierwszy**, teksty krótkie i w formie działań („Wyślij”, „Cofnij”).

## Kluczowe ścieżki

| Ścieżka | Kroki | Test |
|---|---|---|
| Rejestracja → pierwsza wiadomość | web, desktop i mobile: „Utwórz konto Nexus” na ekranie startowym → rejestracja w Nexus Home (konto, CAPTCHA, weryfikacja e-mail i wybór planu należą do Home; konto ma adres `…@nexus.mail.pl`, który jest też skrzynką) → powrót do aplikacji i zalogowanie na nowe konto bez drugiego logowania → wysyłka. Skrzynki nie zakłada się osobno (ADR-0108); jeśli skrzynka konta jeszcze powstaje, aplikacja pokazuje „Przygotowujemy Twoją skrzynkę” | E2E F6 |
| Skrzynka w Account Center | adres skrzynki, zajęte miejsce (bez limitu — rozmiar wynika z planu konta, ADR-0107) i „Przejdź do poczty” → aliasy → grupy → domeny własne z kreatorem DNS → odnośnik do ustawień konta Home | testy komponentów |
| Codzienna praca z pocztą | lista wątków → czytnik → odpowiedź z cofnięciem (HOLDUNTIL) → archiwizacja; wyszukiwanie z operatorami (`from:`, `has:attachment`, `newer_than:`) | E2E F7 (7 scenariuszy) |
| Reguły | Ustawienia lub panel „Reguły”: warunki (wszystkie/dowolny), wyjątki, akcje, kolejność, okno dat, próba na przykładowej wiadomości → skrypt Sieve na serwerze (ADR-0053) | E2E Sieve |
| Porządkowanie poczty | foldery użytkownika (zakładanie, zmiana nazwy, przenoszenie, subskrypcja), kategorie z kolorem, przypięcie, flaga z terminem, odłożenie, przeciągnięcie wiadomości na folder; zaznaczanie wielu wiadomości i pasek akcji zbiorczych (ADR-0051) | testy komponentów |
| Pisanie | edytor HTML (ADR-0050), wybór tożsamości i podpisu, szablony, załączniki z paskiem postępu i wznawianiem, obrazy w treści, autozapis szkicu, wysyłka z cofnięciem lub na wybraną godzinę | testy komponentów |
| Praca bez sieci | start z powłoki aplikacji, lista i wiadomości z repliki, pisanie i wysyłka trafiają do kolejki i są dostarczane po powrocie sieci (ADR-0052) | testy jednostkowe synchronizacji |
| Delegacja | Ustawienia → „Delegowanie dostępu”: dodanie osoby po adresie, poziom „odczyt” lub „odczyt i wysyłanie”, odebranie dostępu (ADR-0054) | testy komponentów |
| Kalendarz i zaproszenia | widok dnia, tygodnia, miesiąca lub agendy (`#/calendar/<widok>/<data>`) → wydarzenie z uczestnikami, powtarzaniem, strefą i przypomnieniami → asystent planowania pokazuje wolne okna → gość w czytniku: „Przyjmuję/Może/Odrzucam” z komentarzem albo propozycją innego terminu → odpowiedź u organizatora (ADR-0062, ADR-0063) | E2E F8 |
| Zadania | `#/tasks/<widok>`: lista z podzadaniami, terminami i powtarzaniem; ukończenie jednym kliknięciem | testy komponentów |
| Kontakty | `#/contacts`: wyszukiwanie, grupy, katalog organizacji, edycja karty ze zdjęciem, import i eksport vCard lub CSV, scalanie duplikatów | testy komponentów |
| Notatki | `#/notes/<id>`: foldery, etykiety, przypięcie, edytor HTML, powiązania z wiadomością lub wydarzeniem (ADR-0060) | testy komponentów |
| Strona rezerwacji | Ustawienia → „Strony rezerwacji”: adres, długość, godziny i dni; gość wybiera termin pod `/book/<adres>` (ADR-0061) | testy komponentów |
| Inny program pocztowy lub kalendarz | Ustawienia → „Podłącz inny program”: adresy IMAP, SMTP, CalDAV, CardDAV z kopiowaniem i przejście do haseł aplikacji | testy komponentów |
| Asystent | „Nexus” w czytniku → streszczenie / szkic / wydarzenie → akcja po potwierdzeniu | E2E F12 (z próbą prompt injection) |
| Administracja | portal → organizacja → domeny, użytkownicy (wyszukiwanie kont i zarządzanie ich skrzynkami; konta osobiste powstają w Nexus Home, ADR-0106), skrzynki współdzielone, role, audyt; odmowy widoczne w audycie; bez limitów wysyłki i miejsca (ADR-0107) | E2E F13 |
| Mobile | logowanie PKCE przez Nexus Home → blokada biometryczna lub kodem urządzenia → skrzynka (foldery z zarządzaniem, przypięte na górze, wyszukiwanie z `label:`) → czytnik (ostrzeżenie o podszywaniu, karta zaproszenia, zapis `.eml`, obrazy zdalne przez pośrednika serwera) → wysyłka teraz lub o wybranej godzinie; moduły Kalendarz, Zadania, Kontakty, Notatki i asystent Nexus | Maestro na emulatorze |
| Aplikacje natywne: porządkowanie i automatyzacja | desktop: Ustawienia → Reguły, Odpowiedź automatyczna, Kategorie, Konta zewnętrzne, Dostęp do skrzynki; mobile: Ustawienia → te same podekrany; w czytniku i przy zaznaczeniu pasek: przypnij, odłóż, termin, kategorie; moduł „Wszystkie skrzynki” z kontami zewnętrznymi | WebdriverIO (`e2e/specs/nowe-funkcje.e2e.ts`), Maestro (`.maestro/nowe-funkcje.yaml`) |
| Aplikacje natywne: pisanie i poczta (desktop) | okno wiadomości z edytorem HTML (przełącznik trybu tekstowego), podpis tożsamości, szablony, załączniki z paskiem postępu i przeciąganiem plików, obrazy w treści, „odpowiedzi na”, ważność i potwierdzenie odczytu, pomoc asystenta; skróty klawiszowe (pomoc pod „?”, własne przypisania w Ustawieniach → Skróty), przeciągnięcie wiadomości na folder lub kategorię | WebdriverIO (`e2e/specs/poczta-desktop.e2e.ts`) |
| Aplikacje natywne: moduły | desktop i mobile: kalendarz (dzień, tydzień, miesiąc, agenda, wiele kalendarzy, powtarzanie z zakresem serii, goście i sale, wolne terminy), zadania (podzadania, priorytet, widoki Dziś i Nadchodzące), kontakty (karta, grupy, katalog, import i eksport, duplikaty), notatki (foldery, etykiety, przypięcie, powiązania; na telefonie formatowanie znacznikami) | WebdriverIO, Maestro (`.maestro/moduly.yaml`) |
| Aplikacje natywne: praca bez połączenia | pasek „Brak połączenia”, lista i wiadomości z kopii na urządzeniu, wiadomość napisana bez serwera czeka w kolejce wychodzącej (licznik w pasku), odrzucona przez serwer wraca z powodem i przyciskami „Wyślij ponownie” i „Odrzuć”; zmiany kalendarza, kontaktów i notatek wychodzą po połączeniu | testy jednostkowe `client-core`, Maestro `offline.yaml` |
| Szyfrowanie wiadomości (web, desktop, mobile) | Ustawienia → „Szyfrowanie”: utworzenie klucza OpenPGP albo import klucza lub tożsamości S/MIME (`.p12`), kopia klucza z potwierdzeniem (bez niej klucz nie jest używany), publikacja w katalogu kluczy, klucze rozmówców; w oknie wiadomości „Szyfruj” i „Podpisz” ze stanem kluczy adresatów; w czytniku baner i „Odszyfruj na tym urządzeniu” z raportem podpisu; hasło klucza pytane przy pierwszym użyciu (ADR-0096 do 0099) | E2E `encryption.spec.ts` (web), testy `client-core` |
| Bezpieczeństwo konta | Account Center odsyła do panelu konta Nexus Home (drugi składnik, kody zapasowe, urządzenia i sesje należą do Home; Account Center nie ma własnych ekranów MFA ani captcha) | E2E F16 (`final.spec.ts`) |
| Inny program pocztowy | webmail → „Hasła aplikacji” → hasło pokazane raz → IMAP/SMTP w programie | E2E `app-passwords.spec.ts` |

## Układ webmaila

Nagłówek (przełącznik kont, wyszukiwanie z pomocą operatorów, motyw) · lewa kolumna (moduły: Poczta,
Kalendarz, Zadania, Kontakty, Notatki; pod nimi drzewo folderów, kategorie i odłożone) · lista
(gęstość: wygodna lub zwarta; wątki włączane w Ustawieniach) · czytnik (po prawej, na dole albo
wyłączony na rzecz osobnego widoku) lub redaktor · panel asystenta (wysuwany). Adres okna jest w postaci
`#/mail/list`, `#/mail/reader`, `#/mail/folders`, `#/calendar/<widok>/<data>`, `#/tasks/<widok>`, `#/contacts`, `#/notes/<id>`, `#/settings/<sekcja>`, więc przycisk
„wstecz” przeglądarki działa. Na wąskim ekranie kolumny stają się kolejnymi widokami z przyciskiem „Wstecz”.

Ustawienia (`#/settings/<sekcja>`) to jedna strona z listą sekcji po lewej (menu rozwijane na wąskim
ekranie): Wygląd i układ, Wysyłanie, Tożsamości i podpisy, Kategorie, Foldery, Szablony, Reguły,
Nieobecność, Skróty, Delegowanie dostępu, Kalendarz, Strony rezerwacji, Podłącz inny program,
Powiadomienia, Hasła aplikacji i Praca offline. Reguły,
Nieobecność i Hasła aplikacji to te same panele, które są dostępne osobno, osadzone w stronie.

## Skróty klawiszowe

Domyślne skróty działają poza polami tekstowymi, pomoc otwiera „?”. Użytkownik przypisuje własne w
Ustawieniach → Skróty; dwa działania na jednym skrócie są wskazane z nazwy w komunikacie o konflikcie.

## Stany i komunikaty

Każdy widok ma stany: ładowanie (szkielet), pusty (co zrobić dalej), błąd (co się stało i jak ponowić),
offline (akcje w kolejce, licznik). Błędy API pokazują tytuł z RFC 9457, nigdy treści technicznych.

## Dostępność

Okna dialogowe zatrzymują fokus i zamykają się klawiszem Esc, menu mają role `menu` i obsługę strzałek,
odłożenie, usunięcie i przeniesienie ogłaszane są w regionie `aria-live`.
Role ARIA list i czytnika, ogłaszanie nowych wiadomości w regionie `aria-live` o niskim priorytecie,
docelowe pola dotyku ≥ 44 px w mobile, obsługa powiększenia tekstu do 200% bez przewijania w poziomie.
