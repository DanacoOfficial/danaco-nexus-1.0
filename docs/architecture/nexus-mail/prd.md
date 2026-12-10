<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/prd.md -->
<!-- Responsibility:   Documents prd.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Wymagania produktowe

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Wymagania produktowe |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · projektant · Operator |
| **Przeznaczenie** | Ustala problem, użytkowników, zakres funkcji i wymagania niefunkcjonalne Nexus Mail, z których wynikają zadania budowy. |
| **Zakres** | problem i cel, persony, zakres funkcji, wymagania niefunkcjonalne, miary sukcesu, pozycje poza pierwszym wydaniem |
| **Poza zakresem** | projekt architektury — [Architektura](architecture/README.md); decyzje szczegółowe — [Rejestr decyzji](../../adr/nexus-mail/README.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Architektura](architecture/README.md) · [Interfejs użytkownika](ux.md) · Rejestr blokad · Zlecenie |
| **Źródła normatywne** | Zlecenie · [Rejestr decyzji](../../adr/nexus-mail/decisions.md) · [ADR](../../adr/nexus-mail/README.md) |
| **Zasada nadrzędna** | Gdy treść tego dokumentu i kodu różnią się, rozstrzyga kod, a dokument poprawia się razem z nim. |

---

## Spis treści

1. [Problem i cel](#1-problem-i-cel)
2. [Użytkownicy](#2-użytkownicy)
3. [Zakres funkcji](#3-zakres-funkcji)
4. [Wymagania niefunkcjonalne](#4-wymagania-niefunkcjonalne)
5. [Miary sukcesu](#5-miary-sukcesu)
6. [Poza zakresem pierwszego wydania](#6-poza-zakresem-pierwszego-wydania)
7. [Wykazy niedotyczące tego dokumentu](#7-wykazy-niedotyczące-tego-dokumentu)
8. [Kryteria odbioru](#8-kryteria-odbioru)

---

## 1. Problem i cel

Platforma Nexus potrzebuje własnego systemu komunikacji na poziomie Outlook z Exchange Online, Gmaila z Workspace,
Protona i Fastmaila: poczty, kalendarza, zadań, kontaktów i notatek, z kontami w domenie `nexus.mail.pl`
(skrzynka osobista) i w domenach klientów, dostępnych w przeglądarce, na komputerze i na telefonie, z asystentem,
który nie wynosi poczty poza kontrolę użytkownika.

Konto zaczyna się w Nexus Home: rejestracja tworzy konto, skrzynkę `<login>@nexus.mail.pl` i konto przeglądarki
Nexus One jednocześnie. Nexus Mail nie ma własnej rejestracji ani własnego zakładania skrzynek osobistych
([ADR-0100](../../adr/nexus-mail/0100-mailbox-personal-creates-home.md), [ADR-0108](../../adr/nexus-mail/0108-registration-accounts-with-app-mail.md)).

---

## 2. Użytkownicy

| Persona | Potrzeby | Główne powierzchnie |
|---|---|---|
| Osoba prywatna | bezpłatna skrzynka `@nexus.mail.pl` z kontem Nexus Home, bezpieczeństwo konta (w panelu konta Nexus Home), aplikacje mobilne | Account Center, webmail, mobile |
| Pracownik firmy | poczta i kalendarz w domenie firmy, zaproszenia, współdzielenie | webmail, desktop, mobile |
| Administrator organizacji | domeny, użytkownicy, role, audyt, ślad wiadomości | portal administratora |
| Operator platformy | wdrożenie, monitoring, doręczalność, raporty DMARC | `infrastruktura`, [runbook](operations.md) |

---

## 3. Zakres funkcji

| Obszar | Wymagania | Realizacja |
|---|---|---|
| Serwer | SMTP, Submission, IMAP, POP3, JMAP, CalDAV, CardDAV, ManageSieve; DKIM (RSA i Ed25519), SPF, DMARC, ARC, MTA-STS, TLS-RPT, DANE; antyspam, antywirus; bez limitów wysyłania i odbierania zależnych od planu | Stalwart 0.16.24 z planem generowanym ([ADR-0001](../../adr/nexus-mail/0001-server-mail-stalwart.md), [ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)) |
| Webmail | lista wirtualizowana, wątki, czytnik z bezpiecznym HTML, edytor HTML z szablonami, tożsamościami i podpisami, foldery użytkownika, kategorie, przypięcia, flagi z terminem, odkładanie, akcje zbiorcze, wyszukiwanie z operatorami (w tym `label:`), reguły Sieve z wieloma warunkami i autoresponder, delegacje i „wyślij jako”, opóźniona wysyłka i cofnięcie, potwierdzenia odczytu, druk i źródło wiadomości, skróty klawiszowe z własnymi przypisaniami, praca bez połączenia | `apps/nexus-mail-web` ([ADR-0050](../../adr/nexus-mail/0050-editor-html-tiptap.md) do [ADR-0055](../../adr/nexus-mail/0055-print-messages-without-scripts-in-content.md)) |
| Moduły | kalendarz (widoki dzień, tydzień, miesiąc, agenda; wiele kalendarzy i udostępnianie; powtarzanie z wyjątkami; strefy; iTIP i iMIP z odpowiedzią „może” i propozycją terminu; wolny i zajęty oraz asystent planowania; sale i zasoby; strony rezerwacji; przypomnienia; import i eksport ICS; subskrypcje adresów URL), zadania, kontakty (katalog organizacji, grupy, vCard i CSV, duplikaty, zdjęcia), notatki, praca bez połączenia z synchronizacją przyrostową | [ADR-0002](../../adr/nexus-mail/0002-protocols-clients-jmap.md), [ADR-0060](../../adr/nexus-mail/0060-notes-as-messages-html.md) do [ADR-0063](../../adr/nexus-mail/0063-catalog-people-via-jmap-principals.md) |
| Konto | rejestracja, weryfikacja adresu e-mail, drugi składnik, urządzenia i sesje, usunięcie konta, captcha — w Nexus Home; skrzynkę osobistą zakłada Home przy rejestracji, a aliasy i eksport skrzynki są w Account Center | Nexus Home ([ADR-0031](../../adr/nexus-mail/0031-accounts-nexus-home.md)), Account Center ([ADR-0105](../../adr/nexus-mail/0105-account-center-without-creation-mailboxes.md)) |
| Samoobsługa | aliasy skrzynki, grupy, własne domeny z kreatorem DNS | Account Center i płaszczyzna sterowania ([ADR-0022](../../adr/nexus-mail/0022-samoobsluga-mailboxes.md) w części poza zakładaniem skrzynki) |
| Wielokontowość | wiele kont i skrzynek udostępnionych Nexus w jednym kliencie; dowolny IMAP i SMTP, Gmail i Microsoft 365 (OAuth) | [ADR-0010](../../adr/nexus-mail/0010-wielokontowosc.md), [ADR-0070](../../adr/nexus-mail/0070-accounts-external-in-plane-control.md); stan zależności zewnętrznych: rejestr blokad |
| Asystent | streszczenia, szkice odpowiedzi, ton, tłumaczenie, szybkie odpowiedzi, klasyfikacja, wydarzenia i zadania z poczty, pytania do skrzynki, pomoc w redaktorze; wyłącznie przez asystenta Nexusa, akcje po potwierdzeniu | [ADR-0073](../../adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md) |
| Administracja | cztery role, domeny, użytkownicy, audyt, ślad wiadomości | [ADR-0025](../../adr/nexus-mail/0025-panel-admin-rbac.md) |
| Aplikacje | komputer: Windows, macOS, Linux (Tauri); telefon: Android i iOS (Expo) | `apps/nexus-mail-desktop`, `apps/nexus-mail-mobile` |
| Marka i wygląd | cztery motywy (Light, Dark, AMOLED, Midnight), WCAG 2.2 AA; znak Nexus Mail „Wysyłka” w palecie „Głębia” zatwierdzony przez właściciela (12.10.2026), zasady w [księdze znaku](../../../design/brand/nexus-mail/design-system/brand-book.md) | [system projektowy](../../../design/brand/nexus-mail/design-system/README.md), [ADR-0089](../../adr/nexus-mail/0089-mark-nexus-mail-selection.md) |

---

## 4. Wymagania niefunkcjonalne

| Obszar | Wymaganie | Stan |
|---|---|---|
| Bezpieczeństwo | OWASP ASVS 5.0 poziom 2; zero znalezisk High i Critical w skanach | [bezpieczeństwo](security/README.md) |
| Prywatność | logi bez treści i danych osobowych; poczta trafia do asystenta Nexusa tylko na żądanie, rozmowa bez zapisu | [ADR-0073](../../adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md) |
| Szyfrowanie | szyfrowanie poczty na życzenie osoby (klucz osoby, OpenPGP i S/MIME w klientach); dysk serwera nie jest szyfrowany | [ADR-0082](../../adr/nexus-mail/0082-encryption-mail-on-zyczenie-people.md) |
| Jakość | pokrycie co najmniej 95 % linii i gałęzi; testy end-to-end na działającym stosie | lokalna kontrola wydań ([ADR-0038](../../adr/nexus-mail/0038-check-local-instead-ci.md)), [testy end-to-end](tests-e2e.md) |
| Wydajność | przyjęcie poczty co najmniej 30 wiadomości na sekundę na hoście; 95. percentyl stron poniżej 500 ms | raport wydajności: 39,9 wiadomości na sekundę, 95. percentyl 35 ms |
| Ciągłość | production bez kopii zapasowych; powrót do poprzedniej wersji aplikacji jednym poleceniem | [powrót wersji i skutki braku kopii](dr.md) |
| Dostępność cyfrowa | WCAG 2.2 AA: kontrast sprawdzany automatycznie, nawigacja klawiaturą | [system projektowy](../../../design/brand/nexus-mail/design-system/README.md) |
| Limity poczty | brak limitów wysyłania, odbierania i korzystania ze skrzynki, także w planie bezpłatnym; zostają zabezpieczenia API i limity protokołu | [ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md) |

---

## 5. Miary sukcesu

| Miara | Wartość docelowa |
|---|---|
| Wiadomości przyjęte przez Gmaila i Outlooka bez folderu spamu | co najmniej 98 % po rozgrzaniu adresu IP |
| Czas od rejestracji w Nexus Home do pierwszej wysłanej wiadomości | poniżej 3 minut |
| Wycieki treści poczty | zero incydentów |
| Znaleziska High i Critical w kolejnych wydaniach | zero |

---

## 6. Poza zakresem pierwszego wydania

| Pozycja | Powód i miejsce opisu |
|---|---|
| Exchange w siedzibie klienta przez EWS | kontrakt adaptera bez wdrożenia |
| Podpis aplikacji desktop i iOS, publikacja w sklepach | zależne od kont deweloperskich — rejestr blokad |
| Pełny zakres szyfrowania OpenPGP i S/MIME poza webem, desktopem i mobile | kolejność wdrożenia: web, desktop, mobile |

---

## 7. Wykazy niedotyczące tego dokumentu

| Wykaz | Adnotacja |
|---|---|
| Etykiety, komunikaty, stany kontrolek, punkty łamania, skróty klawiszowe | nie dotyczy: opisuje je [interfejs użytkownika](ux.md) i [system projektowy](../../../design/brand/nexus-mail/design-system/README.md) |
| Żetony i komponenty | nie dotyczy: [system projektowy](../../../design/brand/nexus-mail/design-system/README.md) |
| Trasy i kody błędów | nie dotyczy: [API](api.md) |

---

## 8. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każda funkcja z rozdziału „Zakres funkcji” ma opis w kodzie i w dokumentacji | przegląd [rejestru decyzji](../../adr/nexus-mail/README.md) i [interfejsu użytkownika](ux.md) |
| Wymagania niefunkcjonalne z rozdziału „Wymagania niefunkcjonalne” mają pomiar lub test | raport wydajności, [bezpieczeństwo](security/README.md), [testy end-to-end](tests-e2e.md) |
| Zależności zewnętrzne są jawne | rejestr blokad |
| Brak obietnic spoza zakresu | porównanie z rozdziałem „Poza zakresem pierwszego wydania” |

---

*Koniec dokumentu. Wymagania produktowe — Specyfikacja docelowa, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
