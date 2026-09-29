# Android przez briefcase, szablony alternatywne, pełny pyproject.toml

Uzupełnienie SKILL.md — połączenie z istniejącym Android SDK serwera, jak uniknąć domyślnej zależności
GUI (Toga/GTK) przy projektach konsolowych, oraz pełna zawartość wygenerowanego `pyproject.toml` do
wglądu.

## Android — WYNIK RZECZYWISTEGO TESTU: Briefcase NIE używa wspólnego Android SDK wprost

Serwer Nexusa ma już skonfigurowany Android SDK dla innych narzędzi (Flutter, `adb`, Gradle — patrz
`programy -p android-sdk`, `$ANDROID_HOME=/danaco/programy/kod/android/sdk`). Można by założyć, że Briefcase
automatycznie z niego skorzysta — **przetestowano to wprost i założenie okazało się BŁĘDNE** (patrz
SKILL.md, przepis 12, `briefcase create android gradle --no-input`):

Briefcase sprawdza DOKŁADNĄ wersję Android SDK Command-Line Tools (wymaga 19.0) i wspólny SDK serwera
jej nie ma — Briefcase zgłasza `WARNING: Incompatible Command-Line Tools Version` i **pobiera WŁASNĄ,
odrębną kopię SDK** do swojego katalogu danych, zamiast korzystać ze wspólnej instalacji. To zresztą
DOBRZE z punktu widzenia zasady „nie zmieniaj niczego w /danaco/programy" — Briefcase i tak by nie
ruszał wspólnego SDK. Proces zatrzymuje się na kroku akceptacji licencji Android SDK, który wymaga
INTERAKCJI (`Review licenses... (y/N)?`) niezależnie od `--no-input`.

**Co to oznacza praktycznie dla zadania klienta „spakuj aplikację Python na Androida":**
1. Sama komenda `briefcase create android gradle` pobierze własny, mniejszy pakiet Command-Line Tools
   (rząd 100-150 MB, w teście zakończyło się w 11 s po stronie pobierania) — mieści się to w polityce
   sieciowej (HTTPS/443) i w rozsądnym limicie czasu, ALE dodaje realne obciążenie sieciowe/dyskowe
   przy KAŻDYM nowym projekcie Android na tym serwerze (pierwsza budowa danego projektu na nowym
   klonie/koncie).
2. Licencje SDK trzeba zaakceptować JEDNORAZOWO — albo interaktywnie (poza zasięgiem agenta), albo
   przez przygotowanie z góry katalogu `licenses/` z odpowiednimi plikami hash akceptacji (mechanizm
   `sdkmanager --licenses`/pliki `android-sdk-license` — do przygotowania i przetestowania OSOBNO,
   jeśli dane zlecenie klienta rzeczywiście wymaga pełnej budowy APK, nie tylko przygotowania kodu).
3. Sam etap pobierania SDK NIE zaśmiecił dysku po nieudanym zakończeniu (zweryfikowano `du -sh`
   katalogu projektu = 224 KB po całej próbie) — Briefcase sam sprząta po nieudanej/niedokończonej
   instalacji, co jest bezpieczne dla współdzielonego serwera nawet przy powtarzanych próbach.

**Wniosek:** NIE obiecuj klientowi pełnej budowy APK jako pewnej w pierwszym podejściu — zawsze zacznij
od `briefcase create android gradle --no-input` i zgłoś DOKŁADNIE ten komunikat o licencjach jako
kolejny krok wymagający jednorazowej decyzji (Operatora albo klienta), zanim przejdziesz do `build`/
`package`.

## Unikanie domyślnej zależności GTK — szablon inny niż Toga

Domyślny szablon `briefcase-template` generuje aplikację **Toga** (własny framework GUI BeeWare) —
stąd bariera `libcanberra-gtk3-module` z przepisu 4 SKILL.md. Dla zadania klienta, które NIE potrzebuje
żadnego GUI (czysty skrypt/usługa opakowana do dystrybucji), dwie ścieżki:
1. Wygeneruj projekt normalnie (`briefcase new`), potem USUŃ zależność od `toga` w `pyproject.toml`
   (sekcja `requires`) i zastąp `src/<nazwa>/app.py` zwykłym skryptem bez importu `toga` — Briefcase
   nadal opakuje go w standardowy proces uruchomieniowy platformy docelowej.
2. Wskaż inny szablon community przez `--template <url_repo>` przy `briefcase new` — społeczność
   BeeWare utrzymuje warianty szablonów dla innych frameworków GUI (PySide/Qt, PyGame) — sprawdź
   najpierw, czy dany szablon jest osiągalny przez `git clone` (HTTPS/443) zanim obiecasz to klientowi.

## Pełna zawartość wygenerowanego `pyproject.toml` (przepis 3 SKILL.md, do wglądu)

```toml
# This project was generated with 0.4.5 using template: https://github.com/beeware/briefcase-template @ v0.4.5
[tool.briefcase]
project_name = "Projekt Testowy"
bundle = "pl.danaco"
version = "0.0.1"
url = "https://danaco-group.pl"
license = "BSD-3-Clause"
license-files = ["LICENSE"]
author = "Danaco"
author_email = "test@danaco-group.pl"

[tool.briefcase.app.aplikacja_testowa]
formal_name = "Aplikacja Testowa"
description = "Aplikacja testowa Nexusa"
long_description = """More details about the app should go here.
"""
sources = ["src/aplikacja_testowa"]
test_sources = ["tests"]
requires = []
test_requires = ["pytest"]

[tool.briefcase.app.aplikacja_testowa.macOS]
# (sekcje per-platforma z dodatkowymi zaleznosciami, obciete dla zwiezlosci)
```
Zwróć uwagę na strukturę `[tool.briefcase.app.<nazwa>.<platforma>]` — Briefcase pozwala deklarować
RÓŻNE zależności Python per platforma docelowa (np. `PySDL2` tylko dla `windows`, biblioteka natywna
tylko dla `macOS`) w tym samym pliku konfiguracyjnym, bez rozdzielania na osobne projekty.

## Kiedy briefcase, kiedy czysty flatpak-builder

Dla PROJEKTU PYTHON klienta zawsze zaczynaj od `briefcase` (przepisy 1-6 SKILL.md) — jeśli docelowym
formatem ma być Flatpak, `briefcase package linux flatpak` wygeneruje manifest automatycznie z
metadanych `pyproject.toml`, bez ręcznego pisania YAML. Sięgaj po CZYSTY `flatpak-builder` z ręcznym
manifestem (przepisy 7-11 SKILL.md) tylko gdy: (a) aplikacja klienta NIE jest w Pythonie (C/C++/Rust/
Node — Briefcase nie ma tu zastosowania), albo (b) potrzebna jest pełna kontrola nad manifestem
(niestandardowe `finish-args`, wiele modułów budowanych osobno), której automatyczne generowanie
Briefcase nie zapewnia.
