---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0003. Electron nie jest używany

## Kontekst i problem

Zlecenie dopuszcza Electron „tylko jeśli potrzebny”. Trzeba ustalić, czy którakolwiek funkcja wymaga
Electronu (np. okno ustawień, aktualizator, narzędzia pomocnicze).

## Analiza funkcji

| Funkcja | Realizacja w Chromium | Electron potrzebny? |
|---|---|---|
| Strony wewnętrzne (ustawienia, historia, asystent, Cloud) | WebUI (`content/public/browser/web_ui_controller.h`) | nie |
| Sidebar z panelami | `SidePanelRegistry`, `SidePanelEntry` (`chrome/browser/ui/views/side_panel/`) | nie |
| Aktualizator | `//chrome/updater` (Omaha 4) | nie |
| Instalator Windows | `mini_installer` + `setup.exe` (`chrome/installer/`) | nie |
| Pakiety Linux | `chrome/installer/linux` (deb, rpm) | nie |
| Integracja systemowa (powiadomienia, schowek, protokoły) | `chrome/browser/notifications`, `ui/base/clipboard`, `shell_integration` | nie |
| Aplikacje pomocnicze (Crashpad) | `third_party/crashpad` | nie |

## Decyzja

Electron nie jest używany w żadnym komponencie. Każda funkcja jest realizowana w drzewie Chromium lub jako
usługa backendowa.

## Konsekwencje

- Dobre: jedna kopia silnika Chromium w produkcie (Electron dodałby drugą, ≈ 150 MB, z osobnym cyklem łatek).
- Dobre: brak dodatkowej powierzchni ataku (Node.js w procesie z dostępem do systemu).
- Złe: brak — każda potrzebna funkcja ma odpowiednik w Chromium.
