---
name: carla
description: Carla 2.5.10 (polecenie `carla`, pakiet systemowy) – host wtyczek audio LV2, LADSPA, DSSI, VST2/VST3 i SF2/SFZ z oknem do budowy łańcucha efektów i instrumentów oraz z trybem bez okna (`--no-gui`) dla projektów .carxp. Użyj, gdy trzeba załadować projekt Carla albo sprawdzić wersję i obsługiwane wtyczki. Do jednorazowego przepuszczenia pliku przez wtyczkę LV2 wybierz lv2apply, do renderu muzyki i miksu – programy z działu dźwięk.
---

# carla – host wtyczek audio

## 1. Do czego służy

Carla wczytuje wtyczki (LV2, LADSPA, DSSI, VST2, VST3, SF2, SFZ) i łączy je w rack albo patchbay. Nakładka
`/danaco/programy/bin/carla` uruchamia ją systemowym Pythonem (`/usr/bin/python3`, ma PyQt5) – Python z `PATH`
nie ma PyQt5 i bez nakładki program kończy się `ModuleNotFoundError`.

Kiedy NIE: pojedynczy plik audio przez jedną wtyczkę – `lv2apply`; render bez okna z serwera JACK-a wymaga
uruchomionego JACK-a (na serwerze go nie ma) – dla wsadowej obróbki użyj `sox` albo `ffmpeg`.

## 2. Wywołanie

```bash
carla --version                                   # „Using Carla version 2.5.10”, wersja Pythona i PyQt
QT_QPA_PLATFORM=offscreen carla --version         # to samo bez ekranu
carla --no-gui projekt.carxp                      # bez okna (potrzebuje serwera JACK)
DISPLAY=:99 carla projekt.carxp                   # okno na ekranie serwera (konto z dostępem do ekranu)
```

Pomocnicze warianty: `carla-single` (jedna wtyczka), `carla-rack`, `carla-patchbay`, `carla-settings`.

## 3. Pułapki

- Bez `DISPLAY` i bez `--no-gui` okno się nie otworzy; do prób używaj `QT_QPA_PLATFORM=offscreen`.
- Ostrzeżenie „LRDF Support not available” jest nieszkodliwe.
- Wtyczki VST2/VST3 z Windows nie działają; szukaj wersji LV2 (`lv2ls` wypisuje zainstalowane).
