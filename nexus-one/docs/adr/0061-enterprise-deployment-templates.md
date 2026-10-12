# ADR-0061: Szablony zasad i instalator MSI dla administratorów IT

- Status: zaakceptowana w zakresie kluczy i updatera (decyzje właściciela 51 i 52 z 12.10.2026: ADR-0075, ADR-0076); generator wykonany; MSI przygotowany, niezbudowany
- Data: 2026-10-11
- Powiązane: ADR-0028, ADR-0050, ADR-0059; rejestr NO-039

## Kontekst
PRD (§2 „Administrator IT”) obiecuje zasady GPO/ADMX, plist i JSON oraz wdrożenie MSI/PKG. Istniały tylko pliki
JSON Linuksa (`/etc/nexus-one/policies`, łatka 090); dla Windowsa i macOS nie było szablonów ani instalatora.

## Decyzja
1. **Jedno źródło listy zasad: katalog Nexusa** (`GET /api/nexus-one/katalog-zasad`). Z niego `scripts/generate-policy-templates.py`
   generuje: ADMX z ADML (`pl-PL` i `en-US`), plik `.reg`, profil macOS `.mobileconfig` i JSON Linuksa. Lista obejmuje
   zasady, które organizacja ustawia też w panelu konta; zasady komputera mogą być dowolnymi zasadami Chromium
   (administrator może dopisać własny wpis ręcznie).
2. **Klucze:** Windows `Software\Policies\Danaco\NexusOne` (własny klucz od ADR-0075; wcześniej `Software\Policies\Chromium`),
   macOS domena `app.nexus-one.NexusOne` (`MAC_BUNDLE_ID` z `BRANDING`), Linux `/etc/nexus-one/policies/managed`
   (łatka 090). Zakres komputera wygrywa z zasadami z konta Nexus (zakres użytkownika).
3. **MSI:** pakiet WiX 4 osadza `mini_installer.exe` i uruchamia go dla komputera, jak instalator korporacyjny Chromium
   w opakowaniu MSI. Wersja MSI to `MAJOR.(PATCH-1000).BUILD`, bo MSI pomija czwarte pole wersji. Aktualizacje po
   instalacji prowadzi updater (ADR-0050). `UpgradeCode` jest stały.
4. **PKG dla macOS** — poza tym etapem (budowa i notaryzacja na runnerze macOS, B-05); profil `.mobileconfig` jest
   gotowy do wdrożenia przez MDM niezależnie od sposobu instalacji.

5. **Kody wyjścia instalatora przeglądarki w MSI.** Akcja niestandardowa uruchamiająca `mini_installer.exe` uznaje za
   błąd każdy kod inny niż 0, a instalator kończy się też kodem 4 (zainstalowana nowsza wersja), 1 (naprawa) i 2
   (aktualizacja), które są wynikami prawidłowymi. Windows Installer nie mapuje kodów ani nie porównuje wersji w
   warunkach, więc pakiet ma dwie akcje: na czystym komputerze wynik jest sprawdzany (kod inny niż 0 przerywa
   instalację), na komputerze z już zainstalowaną przeglądarką (klucz odinstalowania) wynik jest ignorowany.

## Rozstrzygnięcie pytania o updater
Decyzja 51 (12.10.2026): MSI instaluje też Nexus One Updater, wyłączalny parametrem `INSTALL_UPDATER=0` i zasadą grupy (ADR-0076). Wariant bundle (Burn) odrzucony; punkt 5 (kody wyjścia) obowiązuje dla instalatora przeglądarki.

## Konsekwencje
- Szablonów i MSI nie sprawdzono na Windowsie ani macOS: generator był uruchomiony na przykładowym katalogu, MSI nie jest
  zbudowany, `nexus://policy` po zbudowaniu pokaże, czy zasady z rejestru są czytane z `Software\Policies\Danaco\NexusOne`.
- Podpis Authenticode (B-05) potrzebny do instalacji bez ostrzeżenia SmartScreen.
- Nazwa klucza odinstalowania (`Uninstall\Nexus One`) wynika z `base_app_name` łatki 120 — do potwierdzenia na pierwszej
  instalacji.
