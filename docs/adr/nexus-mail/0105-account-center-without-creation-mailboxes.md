<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0105-account-center-without-creation-mailboxes.md -->
<!-- Responsibility:   Documents 0105-account-center-without-creation-mailboxes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0105: Account Center nie zakłada skrzynki — konto Nexus Home jest skrzynką

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/apps/account-center`, `aplikacja/packages/design-system/src/web/home-links.ts`
- Zastępuje: ADR-0022 (samoobsługowe zakładanie skrzynek) i ADR-0042 (limit zakładania skrzynek na przeglądarkę, próby sprawdzania adresu, CAPTCHA w Account Center) w części dotyczącej Account Center
- Wynika z: decyzji właściciela z 12.10.2026 o koncie zaczynającym się w Nexus Home; po stronie serwera robi to część serwerowa (wyłączenie samoobsługowego `POST /v1/me/mailboxes`)

## Kontekst

Przed zmianą osoba z kontem Nexus Home wchodziła do Account Center, wybierała nazwę i domenę, sprawdzała dostępność adresu na żywo i zakładała skrzynkę
(z CAPTCHA, limitami na adres sieciowy, sesję i przeglądarkę). Decyzja właściciela z 12.10.2026 zmienia model: konto zaczyna się w Nexus Home, a przy rejestracji powstaje konto z adresem
`*@nexus.mail.pl`, które jest jednocześnie kontem użytkownika, skrzynką e-mail i kontem przeglądarki Nexus One. Rejestracja z aplikacji Nexus Mail (web, desktop,
mobile) jest tą samą rejestracją konta Nexus Home; skrzynki nie zakłada się osobno ani w Account Center, ani w aplikacji Nexus. CAPTCHA jest w Home.

## Rozważone warianty

| Kryterium | A. Zostawić formularz „Nowa skrzynka” dla dodatkowych skrzynek | B. Usunąć formularz; Account Center pokazuje i porządkuje istniejącą skrzynkę |
|---|---|---|
| Zgodność z decyzjami o koncie w Nexus Home | nie (druga ścieżka zakładania poza Home) | tak |
| Powierzchnia nadużyć (zgadywanie adresów, zalew skrzynek) | zostaje, wymaga CAPTCHA, limitów i ciasteczka urządzenia | znika razem z formularzem |
| Zależność od serwera | samoobsługowe `POST /v1/me/mailboxes` musi zostać | część serwerowa wyłącza je równolegle |
| Spójność z modelem „konto = skrzynka” | adres skrzynki może się rozjechać z kontem | jedno miejsce powstawania adresu |

## Decyzja

Wybrany wariant: usunięcie formularza; Account Center pokazuje i porządkuje istniejącą skrzynkę.

1. Usunięty jest formularz „Nowa skrzynka” z pierwszym uruchomieniem (`FirstRun`), powiadomienie z przejściem do poczty po założeniu skrzynki (`RedirectNotice`), sprawdzanie dostępności
   adresu (`/api/availability`, `POST /api/mailboxes`, teksty powodów odmowy adresu) oraz wszystko, co służyło tylko im: widżet CAPTCHA Turnstile (`use-captcha`, `lib/turnstile`, odczyt
   `GET /v1/me/captcha`, reguła CSP dla Cloudflare), ciasteczko urządzenia i dzienne limity zakładania skrzynek (`device.ts`, `CREATE_LIMITS`), limity prób sprawdzania adresu.
   Polityka CSP strony wraca do ścisłej bez zewnętrznych źródeł.
2. Osoba bez skrzynki widzi `NoMailbox`: wyjaśnienie, że skrzynka powstaje razem z kontem w Nexus Home, odnośnik „Załóż konto Nexus” do strony rejestracji Home
   (`<host konta Home>/create-account`, `homeRegistrationUrl` z `HOME_ACCOUNT_URL`) i przycisk „Odśwież” na wypadek skrzynki dopiero przygotowywanej po rejestracji. Ekran nieudanego
   logowania zawiera ten sam odnośnik dla osoby, która nie ma konta.
3. Osoba ze skrzynką widzi: skrzynkę z adresem, zajętym miejscem i odnośnikiem „Przejdź do poczty”, aliasy, grupy, domeny własne z kreatorem DNS i odnośnik do ustawień konta Home.
4. Zostają limity prób dodawania i weryfikowania domen (ochrona platformy przed nadużyciem wyszukiwań DNS; nie są limitem korzystania z poczty, poczta bez limitów).
5. Rozmiar skrzynki wynika z planu konta (decyzje o koncie w Nexus Home, poczcie bez limitów i cenniku przestrzeni), więc panel nie pokazuje limitu miejsca, tylko zajęte miejsce (ADR-0107).

## Konsekwencje

- `GET /api/mailboxes` zwraca dodatkowo `homeRegistrationUrl` i nie zwraca już `captchaSiteKey`; trasy `POST /api/mailboxes` i `GET /api/availability` nie istnieją.
- Zmienna `MAIL_DOMAINS` zostaje (domeny platformy w wyborze domeny grupy); nie ma już zmiennych ani sekretów CAPTCHA w Account Center.
- Opcja `turnstile` funkcji `contentSecurityPolicy` w `packages/bff` (ADR-0094) nie ma w tej aplikacji użytkownika; jej przeglądem zajmuje się właściciel pakietu (część serwerowa).
- ADR-0094 (CAPTCHA przy zakładaniu skrzynek) dotyczy po zmianie wyłącznie serwera i Nexus Home; część o widżecie w Account Center jest nieaktualna.
- Weryfikacja: testy komponentu (ekran bez skrzynki: odnośnik do rejestracji, brak pól tekstowych i CAPTCHA; ekran ze skrzynką: bez formularza zakładania), proxy (brak zewnętrznych źródeł i ciasteczka),
  obsługi tras (brak `create` i `availability`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
