<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0054-assistant-models-documents-plan.md -->
<!-- Responsibility:   Documents 0054-assistant-models-documents-plan.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Asystent w przeglądarce: modele wybiera Nexus, dokumenty jako pliki, plan z uprawnień

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Asystent w przeglądarce: modele wybiera Nexus, dokumenty jako pliki, plan z uprawnień |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 12.10.2026): asystent wyłącznie przez asystenta Nexusa, w przeglądarce nie ma wyboru modelu, kluczy dostawców ani trybu lokalnego |
| **Odbiorcy** | deweloper · właściciel produktu |
| **Przeznaczenie** | Ustala, że przeglądarka nie wybiera modelu asystenta, że dokumenty trafiają do Nexusa jako pliki i że plan konta jest odczytywany z uprawnień. |
| **Zakres** | brak wyboru modelu, przekazywanie dokumentów jako plików, odczyt planu konta |
| **Poza zakresem** | pozostałe cechy asystenta — [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) · [Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) · [Doświadczenie użytkownika](../../architecture/nexus-one/architecture/ux.md) |
| **Źródła normatywne** | `przegladarka/browser/ui/webui/nexus_bridge_handler.cc` · `przegladarka/webui/src/entitlements.ts` · `przegladarka/webui/src/pages/assistant/` · API rozmów w repozytorium Nexus (`services/nexus-api/nexus/api/conversations.py`) |
| **Zasada nadrzędna** | Wszędzie ten sam Nexus z pełnym kontekstem, a pamięć jest izolowana dla użytkownika: modele wybiera Nexus, a przeglądarka przekazuje tekst, pliki i kontekst strony oraz tożsamość konta, plan czyta z uprawnień. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

## 1. Kontekst

- Opis doświadczenia użytkownika obiecywał „wybór modelu”, a decyzja [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md)
  mówi „te same modele z Nexusa”. Sprawdzono API Nexusa: `POST /api/conversations/{id}/messages` przyjmuje `text`, `file_ids`, `voice`
  i `kontekst_strony` (`services/nexus-api/nexus/api/conversations.py`, `SendMessage`); wyboru modelu, dostawcy ani klucza nie ma.
- Wbudowany podgląd PDF Chromium nie oddaje tekstu stronie, a przeglądarka czytała tylko `document.body.innerText`.
- Konto bez planu płatnego dowiadywało się o tym z odpowiedzi 402 przy rozmowie.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Model | wyboru modelu, kluczy dostawców i trybu lokalnego w przeglądarce nie ma i nie będzie; [Doświadczenie użytkownika](../../architecture/nexus-one/architecture/ux.md) mówi to wprost |
| Tożsamość i pamięć | każde żądanie do asystenta niesie token konta Nexus Home zalogowanego w przeglądarce (nagłówek `Authorization: Bearer`, odbiorca `assistant`, odnawiany przy 401); przeglądarka nie ma drugiej tożsamości, własnego identyfikatora użytkownika ani własnej pamięci. Rozmowy z przeglądarki trafiają do tej samej historii konta co z aplikacji Nexus (pole `zrodlo` odróżnia tylko miejsce rozpoczęcia), a rozmowy incognito powstają jako rozmowy poza historią i poza wiedzą (kontrakt Nexusa). Pamięć osoby prowadzi Nexus dla `sub` konta |
| Otwarty PDF | mostek `getActivePageFile` pobiera dokument ponownie z jego adresu http(s) w procesie przeglądarki (z ciasteczkami profilu, limit 64 MB, wyłącznie na prośbę użytkownika w panelu asystenta); asystent wysyła go do plików Nexusa (`/Nexus One/<nazwa>.pdf`) i do rozmowy (`POST /api/cloud/to-conversation`) |
| Pliki z komputera | PDF, dokumenty biurowe, tekst i CSV: spinacz w polu wiadomości; pliki trafiają do plików Nexusa i dołączają do następnej wiadomości, tak jak na nowej karcie |
| Strony HTML | tekst strony w `kontekst_strony` |
| Ograniczenia | pliki lokalne (`file://`) i PDF-y wymagające logowania, którego ciasteczka nie obejmują, nie są obsługiwane: mostek odpowiada „brak pliku”, a asystent pokazuje błąd |
| Plan konta | `GET /api/nexus-one/permissions` czytany przy otwarciu strony ustawień i co 15 minut (`entitlements.ts`); konto bez planu widzi „Bez planu”, wyjaśnienie i przycisk „Wybierz plan” prowadzący na `zakup_url` z odpowiedzi; asystent i nowa karta reagują nadal dopiero na odpowiedź 402 (z przyciskiem planów); odczyt przy starcie w procesie przeglądarki, poza otwartą stroną, nie jest zrobiony |

---

## 3. Konsekwencje

- Sprawdzenie po stronie przeglądarki (12.10.2026): wszystkie wywołania asystenta i plików przechodzą przez `authorizedFetch` z tokenem konta (`services.ts`), rozmowy są listą konta (`GET /api/conversations`), a token jest wydany klientowi `nexus-one-desktop` albo
  `nexus-one-android` tego samego konta. Przeglądarka spełnia więc warunek jednej pamięci osoby; od strony Nexusa zakłada się, że pamięć jest wiązana z `sub` konta, a nie z klientem ani odbiorcą tokenu. Potwierdzenie tego
  założenia należy do zespołu Nexusa i jest zgłoszone do niego jako warunek spójności.
- Nowy punkt mostka `getActivePageFile` ma test jednostkowy w `nexus_bridge_handler_unittest.cc`, napisany i nieuruchomiony.
- Nexus musi czytać pliki z rozmowy (agent robi to przez manifest `[Załączone pliki]` w wiadomości); brak obsługi danego typu po stronie
  Nexusa objawi się odpowiedzią asystenta, a nie błędem przeglądarki.
- Odczyt planu na stronie ustawień wymagał dopisania `nexus-settings` do listy stron z dostępem do sieci
  ([Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md)).

---

*Koniec dokumentu. Asystent w przeglądarce: modele wybiera Nexus, dokumenty jako pliki, plan z uprawnień — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
