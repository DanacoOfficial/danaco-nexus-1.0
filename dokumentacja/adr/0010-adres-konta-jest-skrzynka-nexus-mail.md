# ADR-0010: Adres konta jest skrzynką Nexus Mail (rejestracja z wyborem nazwy i planu)

- Status: przyjęta w kodzie 12.10.2026 (decyzje właściciela 33 i 34); do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/skrzynki_kont.py`, `api/konto.py` (`/rejestracja`, `/adres/dostepnosc`), `api/oidc.py` (`prompt=create`), `strona/komponenty/{pole-adresu,wybor-planu}`; umowa `umowy/konta` i `umowy/skrzynki`

## Kontekst

Decyzja 33: konto zaczyna się w Nexus Home; adres `<nazwa>@nexus.mail.pl` jest jednocześnie loginem, skrzynką e-mail i kontem przeglądarki Nexus One. Decyzja 34: rejestracja z aplikacji Nexus Mail to ta sama rejestracja Home; skrzynek nie zakłada ani Account Center, ani Nexus.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Zmienna `NEXUS_HOME_POCZTA_DOMENA_KONT` (`nexus.mail.pl` na produkcji) włącza rejestrację z adresem w domenie kont; pusta zostawia dotychczasową rejestrację dowolnym adresem e-mail (etapy bez Nexus Mail) | etapy bez Nexus Mail i dotychczasowe testy działają bez zmian |
| 2 | Formularz ma pole „Nazwa adresu” z podglądem pełnego adresu i sprawdzaniem dostępności (`GET /api/konto/adres/dostepnosc`); zasady nazwy (3–40 znaków, `a-z0-9._-`, bez separatorów na brzegach i obok siebie, z literą, bez nazw zastrzeżonych i łudząco podobnych) Home powtarza za Nexus Mail (`address-policy.ts`), a rejestr adresów pyta w Nexus Mail (`GET /v1/mailboxes/availability`) | użytkownik widzi odmowę przed wysłaniem; rozstrzyga Nexus Mail |
| 3 | `POST /api/konto/rejestracja` przyjmuje `adres` (albo `nazwa`, albo dawne `email`), `email_kontaktowy`, `plan` (+ `okres`), `captchaToken` (albo dawne `captcha`); Home woła `POST /v1/service/accounts/{sub}/mailbox` (klucz usługi `NEXUS_HOME_MAIL_SEKRET_PLIK`, adres `NEXUS_HOME_MAIL_URL`) **w tej samej transakcji, przed zapisem konta**: 409 — adres zajęty lub zastrzeżony, 503 `poczta_niedostepna` — konto nie powstaje | umowa `konta`: bez skrzynki nie ma konta |
| 4 | Plan płatny przy rejestracji nie obciąża karty: konto działa na planie `free`, odpowiedź niesie `platnosc_url` (`<public_url>/konto/plany?plan=…&okres=…`); zgody zakupu i płatność Stripe zostają na stronie planów. Bez `next` pole `dalej` wskazuje stronę planów; z `next` (np. `/oauth/authorize` z aplikacji) `dalej` zostaje tym adresem, żeby logowanie aplikacji nie zginęło po drodze, a płatność użytkownik rozpoczyna później (`platnosc_url`, strona planów) | zakup wymaga osobnych zgód (zgoda na natychmiastowe wykonanie); logowanie aplikacji ważniejsze niż natychmiastowa płatność |
| 5 | Adres w domenie kont jest uznany za potwierdzony (`email_confirmed_at`), więc odsyłacz potwierdzenia nie idzie na ten sam adres; opcjonalny adres kontaktowy (`portal_users.adres_kontaktowy`) odbiera wiadomości systemowe wysyłane na login (odzyskiwanie hasła, powiadomienia), nie służy do logowania i nie ma być w domenie kont | skrzynka jest dostępna dopiero po zalogowaniu, więc odzyskiwanie hasła potrzebuje drugiego adresu |
| 6 | Rejestracja z aplikacji: `prompt=create` w `/oauth/authorize` bez sesji kieruje na `/zaloz-konto?next=<authorize bez prompt=create>`, a po założeniu konta sesja kończy logowanie aplikacji bez drugiego logowania; `next` do 500 znaków | decyzja 34 |
| 8 | Adres konta w domenie kont nie zmienia się (`POST /zmiana-adresu` → 409); zmienić można adres kontaktowy (`PATCH /profil`, `adres_kontaktowy`, spoza domeny kont) | adres = login = skrzynka |
| 7 | Przy ustawionej domenie kont konto zewnętrzne (Google, Microsoft) nie zakłada nowego konta (`adres_wybor`) — konto zaczyna się od wyboru nazwy; połączenie z założonym kontem zostaje w panelu | konto zewnętrzne nie wybiera nazwy skrzynki |

## Istniejące konta z adresem spoza `@nexus.mail.pl`

Konta zostają bez zmian (adres jest loginem, nic nie jest usuwane ani zmieniane). Adres pozostaje adresem kontaktowym i loginem. Skrzynkę `@nexus.mail.pl` taka osoba dostaje przy pierwszym logowaniu do Nexus Mail w jego dotychczasowym przebiegu (`v1/me/mailboxes` na żądanie użytkownika) — Home nie zakłada skrzynek wstecz, bo wymagałoby to wyboru nazwy przez użytkownika. Zakładanie skrzynki z panelu konta Home nie jest częścią tego ADR (do decyzji).

## Odstępstwa od projektu umowy `konta` (do uzgodnienia z W7)

- `name` i `plan` są w Home opcjonalne (plan domyślnie `free`); `nazwa` (sama część przed `@`) i dawny `email` działają obok `adres`.
- Odpowiedź 201 niesie cały profil konta oraz `dalej`, `plan_do_zakupu`, `adres`, `platnosc_url` (umowa: tylko `id`, `adres`, `plan`, `platnosc_url`); `dalej` jest potrzebne formularzowi i aplikacjom.
- `platnosc_url` to adres strony planów, nie sesji Stripe (zakup wymaga zgód w osobnym kroku).

## Konsekwencje

- Wywołania Nexus Mail (do 15 s) i Stripe (usunięcie konta) idą przy otwartej transakcji bazy: równoległe rejestracje tej samej nazwy mogą na siebie czekać; unikalność adresu rozstrzyga baza (`IntegrityError` → 409).

- Skrzynka może powstać w Nexus Mail, a zapis konta w Home się nie powieść (awaria bazy po wywołaniu): osierocona skrzynka nie ma właściciela, a uzgodnienie Mail (`sync-accounts`, `konto_nieznane`) ją usuwa.
- Zasady nazw są w dwóch miejscach (Mail i Home); zmianę w Mail trzeba powtórzyć w `skrzynki_kont.ZASTRZEZONE` i `powod_odrzucenia`. Rejestr adresów rozstrzyga Mail.
