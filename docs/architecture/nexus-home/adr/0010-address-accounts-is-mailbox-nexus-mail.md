<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0010-address-accounts-is-mailbox-nexus-mail.md -->
<!-- Responsibility:   Documents 0010-address-accounts-is-mailbox-nexus-mail.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0010: Adres konta jest skrzynką Nexus Mail (rejestracja z wyborem nazwy i planu)

- Status: przyjęta w kodzie 12.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/skrzynki_kont.py`, `api/account.py` (`/rejestracja`, `/adres/dostepnosc`), `api/oidc.py` (`prompt=create`), `strona/komponenty/{pole-adresu,wybor-planu}`; umowa `umowy/konta` i `umowy/skrzynki`

## Kontekst

Decyzje właściciela z 12.10.2026: konto zaczyna się w Nexus Home; adres `<nazwa>@nexus.mail.pl` jest jednocześnie loginem, skrzynką e-mail i kontem przeglądarki Nexus One. Rejestracja z aplikacji Nexus Mail to ta sama rejestracja Home; skrzynek nie zakłada ani Account Center, ani Nexus. Adres usuniętego konta jest zarezerwowany 365 dni (rejestr Mail).

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Zmienna `DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS` (`nexus.mail.pl` na production) włącza rejestrację z adresem w domenie kont; pusta zostawia dotychczasową rejestrację dowolnym adresem e-mail (etapy bez Nexus Mail) | etapy bez Nexus Mail i dotychczasowe testy działają bez zmian |
| 2 | Formularz ma pole „Nazwa adresu” z podglądem pełnego adresu i sprawdzaniem dostępności (`GET /api/account/address/availability` prowadzi do `{dostepny, powod}`). **Reguły nazw ma jedno źródło — Nexus Mail**: Home sprawdza lokalnie tylko format (3–40 znaków, `a-z0-9._-`, separatory, litera), a nazwy zastrzeżone, łudząco podobne i zajęte ocenia `GET <MAIL_URL>/v1/service/addresses/{nazwa}` (kody `too-short`, `too-long`, `invalid-characters`, `invalid-dots`, `numeric-only`, `reserved`, `confusable`, `taken`); komunikaty po polsku są w Home. Komunikat zajętego adresu mówi o 365 dniach rezerwacji | brak kopii reguł, które rozjeżdżają się z Mail |
| 3 | `POST /api/account/registration` przyjmuje `adres` (albo `nazwa`, albo dawne `email`), `email_kontaktowy`, `plan` (+ `okres`), `captchaToken` (albo dawne `captcha`). Rejestracja **nie trzyma otwartej transakcji podczas wywołań HTTP**: (a) krótka transakcja rezerwuje nazwę (`rezerwacje_nazw`, klucz główny rozstrzyga równoległe zgłoszenia, ważność 2 min); (b) Home woła `POST /v1/service/accounts/{sub}/mailbox` (klucz usługi `DANACO_NEXUS_1_HOME_MAIL_SECRET_FILE`, adres `DANACO_NEXUS_1_HOME_MAIL_URL`); (c) druga krótka transakcja zapisuje konto. Mail: 409 (`adres_zajety`, `konto_ma_skrzynke`) prowadzi do 409, 422 (`nazwa_niezgodna`) prowadzi do 422, inaczej 503 `poczta_niedostepna`; konta nie ma. Błąd w dowolnym kroku zwalnia rezerwację | umowa `konta`: bez skrzynki nie ma konta; brak blokad bazy na czas wywołania sieciowego |
| 4 | Gdy zapis konta nie powiedzie się po założeniu skrzynki, Home natychmiast woła `DELETE /v1/service/accounts/{sub}` w Mail (204, idempotentne); uzgodnienie Mail (`sync-accounts`, `konto_nieznane`) zostaje drugą linią, gdyby i to wywołanie zawiodło | brak osieroconych skrzynek |
| 5 | Plan płatny przy rejestracji nie obciąża karty: konto działa na planie `free`, odpowiedź niesie `platnosc_url` (`<public_url>/account/plans?plan=…&okres=…`). Formularz pozwala wybrać okres miesiąc/rok; strona planów podświetla wybrany plan i zaznacza okres. Bez `next` pole `dalej` wskazuje stronę planów; z `next` (na przykład `/oauth/authorize` z aplikacji) `dalej` zostaje tym adresem, a płatność użytkownik rozpoczyna później | zakup wymaga osobnych zgód; logowanie aplikacji ważniejsze niż natychmiastowa płatność |
| 6 | Adres w domenie kont jest uznany za potwierdzony (`email_confirmed_at`); opcjonalny adres kontaktowy (`portal_users.adres_kontaktowy`) odbiera wiadomości systemowe wysyłane na login (odzyskiwanie hasła, powiadomienia), nie służy do logowania i nie ma być w domenie kont | skrzynka jest dostępna dopiero po zalogowaniu |
| 7 | Rejestracja z aplikacji: `prompt=create` w `/oauth/authorize` bez sesji kieruje na `/create-account?next=<authorize bez prompt=create>`, a po założeniu konta sesja kończy logowanie aplikacji bez drugiego logowania; `next` do 500 znaków | rejestracja z aplikacji to ta sama rejestracja Home |
| 8 | Przy ustawionej domenie kont konto zewnętrzne (Google, Microsoft) nie zakłada nowego konta (`adres_wybor`); połączenie z założonym kontem zostaje w panelu | konto zewnętrzne nie wybiera nazwy skrzynki |
| 9 | Adres konta w domenie kont nie zmienia się (`POST /zmiana-adresu` prowadzi do 409); zmienić można adres kontaktowy (`PATCH /profil`, `adres_kontaktowy`, spoza domeny kont) | adres = login = skrzynka |

## Istniejące konta z adresem spoza `@nexus.mail.pl`

Konta zostają bez zmian (adres jest loginem, nic nie jest usuwane ani zmieniane). Adres pozostaje adresem kontaktowym i loginem. Skrzynkę `@nexus.mail.pl` taka osoba dostaje przy pierwszym logowaniu do Nexus Mail w jego dotychczasowym przebiegu — Home nie zakłada skrzynek wstecz, bo wymagałoby to wyboru nazwy przez użytkownika. Zakładanie skrzynki z panelu konta Home nie jest częścią tego ADR (do decyzji).

## Odstępstwa od projektu umowy `konta` (do uzgodnienia z W7)

- `name` i `plan` są w Home opcjonalne (plan domyślnie `free`); `nazwa` (sama część przed `@`) i dawny `email` działają obok `adres`.
- Odpowiedź 201 niesie cały profil konta oraz `dalej`, `plan_do_zakupu`, `adres`, `platnosc_url` (umowa: tylko `id`, `adres`, `plan`, `platnosc_url`); `dalej` jest potrzebne formularzowi i aplikacjom.
- `platnosc_url` to adres strony planów, nie sesji Stripe (zakup wymaga zgód w osobnym kroku).

## Konsekwencje

- Wywołania Nexus Mail nie blokują bazy; rezerwacja wygasa po 2 minutach, więc przerwany proces nie blokuje nazwy.
- Zmiana reguł nazw dotyczy tylko Nexus Mail; Home kontroluje format, więc zmiana długości lub dozwolonych znaków wymaga poprawki także w `skrzynki_kont.powod_formatu` (fałszywe odrzucenie lokalne zamiast pytania Mail).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
