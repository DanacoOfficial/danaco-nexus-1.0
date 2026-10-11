# ADR-0051. Dane użytkownika webmaila przechowywane w skrzynce

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-10-11 |

## Kontekst

Kategorie (etykiety), przypięcia, flagi z terminem, odłożenie, ustawienia, szablony i podpisy muszą
być takie same w przeglądarce, na komputerze i w telefonie oraz przetrwać wyczyszczenie lokalnej
kopii. Serwer poczty (Stalwart) ma tylko JMAP i nie ma osobnego magazynu ustawień klienta; dodanie
tabeli w płaszczyźnie sterowania wymagałoby nowego API dla każdego klienta.

## Rozważone warianty

| Kryterium | Słowa kluczowe JMAP i wiadomości w ukrytych folderach | Tabela w płaszczyźnie sterowania | `localStorage` / IndexedDB |
|---|---|---|---|
| Wspólne dla wszystkich klientów | tak, przez JMAP | tak, po dodaniu API | nie |
| Działa bez zmian serwera | tak | nie | tak |
| Przetrwa wyczyszczenie przeglądarki | tak | tak | nie |
| Widoczne dla klientów IMAP | słowa kluczowe jako flagi tak, foldery ukryte przez brak subskrypcji | nie | nie |

## Decyzja

- Dane przypisane do wiadomości to słowa kluczowe JMAP: `$label-<id>` (kategoria; nazwa i kolor w
  ustawieniach), `$pinned`, `$due-RRRR-MM-DD`, `$snoozed` z `$snooze-RRRRMMDDTGGMMZ`, `$phishing`,
  `$mdnsent`. Identyfikator kategorii to małe litery ASCII i cyfry, bo tylko takie dopuszcza słowo kluczowe.
- Dane niezwiązane z wiadomością to wiadomości w folderach niesubskrybowanych: ustawienia i definicje
  kategorii jako dokument JSON w folderze `Nexus Mail settings` (jeden dokument; zmiana jest nakładana
  na ostatnio zapisaną wersję odczytaną z serwera, nie na lokalną kopię), szablony w `Templates`. Foldery te są ukryte w drzewie folderów webmaila razem z
  podfolderami (wraz z `Notes`).
- Odłożona wiadomość trafia do folderu `Snoozed` i po terminie wraca do Odebranych.
- Wyszukiwanie obejmuje te dane operatorami `label:`, `is:pinned`, `is:snoozed`.
- Ustawienia mają kopię w `localStorage` (start bez sieci); źródłem prawdy jest skrzynka.

## Konsekwencje

- Wiadomość wraca z odłożenia tylko wtedy, gdy klient jest otwarty w terminie albo przy następnym
  uruchomieniu; serwerowe wybudzanie wymagałoby zadania w płaszczyźnie sterowania i nie jest zrobione.
- Zmiana kolejności lub nazwy kategorii zmienia jeden dokument, bez przepisywania wiadomości.
- Wyłączenie subskrypcji folderu przez inny klient pokazuje go w jego liście; to świadomy kompromis.
