# Ikonografia

Dwie części o odrębnych zasadach: ikona aplikacji (znak na podkładzie platformy) i ikony interfejsu.

## Ikona aplikacji

Generator `packages/brand/scripts/build-assets.py` tworzy komplet dla wybranego kierunku znaku. Reguły:

| Platforma | Zasada |
|---|---|
| iOS | pełny kwadrat bez przezroczystości i bez własnej maski; zestaw rozmiarów iPhone i iPad, wariant ciemny (tło `#0D0F17`) i jednobarwny (tinted) |
| Android | adaptacyjna: osobne warstwy tła, pierwszego planu i jednobarwna; znak mieści się w kole 66 dp ze 108 dp; ikona powiadomień to biała sylweta 24 dp |
| Windows i Linux | ICO 16 do 256 px i PNG dla Tauri, w tym `Square*Logo.png` i `StoreLogo.png` |
| macOS | ICNS 16 do 1024 px |
| Web | `favicon.svg` z odmianą ciemną, ICO 16, 32, 48, ikony PWA 192 i 512, maskowalna 512 z marginesem 20%, `apple-touch-icon` 180, `safari-pinned-tab.svg` |
| Sklepy | ikona 1024 (App Store) i 512 (Google Play), grafika funkcji 1024 × 500 |
| Poczta | `bimi.svg` w profilu SVG Tiny PS, PNG do stopki 52 px w skalach 1, 2 i 3 |

Rysunek 16 px jest osobny, gdy kierunek znaku go definiuje (`glyphSmall`); inaczej skalowany jest ten sam rysunek.

## Ikony interfejsu

- Aplikacje nie dołączają biblioteki ikon: ikona jest elementem `ReactNode` przekazywanym do komponentu (`Button icon`, `IconButton`, `EmptyState icon`).
- Rysunek ikony interfejsu: siatka 24 px, obrys 2 px, zakończenia i łączenia zaokrąglone, kolor `currentColor`, więc ikona dziedziczy kolor roli tekstu.
- Ikona sama nie niesie znaczenia: ma nazwę dostępną (`IconButton label`) albo stoi obok tekstu i jest ukryta dla technologii asystujących (`aria-hidden`).
- Rozmiary jak w systemie ikon Nexusa (`design-tokens/icons.json`): 14 px znaczniki i metadane, 16 px w tekście i plakietkach, 20 px w przyciskach i paskach, 24 px samodzielnie,
  32 px w stanach pustych; obrys skaluje się wektorowo (1,5 px przy 16 px, 1,67 px przy 20 px, 2 px od 24 px). Cel dotyku zawsze co najmniej 24 px w web i 44 px w React Native.
- Ikony stanów łączą kształt z kolorem roli (`text.danger`, `text.success`, `text.warning`), bo kolor sam nie wystarcza.
- Zestaw ikon interfejsu Nexus (`repositories/nexus/marka/ui-kit/ikony`) jest wspólnym źródłem; ikona spoza niego wymaga rysunku według powyższych zasad.
