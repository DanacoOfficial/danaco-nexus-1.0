# python-obrazy

Interpreter Pythona ze srodowiskiem dziedzinowym. Python srodowiska: /danaco/programy/obraz/python-obrazy/srodowisko/bin/python.

## Polecenia

- `python-obrazy` — Interpreter Pythona ze srodowiskiem dziedzinowym. Python srodowiska: /danaco/programy/obraz/python-obrazy/srodowisko/bin/python. Kiedy: uruchomienie kodu w danym srodowisku.
- `diffusers-cli` — Obsluguje modele generujace obraz z biblioteki diffusers. Kiedy: generowanie albo przeksztalcanie obrazu modelem.
- `accelerate` — Uruchamia obliczenia modeli na wielu urzadzeniach. Kiedy: trenowanie lub uruchamianie modelu.
- `accelerate-config` — Uruchamia obliczenia modeli na wielu urzadzeniach. Kiedy: trenowanie lub uruchamianie modelu.
- `accelerate-estimate-memory` — Uruchamia obliczenia modeli na wielu urzadzeniach. Kiedy: trenowanie lub uruchamianie modelu.
- `accelerate-launch` — Uruchamia obliczenia modeli na wielu urzadzeniach. Kiedy: trenowanie lub uruchamianie modelu.
- `accelerate-merge-weights` — Uruchamia obliczenia modeli na wielu urzadzeniach. Kiedy: trenowanie lub uruchamianie modelu.

Polecenia uruchamiaj z `/danaco/programy/bin` (są w PATH); nie wołaj plików z tego katalogu wprost.

## Zawartość

- `srodowisko/` — środowisko Pythona programu — uruchamiane przez polecenie z bin/, nie aktywować
- modele: `/danaco/programy/modele/obraz/flux2-small-decoder` (VAE FLUX.2 w formacie diffusers; wspólny z sd-cpp)

## Sprawdzenie działania

```bash
python-obrazy --version >/dev/null 2>&1
diffusers-cli --help >/dev/null 2>&1
accelerate --help >/dev/null 2>&1
accelerate-config --help >/dev/null 2>&1
accelerate-estimate-memory --help >/dev/null 2>&1
accelerate-launch --help >/dev/null 2>&1
accelerate-merge-weights --help >/dev/null 2>&1
```

## Uwagi

- model SDXL-Turbo (modele/sdxl-turbo, 6,6 GB, licencja NC — wykaz 2.4) nie przenosić
- wpis: usunąć z rejestru — `diffusers-cli env` tylko wypisuje środowisko, nie generuje obrazów (generowanie: sd-cpp); rozmiar przy python-obrazy
- wpis: usunąć z rejestru — obliczenia na wielu urządzeniach, serwer bez GPU; rozmiar przy python-obrazy

## Stan i naprawy (28.09.2026)

**Model FLUX.2-Klein-4B w formacie diffusers.** Katalog `modele/obraz/flux2-klein-4b-diffusers` miał tylko
`model_index.json`, `LICENSE.md` i `vae/`. Pobranie się nie urwało: brak plików `.incomplete`,
a `.cache/huggingface/download` wymienia wyłącznie obecne pliki. Pobrano świadomie sam VAE, tak samo
na starym serwerze. Generowanie obrazu idzie przez sd-cpp (zob. Uwagi), więc niepełny katalog
(161 MB) przeniesiono 28.09.2026 do kosza (29.09 tej kopii w koszu już nie było).
sd-cpp ma komplet GGUF dla FLUX.2 klein i wygenerował próbny obraz (README sd-cpp).

Zamiennikiem do pracy na VAE FLUX.2 w diffusers jest `modele/obraz/flux2-small-decoder` — pełny enkoder
FLUX.2, mniejszy dekoder, 62 mln parametrów:

```python
from diffusers import AutoencoderKLFlux2
vae = AutoencoderKLFlux2.from_pretrained("/danaco/programy/modele/obraz/flux2-small-decoder")
```

Próba kodowania i dekodowania (256×256, CPU) dała średni błąd piksela 1,48 na skali 0–255, przy 1,45
dla usuniętego VAE (84 mln parametrów).

`modele/obraz/flux2-vae/split_files/vae/flux2-vae.safetensors` (VAE dla sd-cpp) ma format BFL, inne
nazwy kluczy i float32, więc nie wczytuje się wprost przez `from_pretrained`.

**Zostaje:** skill `katalog/skille/python-obrazy/SKILL.md` (przepisy 0, 3, 10, 11) nadal wskazuje
`flux2-klein-4b-diffusers/vae` — do przepięcia na `flux2-small-decoder` przez autora skilla.
