<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/components/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Komponenty webmaila

## Cel

Komponenty interfejsu webmaila (React): powłoka aplikacji pocztowej, lista, czytnik, okno wiadomości, panele pomocnicze i okna dialogowe. Moduły kalendarza, zadań, kontaktów, notatek, rezerwacji i ustawień mają własne podkatalogi.

## Kto korzysta

Strona główna (`../app/page.tsx`) przez `MailApp`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `mail-app.tsx` | `MailApp`: powłoka (nagłówek, lewa kolumna, widoki modułów, panel asystenta), łączy kontrolery z `../client` | zespół (git) | tak |
| `sidebar.tsx` | lewa kolumna: moduły, drzewo folderów, kategorie, odłożone | zespół (git) | tak |
| `mail-list.tsx`, `bulk-bar.tsx` | lista wątków (wirtualizowana) i pasek akcji zbiorczych | zespół (git) | tak |
| `reader-pane.tsx`, `message-frame.tsx` | czytnik i ramka z oczyszczoną treścią wiadomości | zespół (git) | tak |
| `sender-banner.tsx` | ostrzeżenie o podszywaniu się pod nadawcę (SPF, DKIM, DMARC) | zespół (git) | tak |
| `invitation-card.tsx` | karta zaproszenia w czytniku: „Przyjmuję”, „Może”, „Odrzucam”, propozycja innego terminu | zespół (git) | tak |
| `source-dialog.tsx` | źródło wiadomości | zespół (git) | tak |
| `brand-logo.tsx`, `theme-boot-script.tsx` | logo i skrypt motywu z systemu projektowego dla stron serwera: wejście systemu projektowego zawiera komponenty ze stanem, więc strona serwera sięga po nie przez moduł klienta | zespół (git) | tak |
| `compose-panel.tsx`, `rich-editor.tsx`, `rich-editor.css` | okno wiadomości i edytor HTML (TipTap) | zespół (git) | tak |
| `compose-assistant.tsx` | pomoc asystenta Nexus w oknie wiadomości | zespół (git) | tak |
| `compose-protection.tsx`, `protected-message.tsx`, `passphrase-dialog.tsx` | wybór szyfrowania i podpisu, wiadomość zaszyfrowana w czytniku, hasło klucza (ADR-0096) | zespół (git) | tak |
| `assistant-panel.tsx` | wysuwany panel asystenta Nexus | zespół (git) | tak |
| `folder-manager.tsx` | zakładanie, zmiana nazwy, przenoszenie, subskrypcja i usuwanie folderów | zespół (git) | tak |
| `category-chip.tsx` | etykieta kategorii z kolorem | zespół (git) | tak |
| `search-help.tsx`, `shortcuts-help.tsx` | pomoc składni wyszukiwania i skrótów klawiszowych (pod „?”) | zespół (git) | tak |
| `rules-panel.tsx`, `vacation-panel.tsx` | reguły wiadomości (skrypt Sieve) i odpowiedź automatyczna | zespół (git) | tak |
| `app-passwords-panel.tsx` | hasła aplikacji dla innych programów pocztowych | zespół (git) | tak |
| `external-account-wizard.tsx`, `external-message-view.tsx` | konto u innego dostawcy: kreator i wiadomość z takiej skrzynki | zespół (git) | tak |
| `unified-host.tsx`, `unified-panel.tsx` | wspólna lista wszystkich skrzynek | zespół (git) | tak |
| `status-notices.tsx` | komunikaty nad listą: brak połączenia, wiadomości w kolejce, zmiany odrzucone przez serwer | zespół (git) | tak |
| `module-states.tsx` | stany modułów: szkielet ładowania, pusty, błąd | zespół (git) | tak |
| `dialog.tsx`, `menu-button.tsx`, `panel-frame.ts`, `icons.tsx` | okno dialogowe z zatrzymaniem fokusu, menu, ramka paneli, ikony | zespół (git) | tak |
| `calendar/` | kalendarz; opis w [calendar/README.md](calendar/README.md) | zespół (git) | tak |
| `settings/` | strona ustawień; opis w [settings/README.md](settings/README.md) | zespół (git) | tak |
| `contacts/` | kontakty; opis w [contacts/README.md](contacts/README.md) | zespół (git) | tak |
| `tasks/` | zadania: `tasks-page.tsx` (widoki, podzadania, ukończenie) i `task-dialog.tsx` (formularz) | zespół (git) | tak |
| `notes/` | notatki: `notes-page.tsx` (foldery, etykiety, przypięcie) i `note-editor.tsx` (edytor HTML) | zespół (git) | tak |
| `booking/` | `booking-page.tsx`: publiczna strona rezerwacji `/book/<adres>` | zespół (git) | tak |
| `test-support/` | `fixtures.ts`: dane testowe komponentów | zespół (git) | tak |
| `*.test.tsx`, `*.test.ts` | testy komponentów obok kodu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
