<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0091-assets-mark-in-apps-web.md -->
<!-- Responsibility:   Documents 0091-assets-mark-in-apps-web.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0091: Zasoby znaku w Account Center i panelu administratora

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/packages/brand/scripts/sync-web.mjs`, `aplikacja/apps/account-center`, `aplikacja/apps/admin`
- Uzupełnia: ADR-0089 (wybór znaku), ADR-0013 (stan niezatwierdzony)

## Kontekst

Desktop i mobile pobierają zasoby aktywnego kierunku znaku własnymi skryptami i przyjmują tylko kierunek zatwierdzony ([W aplikacjach tylko zatwierdzony kierunek znaku](0130-only-approved-direction-mark.md)). Account Center i panel
administratora nie miały znaku, ikony karty ani logo w nagłówku, choć znak jest zatwierdzony i ma być w użyciu we wszystkich aplikacjach.

## Rozważone warianty

| Kryterium | A. Zasoby w repozytorium | B. Pobieranie skryptem, pliki poza git | C. Pobieranie w przeglądarce z adresu |
|---|---|---|---|
| Zgodność z desktopem i mobile | nie | tak | nie |
| Ryzyko wersjonowania niezatwierdzonego znaku | tak | nie | nie |
| Mignięcie nagłówka bez logo | nie | nie (logo czytane po stronie serwera) | tak |
| Zmiana znaku | commit z plikami | zmiana `active.txt` i budowa | zmiana `active.txt` i budowa |

## Decyzja

Wybrany wariant: pobieranie skryptem, pliki poza git. `pnpm sync-brand` (uruchamiany przed `dev` i `build`) wywołuje `packages/brand/scripts/sync-web.mjs`: sprawdza status kierunku, w razie potrzeby
buduje zasoby i kopiuje `favicon.svg`, `favicon-dark.svg`, `favicon.ico`, `apple-touch-icon.png` do `public/icons/` oraz `logo-mark.json` do `public/brand/`.
Strony czytają znak po stronie serwera (`readLogoMark` z `@nexus-mail/design-system/brand-server`, wspólny moduł obu aplikacji) i przekazują `Logo` do nagłówka i ekranu błędu logowania; ikony karty są linkowane tylko wtedy,
gdy plik istnieje, z uwzględnieniem ścieżki bazowej aplikacji. Manifest nie jest potrzebny, bo panele nie są instalowane.
Gdy na maszynie nie ma python3 albo rsvg-convert, skrypt ostrzega i zostawia aplikację bez znaku (strony działają, bez logo i ikon).

## Konsekwencje

- Obraz kontenera budujący aplikacje potrzebuje python3 i librsvg w etapie budowy albo przyjmuje stan bez znaku; decyzja o obrazie należy do zakresu wdrożeń.
- Po wyborze znaku przez właściciela panele nie wymagają zmian w kodzie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
