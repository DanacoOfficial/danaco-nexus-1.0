# ADR-0038: Dostęp do modułów sidebara z menu i klawiatury

- Status: zaakceptowana (wdrożenie po budowie oficjalnej `linux-x64`)
- Data: 2026-09-30

## Kontekst
Sidebar (ADR-0026) ma pięć modułów: Asystent, Cloud, Kolekcje, Notatki, Historia. `Ctrl+Shift+.`
otwiera tylko Asystenta; pozostałe moduły są osiągalne wyłącznie przez akcje przypięte do paska
narzędzi (`kActionSidePanelShowNexus*`), które użytkownik musi sam przypiąć. Brak pozycji w menu
aplikacji i skrótów utrudnia odkrycie modułów (PRD BR-03) i uniemożliwia test E2E panelu Cloud
(test steruje przeglądarką klawiaturą przez xdotool).

## Decyzja
- Menu aplikacji: podmenu „Nexus One” z pozycjami pięciu modułów (polecenia
  `IDC_SHOW_NEXUS_*_SIDE_PANEL` już istnieją w łatce 040) i ustawieniami Nexus.
- Skróty `Alt+Shift+1…5` (Asystent, Cloud, Kolekcje, Notatki, Historia) w `accelerator_table.cc`;
  kombinacje wolne w Chromium na Linux/Windows; na macOS `Cmd+Option+1…5`.
- Akcje modułów domyślnie przypięte nie są (pasek bez zmian względem upstream).
- Test przeglądarkowy: każdy skrót otwiera właściwy wpis panelu; E2E `nexus-one.spec.ts` otwiera
  panel asystenta skrótem (`side-panel.ts`).

## Stan wykonania (11.10.2026)
- Windows i Linux: pięć wpisów `Alt+Shift+1…5` w tabeli skrótów łatki 040, test `ModuleShortcutsOpenModules`
  w `nexus_interactive_uitest.cc` napisany, nieuruchomiony.
- macOS: skróty `Cmd+Option+1…5` mają osobną tabelę (`global_keyboard_shortcuts_mac.mm`); niewykonane do czasu
  Maca (B-09). Podmenu „Nexus One” w menu aplikacji bez zmian.

## Konsekwencje
- Zmiana łatki 040 wymaga przebudowy; wdrażana po zakończeniu budowy oficjalnej, żeby nie
  unieważniać trwającej kompilacji.
- Skróty trafiają do `docs/sidebar.md` i do UX.
