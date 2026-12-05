<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-api/nexus/tools/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# nexus/backend/nexus/tools

## Cel
Narzędzia agenta Nexusa: każdy moduł rejestruje w rejestrze (`base.py`) narzędzia jednej funkcji — pliki i dokumenty, obrazy, mowa, poczta, kalendarz, chmura, baza wiedzy, przeglądarka, strony, programy serwera, komputer użytkownika i strefy środowisk.

## Kto korzysta
Agent Nexusa (rejestr narzędzi `nexus.tools.base.registry`), usługi backendu (na przykład `cloud_accounts.py`, `cloud_service.py` importują `nexus.tools.cloud`), `doctor.py` (spis programów narzędzi `PROGRAMY_NARZEDZI`) i testy `backend/tests/` (`test_tools.py` sprawdza programy wołane przez `_program(...)` we wszystkich `*.py` tego katalogu).

Katalog zostaje płaski: `__init__.py` importuje automatycznie każdy moduł pakietu (`pkgutil`), a kod backendu importuje moduły po ścieżce `nexus.tools.<moduł>`; podział na podkatalogi zmieniłby te ścieżki.

## Wywołanie
Import pakietu rejestruje wszystkie narzędzia: `from nexus.tools import registry`. Testy: z katalogu `nexus/backend` `.venv/bin/python -m pytest -q tests/test_tools.py`.

## Moduły według funkcji
| Funkcja | Moduły |
|---|---|
| szkielet i wspólne | `__init__.py`, `base.py`, `common.py` |
| pliki, archiwa i dokumenty | `files.py`, `archive.py`, `office.py`, `ocr.py`, `tlumacz.py` |
| obrazy | `images.py`, `imaging.py`, `obrazy.py`, `selection.py` |
| mowa | `speech.py`, `transcription_process.py` |
| komunikacja i chmura | `poczta.py`, `kalendarz.py`, `cloud.py` |
| wiedza i sieć | `knowledge.py`, `research.py`, `przegladarka.py`, `external.py` |
| strony i zasoby | `strony.py`, `kit_www.py`, `ikony.py`, `zasoby.py`, `aplikacje.py` |
| programy, komputer i środowiska | `programs.py`, `pc.py`, `environment.py` |

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | programista | tak |
| `__init__.py` | pakiet narzędzi agenta: import modułów rejestruje narzędzia w rejestrze | programista | tak |
| `aplikacje.py` | szablony aplikacji serwera: wykaz i założenie projektu z gotowego szablonu | programista | tak |
| `archive.py` | archiwa ZIP: tworzenie i bezpieczne rozpakowanie | programista | tak |
| `base.py` | szkielet narzędzi agenta: kontekst wykonania, wynik, rejestr | programista | tak |
| `cloud.py` | chmura osobista (Nextcloud przez WebDAV): przeglądanie, pobieranie, zapis | programista | tak |
| `common.py` | funkcje pomocnicze wspólne dla narzędzi: rodzaje plików, strony, konwersje | programista | tak |
| `files.py` | rozpoznanie plików: metadane i jakość, podgląd stron, odczyt tekstu | programista | tak |
| `ikony.py` | ikony Iconify dla projektów i stron jako gotowy SVG | programista | tak |
| `images.py` | obróbka obrazów: poprawa skanów i zdjęć, retusz, powiększanie, konwersje formatów | programista | tak |
| `imaging.py` | analiza i korekcja obrazów (OpenCV): metryki jakości, kolory, ekspozycja, ostrość, perspektywa | programista | tak |
| `kalendarz.py` | kalendarz (CalDAV chmury): przegląd, dodawanie, zmiana, usuwanie po zatwierdzeniu | programista | tak |
| `kit_www.py` | katalog stron: szablony otwarte, biblioteki bloków i zestaw Danaco Web Kit | programista | tak |
| `knowledge.py` | baza wiedzy (Qdrant): indeksowanie i wyszukiwanie dokumentów po treści | programista | tak |
| `obrazy.py` | moduł Obrazy: usuwanie i zmiana tła, gumka obiektów | programista | tak |
| `ocr.py` | OCR: przeszukiwalne PDF (warstwa tekstowa), TXT i DOCX | programista | tak |
| `office.py` | dokumenty biurowe: konwersje (LibreOffice, Inkscape), tworzenie dokumentów, korekta językowa (LanguageTool) | programista | tak |
| `pc.py` | komputer użytkownika (Nexus Desktop dla Windows): informacje, pliki, PowerShell, zrzut ekranu | programista | tak |
| `poczta.py` | poczta e-mail: lista, wyszukiwanie, czytanie, szkice i wysyłanie po zatwierdzeniu | programista | tak |
| `programs.py` | programy serwera w rozmowie: spis i uruchamianie w piaskownicy | programista | tak |
| `przegladarka.py` | przeglądarka: agent otwiera stronę, klika i wypełnia pola | programista | tak |
| `research.py` | Research: strony WWW, wyszukiwanie, prace naukowe i baza wiedzy | programista | tak |
| `speech.py` | transkrypcja nagrań audio i wideo (faster-whisper na CPU) | programista | tak |
| `environment.py` | strefy środowisk: Windows 11, Android 15, Linux i studio projektowe | programista | tak |
| `strony.py` | Twórca stron: pliki szkicu strony, wersje i prośba o publikację | programista | tak |
| `tlumacz.py` | Tłumacz: dokumenty DOCX, PPTX, PDF, TXT i MD z zachowaniem układu | programista | tak |
| `transcription_process.py` | transkrypcja mowy uruchamiana w osobnym interpreterze | programista | tak |
| `zasoby.py` | biblioteki materiałów serwera: grafika, ruch, media | programista | tak |
| `selection.py` | prośba do człowieka o zaznaczenie obiektu na zdjęciu albo filmie (`ask_user_selection`) | programista | tak |
| `external.py` | zasoby z cudzych serwerów ściągnięte do strony użytkownika | programista | tak |

## Sprzątanie
Moduły nic nie zapisują w katalogu kodu; nowy moduł narzędzi dopisuje się do wykazu i do grupy funkcji wyżej.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
