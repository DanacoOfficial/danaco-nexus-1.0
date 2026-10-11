# ADR-0053: Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony

- Status: proponowana (akceptuje właściciel; zmiany w kodzie 11.10.2026, gałąź `wyglad-funkcje`); wygląd sprawdzony na zrzutach z serwera
  podglądu, nie w zbudowanej przeglądarce
- Data: 2026-10-11

## Kontekst
ADR-0042 opiera się na makiecie `docs/design/propozycje-2026-10-01/okno-przegladarki.html` i zrzutach `makieta-*.png`.
Plików nie ma w repozytorium ani na serwerze (audyt 11.10, NO-023). Poza nową kartą strony `settings`, `welcome`,
`history`, `notes`, `collections` były listami w jednym arkuszu `page.css`, bez projektu wizualnego (NO-022).
Motywy AMOLED i Północ docierały do ramy okna (mikser kolorów), ale nie do stron: strona znała tylko jasny motyw
i `prefers-color-scheme: dark`. Strona ostrzeżenia ochrony była wbudowanym kodem HTML z gradientem wpisanym na stałe
(NO-025, ADR-0044).

## Decyzja
1. **Wzorzec to nowa karta.** Opis i reguły: `docs/design/wzorzec-nowa-karta.md`. Strony `settings` i `welcome` są
   stronami kartami na tle „Laguna”; `history`, `notes`, `collections`, `assistant` i `cloud` to panele boczne z
   nagłówkiem ze znakiem i wierszami w szkle. Paleta i gradient „Laguna” oraz znak „Satelita” (decyzja właściciela z
   1.10, ADR-0042) nie zmieniają się.
2. **Odmiana ciemna dociera do stron.** `theme.ts` ustawia `data-nx-theme` z preferencji odmiany ciemnej, gdy schemat
   systemu jest ciemny; wybór w ustawieniach przemalowuje stronę od razu.
3. **Wspólne części** w `webui/src/ui/`: karta (`surface`), wybór jednej wartości (`segmented`), kapsuła stanu
   (`pill`), rama i wiersze panelu (`pane`), nagłówek strony, ikony liniowe, plakietki plików. Kolory wyłącznie z
   tokenów; stałe są tylko kolory marki w `brand.css`.
4. **Akcje z tekstem w kolorze akcentu Design Systemu**, nie na gradiencie (kontrast: biały tekst na jasnoniebieskim
   końcu gradientu nie spełnia 4,5:1). Dotyczy też przycisku wysyłania w asystencie i na nowej karcie.
5. **Ostrzeżenie ochrony jest stroną WebUI** `chrome://protection-warning/?url=<adres>` (wyświetlaną jako
   `nexus://protection-warning`). Blokada w głównej ramce przerywa nawigację i otwiera tę stronę w karcie; ramki
   podrzędne są tylko blokowane. Przyciski: „Wróć” (wstecz albo nowa karta), „Przejdź mimo to” (wyjątek dla hosta w danym profilu do
   zamknięcia profilu; okno incognito ma własny wyjątek, `NexusProtectionService::AllowHost`), „Zgłoś błąd” (`POST /protection/report` serwera
   aktualizacji z samą nazwą hosta). Serwer zapisuje zgłoszenie do katalogu przyjęć (`threats/`).
6. **Strona ustawień może łączyć się z usługami Nexus** (lista dozwolonych stron sieci, ADR-0035), bo czyta plan
   konta (`/api/nexus-one/uprawnienia`, przy starcie i co 15 minut). CSP `connect-src` nadal ogranicza ją do usług
   Nexus; strona powitalna i ostrzeżenie sieci nie mają.
7. **Podgląd bez budowy Chromium:** `webui/podglad` (Vite, most przeglądarki z danymi pokazowymi) służy do oglądania
   stron i do zrzutów; nie zastępuje przebiegu w zbudowanej przeglądarce.

## Konsekwencje
- Bramka F9 (wygląd) ma zrzuty w 4 motywach i 2 językach, ale zrzuty ze zbudowanych zasobów w prawdziwej przeglądarce
  zostają do obejrzenia po budowie (ADR-0042, konsekwencje).
- Test przeglądarkowy `OnlyServicePagesMayUseTheNetwork` obejmuje `nexus-settings`; test `ProtectionBlocksListedHosts`
  zastąpiły trzy testy `NexusProtectionBrowserTest` (strona ostrzeżenia, „Wróć”, „Przejdź mimo to”). Obie zmiany
  napisane, nieuruchomione (zakaz budowy).
- Odnośniki do makiet z ADR-0042 i `brand-mark.ts` wskazują dokument wzorca.
- Przy następnej przebudowie interfejsu do przeniesienia: klasy `panel*`, `item*`, `turn*`, `chat-input*` w `page.css`
  (asystent, Cloud) bez przedrostka komponentu; nowe części mają przedrostki `surface`, `segmented`, `pill`, `pane`,
  `page-head`, `settings`, `welcome`, `appearance`, `protection-warning`, `assistant`.
