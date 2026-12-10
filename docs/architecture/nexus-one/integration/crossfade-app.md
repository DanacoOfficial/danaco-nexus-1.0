<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/integration/crossfade-app.md -->
<!-- Responsibility:   Documents crossfade-app.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Przenikanie Nexus One i Nexusa: projekt integracji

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
| **Tytuł** | Przenikanie Nexus One i Nexusa: projekt integracji |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · zespół Nexusa · właściciel produktu |
| **Przeznaczenie** | Zbiera akcje, którymi użytkownik przechodzi między przeglądarką a aplikacją Nexus, z rozdziałem na to, co wykonuje Nexus One, i zadania dla repozytorium Nexusa. |
| **Zakres** | zasady integracji, akcje z Nexus One do Nexusa, akcje z Nexusa do Nexus One, zadania dla Nexusa, propozycje dla poczty, badań i szybkich akcji rozszerzenia |
| **Poza zakresem** | kontrakt punktów API — repozytorium Nexus (`docs/architecture/nexus/integrations/nexus-one.md`); decyzja o pakiecie aplikacji — [Nexus One jako część pakietu połączonych aplikacji Nexus](../../../adr/nexus-one/0043-connected-nexus-suite.md) |
| **Dokument nadrzędny** | [Integracje Nexus One z innymi aplikacjami](README.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](../../../adr/nexus-one/0043-connected-nexus-suite.md) · [„@nexus” w pasku adresu zamiast „@gemini”](../../../adr/nexus-one/0049-nexus-keyword-in-address-bar.md) · [Zapis pobranych plików do Nexus Cloud](../../../adr/nexus-one/0032-save-downloads-to-cloud.md) · [Usługi Danaco Nexus dla Nexus One](nexus-staging.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/webui/src/pages/assistant/` · `apps/nexus-one-browser/patches/020-url-scheme.patch` · `apps/nexus-one-browser/patches/045-pages.patch` · `apps/nexus-one-browser/windows-msi/nexus-one.wxs` · aplikacja Nexus (`apps/nexus-web/src/shell/route.ts`) |
| **Zasada nadrzędna** | Przeglądarka nie dostaje nowych uprawnień do API Nexusa; treść strony trafia do Nexusa wyłącznie na jawną akcję użytkownika. |

---

## Spis treści

1. [Zasady](#1-zasady)
2. [Akcje z Nexus One do Nexusa](#2-akcje-z-nexus-one-do-nexusa)
3. [Akcje z Nexusa do Nexus One](#3-akcje-z-nexusa-do-nexus-one)
4. [Zadania dla repozytorium Nexusa](#4-zadania-dla-repozytorium-nexusa)
5. [Poczta, badania i szybkie akcje rozszerzenia](#5-poczta-badania-i-szybkie-akcje-rozszerzenia)

---

## 1. Zasady

- Przeglądarka używa tokenu OIDC z zakresami z kontraktu Nexusa (`docs/architecture/nexus/integrations/nexus-one.md`, rozdział „Punkty dla przeglądarki”); punkt spoza tabeli kontraktu odpowiada kodem 401.
- Adres aplikacji Nexus to `ServiceConfig.issuer` (ta sama domena co API). Trasy aplikacji: `/c/<uuid rozmowy>`, `/m/<moduł>` (`/m/cloud`, `/m/kalendarz`)
  i `/share-target`.
- Treść strony trafia do Nexusa tylko na jawną akcję użytkownika; rozmowa incognito nie zapisuje stron w bazie wiedzy (Nexus odrzuca `knowledge_save`).
- Linki przychodzące (`nexus://…`) są ograniczone do adresów http i https; `chrome://` i `javascript:` są odrzucane.
- Oznaczenia stanu w tabelach: „kod gotowy” znaczy, że kod i testy są napisane, ale nie były zbudowane ani uruchomione w przeglądarce.

---

## 2. Akcje z Nexus One do Nexusa

| Akcja | Gdzie w przeglądarce | Mechanizm | Stan |
|---|---|---|---|
| Otwórz w Nexusie (rozmowa) | panel asystenta, pasek akcji rozmowy | `openUrl` na `<issuer>/c/<id>`; widoczna tylko dla zapisanych rozmów | kod gotowy |
| Wyślij stronę do Nexusa („Zapamiętaj w Nexusie”) | panel asystenta, „Przekaż do Nexusa” | wiadomość „Zapisz tę stronę w mojej bazie wiedzy…” z `kontekst_strony`; dla PDF plik przez pliki Nexusa | kod gotowy; zużywa kredyty jak każda rozmowa |
| Zapisz w plikach | panel asystenta, „Przekaż do Nexusa” | strona jako Markdown w `/Nexus One/Strony/<tytuł>.md`, PDF jako `/Nexus One/<nazwa>.pdf` (`PUT /api/cloud/file`) | kod gotowy |
| Dodaj do kalendarza | panel asystenta, „Przekaż do Nexusa” | otwiera `<issuer>/m/kalendarz?nowe=1&tytul=<tytuł strony>&opis=<adres>` | przeglądarka gotowa; formularz z danymi czeka na zadanie „Formularz kalendarza” (bez niego otwiera się sam kalendarz) |
| Zapisz w Cloud (pobrania) | panel Cloud | `readDownload` i wysyłanie ([Zapis pobranych plików do Nexus Cloud](../../../adr/nexus-one/0032-save-downloads-to-cloud.md)) | kod gotowy |
| Otwórz Nexus Cloud, kalendarz | panel Cloud, nowa karta | `openUrl` na `/m/cloud` i `/m/kalendarz` | kod gotowy |

Menu kontekstowe strony (prawy przycisk) nie istnieje: wymaga łatki Chromium i budowy; te same akcje są w panelu asystenta.

---

## 3. Akcje z Nexusa do Nexus One

| Akcja | Mechanizm | Stan |
|---|---|---|
| Otwórz w Nexus One | odnośnik `nexus://nexus-newtab/?open=<adres zakodowany>`; system przekazuje go przeglądarce (`x-scheme-handler/nexus` w `build/linux/nexus-one.desktop`), łatka `020` zamienia `nexus://` na `chrome://`, a łatka `045` dopuszcza w `startup::ValidateLaunchUrlWebUnsafe` dokładnie `chrome://nexus-newtab/?open=<adres http(s)>` (jedna strona, jeden parametr `open`, adres tylko `http` albo `https`, bez fragmentu; inne strony `chrome://` zostają odrzucone, a ten sam adres z karty internetowej odrzuca `ValidateLaunchUrlWebSafe`); nowa karta otwiera adres w karcie i zostaje nową kartą (`addressToOpen`) | po stronie Nexus One kod i łatka gotowe (test `url_util_unittest.cc` nieuruchomiony); odnośniki czekają na zadanie „Akcja w aplikacji Nexus”; rejestracja protokołu `nexus` w Windows: instalator Chromium zapisuje klucz `Software\Classes\nexus` (HKCU przy instalacji użytkownika z `NexusOneSetup.exe`, HKLM przy instalacji na komputer), bo łatka `120-windows-install-identity.patch` ustawia `direct_launch_url_scheme = "nexus"` (`ShellUtil::GetDirectLaunchEntries` w `chrome/installer/util/shell_util.cc` Chromium 156); MSI dopisuje ten sam klucz własnym składnikiem (`windows-msi/nexus-one.wxs`); niesprawdzone w maszynie Windows (wymaga budowy) |
| Zapytaj w Nexus One | `nexus://nexus-newtab/?ask=<pytanie>` ([„@nexus” w pasku adresu zamiast „@gemini”](../../../adr/nexus-one/0049-nexus-keyword-in-address-bar.md)) | kod gotowy |

---

## 4. Zadania dla repozytorium Nexusa

Repozytorium Nexusa nie jest edytowane w tym repozytorium.

| Zadanie | Treść | Cel |
|---|---|---|
| Formularz kalendarza | moduł Kalendarz czyta `?nowe=1&tytul=&opis=` i otwiera formularz nowego wydarzenia z wypełnionym tytułem i opisem (adres strony); parametry przycinać (tytuł do 200 znaków) i nie ufać treści | „Dodaj do kalendarza” prowadzi do gotowego wydarzenia |
| Akcja w aplikacji Nexus | przy odnośnikach z rozmów, w pliku z adresem i w wynikach badań dodać akcję „Otwórz w Nexus One” z odnośnikiem `nexus://nexus-newtab/?open=<adres>`; pokazywać ją tylko wtedy, gdy konto ma urządzenie Nexus One (moduł Sprzęt) | strona zwrotna przenikania |
| Punkt wydarzeń kalendarza | opcjonalnie punkt `POST /api/nexus-one/calendar/events` (zakres `nexus.calendar`, aktywny plan) tworzący wydarzenie bez opuszczania przeglądarki; wymaga dopisania do tabeli kontraktu | alternatywa dla zadania „Formularz kalendarza”, wygodniejsza, ale rozszerza zakres tokenu |

---

## 5. Poczta, badania i szybkie akcje rozszerzenia

Decyzja o pakiecie aplikacji wymienia pocztę Nexus Mail, badania i szybkie akcje rozszerzenia (`/api/extension`). Kontrakt tokenu dla przeglądarki ich
nie obejmuje, więc żadna z tych funkcji nie jest podłączona. Propozycje czekają na decyzję właściciela **[DO DECYZJI OPERATORA]**: które z akcji dodać
(mogą wejść do panelu asystenta w „Przekaż do Nexusa”).

| Propozycja | Koszt | Uwaga |
|---|---|---|
| „Wyślij stronę e-mailem”: nowa wiadomość w Nexus Mail z adresem i tytułem w treści | mały po stronie przeglądarki; zadanie dla Nexus Mail | adres poczty i parametry nowej wiadomości do ustalenia z zespołem Nexus Mail |
| „Zbadaj w Nexusie”: nowe badanie w module Badania z adresem strony jako pierwszym źródłem | mały po stronie przeglądarki; zadanie dla Nexusa | zużywa kredyty |
| Szybkie akcje rozszerzenia | nie przenosić | przeznaczone dla rozszerzenia przeglądarkowego Nexusa, które w Nexus One zastępuje panel asystenta |

---

*Koniec dokumentu. Przenikanie Nexus One i Nexusa: projekt integracji — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
