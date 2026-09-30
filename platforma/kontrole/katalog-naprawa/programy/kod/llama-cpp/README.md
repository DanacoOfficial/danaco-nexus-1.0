# llama-cpp

MOSS-TTS v1.5: lektor PL do dlugich nagran i dialogow, klon glosu z probki (--reference); ok. 5 s mowy w 30 s. Wprost: /danaco/programy/dzwiek/lektor/moss/srodowisko/bin/python -m moss_tts_delay.llama_cpp --config /danaco/programy/dzwiek/lektor/moss/program/konfiguracja/cpu.yaml --text ... --output x.wav (z PYTHONPATH=/danaco/programy/dzwiek/lektor/moss/program/src).

## Polecenia

- `moss-tts` — MOSS-TTS v1.5: lektor PL do dlugich nagran i dialogow, klon glosu z probki (--reference); ok. 5 s mowy w 30 s. Wprost: /danaco/programy/dzwiek/lektor/moss/srodowisko/bin/python -m moss_tts_delay.llama_cpp --config /danaco/programy/dzwiek/lektor/moss/program/konfiguracja/cpu.yaml --text ... --output x.wav (z PYTHONPATH=/danaco/programy/dzwiek/lektor/moss/program/src). Kiedy: dluga narracja, audiobook, dialog kilku glosow; klon glosu z probki, gdy danaco-lektor nie wystarcza.
- `llama-cli` — Lokalny model jezykowy na CPU (llama.cpp); na dysku Qwen3-4B-Instruct w modele/obraz/enkodery; wolno. Tez llama-server, llama-mtmd-cli (obraz), llama-tts. Kiedy: tekst z modelu bez wysylania danych poza serwer.

Polecenia uruchamiaj z `/danaco/programy/bin` (są w PATH); nie wołaj plików z tego katalogu wprost.

## Zawartość

- `program/` — pliki programu w postaci z wydania — nie zmieniać ręcznie
- modele: `/danaco/programy/modele/lektor/moss-audio-tokenizer-onnx`
- modele: `/danaco/programy/modele/lektor/moss-tts-gguf`
- modele: `/danaco/programy/modele/obraz/enkodery`

## Sprawdzenie działania

```bash
/danaco/programy/dzwiek/lektor/moss/srodowisko/bin/python -m moss_tts_delay.llama_cpp --help >/dev/null 2>&1
/danaco/programy/bin/llama-cli --version >/dev/null 2>&1 || /danaco/programy/bin/llama-cli --help >/dev/null 2>&1
```

## Uwagi

- korzysta z katalogu llama-cpp
- wpis: usunąć z rejestru — model Qwen3-4B słaby i wolny (rejestr), agent pracuje na Claude; rozmiar przy moss-tts
