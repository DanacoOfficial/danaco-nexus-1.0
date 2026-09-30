---
name: audiocpp
description: >-
  audio.cpp (ggml, modele GGUF, CPU) na serwerze Danaco: jedno polecenie do zadań dźwiękowych – rozpoznawanie
  mowy (asr), wykrywanie mowy (vad), diaryzacja, separacja ścieżek, generowanie muzyki (gen), synteza mowy i
  klonowanie głosu, konwersja głosu, MIDI – oraz serwer HTTP z interfejsem w przeglądarce i konwerter wag do
  GGUF. Na dysku serwera jest jeden zestaw wag: generator muzyki z tekstu i opisu (rodzina minimax_music3) w GGUF. Użyj, gdy pada: muzyka
  z opisu i tekstu na CPU, zajrzyj do pliku GGUF, serwer modeli dźwięku, lista urządzeń. Szybsza i lepiej
  sprawdzona muzyka z opisu – acestep-cpp; lektor – piper i python-lektor-*; transkrypcja – whisperx.
license: audio.cpp – licencja projektu w /danaco/programy/dzwiek/audio-cpp/src/LICENSE; wagi każdego modelu mają własną licencję (generator muzyki ma licencję społeczności twórcy modelu – sprawdź ją przed użyciem komercyjnym).
---

# audio.cpp – zadania dźwiękowe na modelach GGUF

## 1. Polecenia

Trzy polecenia w `/danaco/programy/bin` (pliki źródłowe i dokumentacja: `/danaco/programy/dzwiek/audio-cpp/src/docs`,
np. `usage.md`, `music_generation.md`, `asr.md`, `tts.md`, `gguf.md`):

| Polecenie | Zadanie |
|---|---|
| `audiocpp-audiocpp_cli` | zadania `--task vad\|asr\|diar\|sep\|gen\|tts\|clon\|vc\|s2s\|align\|vdes\|spk\|svc\|midi` z modelem `--family` i `--model` |
| `audiocpp-audiocpp_server` | serwer HTTP z modelami w pamięci (interfejs `--ui`, punkty `/health`, `/v1/models`) |
| `audiocpp-audiocpp_gguf` | konwersja wag do GGUF z kwantyzacją i podgląd pliku (`--inspect`) |

Wersja: `audiocpp-audiocpp_cli --version` (`audio.cpp dev`, kompilacja Release, CPU). Urządzenia:
`audiocpp-audiocpp_cli --list-devices` wypisuje jedno – procesor (`CPU:0`). Serwer domyślnie zakłada GPU,
więc zawsze podawaj `--backend cpu`.

## 2. Modele na dysku

W `/danaco/programy/modele/muzyka/minimax-music3-gguf` leży generator muzyki `minimax_music3` (zadanie `gen`,
tekst piosenki wymagany, wagi w kwantyzacji `q4_k`). Inne rodziny (rozpoznawanie mowy, TTS i dalsze) wymagają wag
GGUF, których na serwerze nie ma; do tych zadań używa się innych skilli (whisperx, piper, python-lektor-*).
Podgląd pliku wag: `audiocpp-audiocpp_gguf --inspect /danaco/programy/modele/muzyka/minimax-music3-gguf/vocoder.gguf`
(pokazuje m.in. `tensors=121` i `model_spec_family=minimax_music3`). Opis zestawu: `audiocpp-audiocpp_cli --task gen
--family minimax_music3 --model /danaco/programy/modele/muzyka/minimax-music3-gguf --inspect`.

## 3. Generowanie muzyki

Domyślny zestaw komponentów szuka plików `q4_0`, a na dysku są `q4_k`, więc wskazuje się je jawnie opcjami
sesji (bez tego błąd `language_model_gguf file does not exist … language_model_q4_0.gguf`). Tekst piosenki jest
obowiązkowy (błąd `requires lyrics`); dla podkładu bez śpiewu podaje się `[Instrumental]`:

```bash
M=/danaco/programy/modele/muzyka/minimax-music3-gguf
audiocpp-audiocpp_cli --task gen --family minimax_music3 --model $M --backend cpu --threads 16 \
  --text 'spokojny fortepian, wolne tempo' --lyrics '[Instrumental]' --request-option duration_sec=30 \
  --session-option minimax_music3.language_model_gguf=language_model_q4_k.gguf \
  --session-option minimax_music3.rvq_depth_decoder_gguf=rvq_depth_decoder_q4_k.gguf \
  --session-option minimax_music3.flow_transformer_gguf=transformer_q4_k.gguf \
  --metrics --out muzyka.wav
```

`--metrics` wypisuje czas, długość dźwięku i współczynnik czasu rzeczywistego. Uwaga na czas: model ma
kilka miliardów parametrów i na CPU generuje wielokrotnie wolniej niż w czasie rzeczywistym; przy obciążonym
serwerze próba 5 sekund muzyki nie dała pliku w ciągu ok. 10 minut (działał jeden rdzeń, obciążenie serwera ok. 34). Uruchamiaj w tle (`nohup`) z limitem
czasu i zaczynaj od krótkiego fragmentu. Opcje wspólne: `--seed`, `--max-tokens`, `--temperature`, `--top-k`,
`--top-p`, `--num-inference-steps`, `--guidance-scale`, `--out-format pcm16|pcm24|float32`.

## 4. Serwer HTTP

```bash
audiocpp-audiocpp_server --host 127.0.0.1 --port 8090 --backend cpu --ui
curl http://127.0.0.1:8090/health       # {"status":"ok","backend":"cpu","models":0,"ui":true,...}
curl http://127.0.0.1:8090/v1/models    # {"object":"list","data":[]}
```

Serwer wymaga `--config plik.json` albo `--ui`; bez nich kończy się błędem `missing required --config`. Adres
zostaw na `127.0.0.1` (serwer nie ma uwierzytelniania). Ograniczenia pamięci: `--max-loaded-models`,
`--idle-unload-ms`, `--min-free-memory-mb`.

## 5. Pułapki

- **Backend CPU jest „dla przenośności”** (ostrzeżenie programu): pokrycie modeli i szybkość są niższe niż na GPU.
- **`--list-loaders` bez modelu** kończy się błędem o braku specyfikacji rodziny – lista rodzin jest w
  `src/docs/models` i w `src/model_specs`.
- **Wynik zapisuj** w katalogu projektu albo w `$TMPDIR`, nie w `~`.
- **Licencje wag**: wynik generowania muzyki podlega licencji modelu – sprawdź przed publikacją.

## 6. Próby poleceń

`audiocpp-audiocpp_cli --help 2>&1 | grep -q -- '--task'`, `audiocpp-audiocpp_server --help 2>&1 | grep -q -- '--port'`,
`audiocpp-audiocpp_gguf --help 2>&1 | grep -q -- '--inspect'` – kod 0.
