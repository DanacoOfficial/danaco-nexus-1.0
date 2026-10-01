# ADR-0044: Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń

- Status: zaakceptowana
- Data: 2026-10-01

## Kontekst
ADR-0010 wyłącza Google Safe Browsing (brak kluczy Google, brak zapytań do Google). Właściciel
(ADR-0040 pkt 3): domyślnie otwarte listy zagrożeń, Google Safe Browsing jako wybór użytkownika.
Makieta okna (ADR-0042) pokazuje w pasku adresu stan „Ochrona aktywna”.

## Decyzja
- **Źródła:** URLhaus (abuse.ch, CC0 — hosty rozsyłające złośliwe oprogramowanie) i Phishing.Database
  (MIT — aktywne domeny phishingowe). Serwer aktualizacji Nexus scala je raz na dobę
  (`update-threats`) w jedną listę hostów i wystawia `GET /protection/hosts.txt` (ETag, cache 1 h).
  Wpisy obejmujące całą platformę współdzieloną (`github.io`, `google.com`, …) są pomijane.
- **Przeglądarka:** `NexusProtectionService` wczytuje zapisaną listę z katalogu danych
  (`Nexus Protection/hosts.txt`) i pobiera nową przy starcie i co 24 h (adres: serwer aktualizacji
  + `/protection/hosts.txt`, przełącznik `--nexus-protection-list-url`); pusta lub uszkodzona lista
  nie zastępuje poprzedniej. `NexusProtectionThrottle` blokuje host z listy i jego subdomeny stroną
  ostrzeżenia Nexus (`ERR_BLOCKED_BY_CLIENT`). Żaden adres odwiedzanej strony nie opuszcza urządzenia.
- **Ustawienia:** przełącznik „Blokuj strony z otwartych list zagrożeń” (domyślnie włączony,
  `nexus.protection.enabled`) i stan listy (liczba hostów, data pobrania).
- **Google Safe Browsing (opt-in):** wymaga klucza API Google przypisanego do Nexus One — do decyzji
  właściciela; do tego czasu niedostępne w ustawieniach.

## Konsekwencje
- Ochrona działa na poziomie hosta (bez sprawdzania pełnych adresów URL) — mniej dokładna niż
  Safe Browsing dla stron na współdzielonych platformach.
- Testy: `ThreatListTest` (parsowanie, subdomeny), `ProtectionBlocksListedHosts` (blokada, wyłączenie),
  testy serwera (`threats.test.ts`).
