<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-desktop/src/components/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Komponenty aplikacji desktopowej

## Cel

Komponenty interfejsu desktopu. Każdy komponent ma własny podkatalog z plikiem `<nazwa>.tsx` i zwykle z arkuszem `<nazwa>.css` (jeden panel, jeden arkusz); większe mają też pliki pomocnicze.

## Kto korzysta

Okna `../windows`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `sign-in-screen/` | ekran logowania z logo poziomym 48 px: „Zaloguj się kontem Nexus” i „Utwórz konto Nexus” (rejestracja w Nexus Home, ADR-0108) | zespół (git) | tak |
| `splash/` | ekran startowy: znak 96 px i napis wczytywania, do czasu poznania stanu logowania | zespół (git) | tak |
| `about-panel/` | dział „O aplikacji” w ustawieniach: logo poziome 32 px, opis, wersja, producent i prawa | zespół (git) | tak |
| `account-gate/` | start na kopii lokalnej, gdy serwer nie odpowiada; powrót do serwera | zespół (git) | tak |
| `app-shell/` | powłoka okna głównego: nawigacja modułów (wiadomość upuszczona na „Zadania” lub „Kalendarz” tworzy zadanie albo wydarzenie), przełącznik skrzynek, pasek stanu | zespół (git) | tak |
| `mail-view/` | widok poczty: foldery, lista, czytnik | zespół (git) | tak |
| `folder-list/` | drzewo folderów, kategorie, zarządzanie folderami | zespół (git) | tak |
| `message-list-pane/` | lista wiadomości z przypiętymi na górze i przeciąganiem na folder lub kategorię | zespół (git) | tak |
| `reader-pane/` | czytnik: ostrzeżenie o podszywaniu, druk, źródło, zapis `.eml`, potwierdzenie odczytu, zapis jako notatka | zespół (git) | tak |
| `message-frame/` | ramka z oczyszczoną treścią wiadomości | zespół (git) | tak |
| `message-tools/` | pasek narzędzi wiadomości: przypnij, odłóż, termin, kategorie | zespół (git) | tak |
| `file-viewer/` | podgląd załącznika | zespół (git) | tak |
| `invitation-card/` | karta zaproszenia w czytniku | zespół (git) | tak |
| `outbox-notice/` | pasek „Brak połączenia” i licznik wiadomości w kolejce wychodzącej | zespół (git) | tak |
| `compose-window/` | okno nowej wiadomości: pola, załączniki, wysyłka o wybranej godzinie, szyfrowanie | zespół (git) | tak |
| `rich-editor/` | edytor HTML wiadomości (TipTap) | zespół (git) | tak |
| `compose-assistant/` | pomoc asystenta Nexus w oknie wiadomości | zespół (git) | tak |
| `assistant-sidebar/` | panel boczny asystenta Nexus | zespół (git) | tak |
| `unified-view/` | wspólna lista wszystkich skrzynek, także kont zewnętrznych | zespół (git) | tak |
| `calendar-view/`, `calendars-dialog/`, `event-dialog/` | kalendarz (dzień, tydzień, miesiąc, agenda), lista kalendarzy i okno wydarzenia | zespół (git) | tak |
| `repeat-field/`, `reminders-field/` | pola formularzy: powtarzanie i przypomnienia | zespół (git) | tak |
| `tasks-view/`, `task-dialog/` | zadania i okno zadania | zespół (git) | tak |
| `contacts-view/` | kontakty: karta, grupy, katalog, import i eksport, duplikaty | zespół (git) | tak |
| `notes-view/` | notatki: foldery, etykiety, przypięcie, wyszukiwanie | zespół (git) | tak |
| `sending-panel/`, `calendar-preferences/` | działy ustawień „Wysyłanie” i „Kalendarz”: preferencje zapisane na koncie, takie same jak w webmailu (ADR-0121) | zespół (git) | tak |
| `settings-view/` | ustawienia: działy Ogólne, Wysyłanie, Kalendarz, Reguły, Odpowiedź automatyczna, Kategorie, Konta zewnętrzne, Dostęp do skrzynki, Szyfrowanie, Skróty, O aplikacji | zespół (git) | tak |
| `rules-editor/`, `vacation-editor/`, `categories-editor/` | edytory reguł (Sieve), odpowiedzi automatycznej i kategorii | zespół (git) | tak |
| `external-accounts-panel/` | konta u innych dostawców | zespół (git) | tak |
| `sharing-panel/` | dostęp do skrzynki dla innych osób (delegowanie) | zespół (git) | tak |
| `identities-panel/`, `templates-panel/` | tożsamości z podpisem HTML i szablony | zespół (git) | tak |
| `crypto-panel/`, `passphrase-dialog/` | szyfrowanie wiadomości: klucze i kopia klucza, okno hasła klucza (ADR-0096) | zespół (git) | tak |
| `shortcuts/` | skróty klawiszowe i ich pomoc pod „?” | zespół (git) | tak |

## Sprzątanie

Komponent usuwa się razem z podkatalogiem i wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
