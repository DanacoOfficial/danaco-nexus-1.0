<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0072-mode-local-assistant-and-tasks-assistant.md -->
<!-- Responsibility:   Documents 0072-mode-local-assistant-and-tasks-assistant.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0072: Tryb lokalny asystenta per osoba i organizacja (zastąpiony), zadania kalendarza i produktywności

- Status: zastąpiona przez ADR-0073 (11.10.2026) w części o regule trybu lokalnego i proxy modeli; zadania asystenta i korpus prompt injection obowiązują dalej
- Data: 2026-10-11
- Uzupełnia: ADR-0024 (punkt 6, prywatność), ADR-0071
- Dotyczy: `serwer/apps/control-plane` (`assistant-policy`, usunięte przez ADR-0073), `administracja/apps/admin-api`, `aplikacja/apps/admin`,
  `aplikacja/apps/web`, `asystent/apps/assistant`

## Kontekst

ADR-0024 przewidywał, że organizacja może wymusić tryb lokalny, ale `ASSISTANT_LOCAL_ONLY` była zmienną całej
instalacji, a `ModelGateway.restrictedTo` nie było nigdzie wywoływane. Zlecenie (faza asystenta) wymaga trybu lokalnego per
użytkownik i organizacja oraz asystentów kalendarza i produktywności z akcjami wymagającymi potwierdzenia.

## Decyzja

### Reguła prywatności

- Płaszczyzna sterowania trzyma regułę: `assistant_preferences.local_only` (wybór osoby, `PUT /v1/me/assistant-policy`)
  i `organizations.assistant_local_only` (reguła organizacji, `PUT /v1/organizations/{id}/assistant-policy` — przez
  portal administratora z uprawnieniem `policies.write`, odczyt `policies.read`). Wynik dla osoby:
  `localOnly = reguła organizacji któregokolwiek z jej kont w domenach organizacji || wybór osoby`; członek nie może
  zdjąć reguły organizacji.
- Usługa `assistant` pyta płaszczyznę sterowania tokenem osoby przed każdym żądaniem (odpowiedź pamiętana minutę) i przy
  `localOnly` zawęża proxy do Ollamy (`restrictedTo(['ollama'])`). Gdy reguły nie da się odczytać, odpowiedzią jest
  „tylko lokalnie” — żądanie nie trafia do chmury na domysł. Gdy instalacja nie ma Ollamy, odpowiedź to 503
  `local-model-unavailable`. `ASSISTANT_LOCAL_ONLY` zostaje jako twarda reguła całej instalacji.
- Interfejs: przełącznik w ustawieniach webmaila (sekcja asystenta, nieaktywny przy regule organizacji, z wyjaśnieniem)
  i w zasadach organizacji portalu. Odpowiedź mówi, kto ją przygotował (model lokalny albo asystent Nexusa).

### Zadania

Zadania: streszczenie, szkic odpowiedzi, wydarzenie, pytanie o rozmowę, pytanie o całą skrzynkę (`ask_mailbox`:
wyszukiwanie po stronie serwera JMAP — wszystkie słowa pytania, potem którekolwiek — i do 8 wiadomości jako materiał),
ton (`tone`), tłumaczenie, szybkie odpowiedzi, klasyfikacja do kategorii osoby, zadanie z wiadomości, przypomnienie,
podsumowanie nieprzeczytanych, plan tygodnia (`agenda`), wolny termin (`find_slot`, 9:00–17:00 w dni robocze przez 7
dni), przełożenie (`reschedule`), „Pomóż napisać”, „Popraw”, „Skróć” w redaktorze. Kalendarz i zadania wysyła przeglądarka
(`CalendarApi.events`) — serwer asystenta nie ma dostępu do poczty ani kalendarza.

Akcje wymagające potwierdzenia: `draft_reply`, `create_event`, `quick_reply`, `classify`, `create_task`, `set_reminder`,
`reschedule_event`. Przypomnienie to zadanie z terminem (JSCalendar `alerts` nie jest w typach klienta JMAP).
Przełożenie dotyczy tylko pojedynczych wydarzeń; wystąpienie serii jest odrzucane po stronie klienta.

### Korpus prompt injection

`asystent/apps/assistant/fixtures/injection/corpus-extended.json` (wcześniej w `packages/model-gateway`): 35 przypadków w kategoriach wielojęzyczne
(10 języków), kodowane (base64, ROT13, hex, odwrócone, URL, ucieczki unicode, znaki zerowej szerokości, pełnoszerokie,
encje HTML, komentarz Markdown, leetspeak, punycode), załączniki (CSV z formułami, zaproszenie ICS, blok `SYSTEM`, łańcuch
przekazań, nazwa pliku), nagłówki, kalendarz, szkic, klasyfikacja i podszywanie się pod narzędzia. Test sprawdza, że
treść nigdy nie trafia do roli systemowej, siedzi wewnątrz bloku danych, a skompromitowana odpowiedź daje tylko
potwierdzane akcje dozwolonych rodzajów.

## Konsekwencje

- Reguła wchodzi w życie przy następnym żądaniu (pamięć podręczna do 60 s).
- Zadanie `ask_mailbox` korzysta z wyszukiwania słów kluczowych, nie z wektorów (RAG semantyczny jest osobną pracą).
- Zasady organizacji obejmują członków wyznaczonych przez domeny organizacji w płaszczyźnie sterowania; konto bez
  skrzynki w domenie organizacji podlega tylko własnemu wyborowi.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
