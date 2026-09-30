---
name: seed-vc
description: Seed-VC — zero-shot konwersja głosu (voice conversion): zamienia barwę głosu w ISTNIEJĄCYM nagraniu na inny głos z krótkiej próbki referencyjnej, bez potrzeby treningu i bez zmiany treści/tekstu wypowiedzi. Środowisko `/danaco/programy/dzwiek/konwersja-glosu/srodowisko/bin/python`, kod w `/danaco/programy/dzwiek/konwersja-glosu/seed-vc/program/`, modele w `/danaco/programy/modele/lektor/seed-vc/`. Użyj, gdy trzeba zmienić barwę już nagranego głosu (np. dubbing, ukrycie tożsamości mówcy za zgodą, dopasowanie barwy narracji do innej postaci) — nie do syntezy mowy z tekstu (od tego `python-lektor-xtts`/`python-lektor-voxcpm`/`python-lektor-f5`, które generują audio z tekstu, nie transformują istniejące nagranie). Zawsze za wyraźną zgodą osoby, której głos jest konwertowany lub klonowany.
---

# seed-vc — zero-shot konwersja głosu (voice conversion)

> **Aktualizacja 30.09.2026.** Środowisko `konwersja-glosu` ma teraz `torchcodec` 0.16.0 (wersja CPU), więc `torchaudio.save` do pliku działa bez wrappera; zapis do obiektu w pamięci (`BytesIO`) nadal nie jest obsługiwany. Opis pułapki 2 i wrapper `uruchom_bez_torchcodec.py` niżej pozostają bezpiecznym obejściem.

## 1. Do czego służy i mocne strony

Seed-VC to model **konwersji głosu** (voice conversion, VC) — w odróżnieniu od syntezy mowy z tekstu (TTS),
wejściem jest **już istniejące nagranie audio** (ktoś coś mówi), a model zamienia barwę/tożsamość głosu na
inną, zachowując treść wypowiedzi, intonację i czas trwania. To zero-shot — działa od razu z krótkiej
próbki docelowego głosu, bez treningu dedykowanego modelu.

**Mocne strony:**

- **Konwersja bez zmiany treści** — dokładnie to, co powiedział mówca źródłowy, ale głosem docelowym;
  różni się to fundamentalnie od TTS (który generuje mowę z tekstu od zera).
- **Dwa warianty modelu na serwerze**: bez kondycjonowania wysokości głosu (F0) — szybszy, do mowy
  konwersacyjnej; z kondycjonowaniem F0 (`--f0-condition True`) — wolniejszy, lepiej zachowuje melodię/
  intonację oryginału, ważne przy śpiewie lub wypowiedziach z wyrazistą intonacją.
- **Zero-shot** — jedna krótka próbka głosu docelowego (`--target`) wystarcza, bez fine-tuningu.
- Kod źródłowy w pełni dostępny lokalnie (`/danaco/programy/dzwiek/konwersja-glosu/seed-vc/program/`), łącznie ze skryptami `inference.py`
  (podstawowy), `inference_v2.py` (nowsza wersja architektury), `real-time-gui.py` (konwersja w czasie
  rzeczywistym, poza zakresem pracy wsadowej na serwerze bezokiennym).

### Kiedy NIE używać i czym zastąpić

- **Synteza mowy z tekstu** (nie ma jeszcze nagrania, tylko tekst do wypowiedzenia) — `python-lektor-xtts`/
  `python-lektor-voxcpm`/`python-lektor-f5`, nie seed-vc.
- **Zmiana tylko wysokości/tempa bez zmiany tożsamości głosu** — `rubberband-r3`, znacznie lżejsze
  narzędzie do tego węższego zadania (seed-vc zmienia CAŁĄ tożsamość barwy głosu, nie tylko parametry
  akustyczne).
- **Odszumianie/poprawa jakości istniejącego nagrania bez zmiany głosu** — `deep-filter`, nie seed-vc.
- **Śpiew z pełną kontrolą melodii/instrumentacji generowany od zera** — `python-muzyka-ace`
  (ACE-Step), nie seed-vc (seed-vc konwertuje istniejący wokal, nie tworzy nowej kompozycji).

## 2. Uruchamianie na serwerze Nexusa

- Interpreter środowiska: `/danaco/programy/dzwiek/konwersja-glosu/srodowisko/bin/python`.
- **Kod programu** (nie sama biblioteka Pythona) leży jako repozytorium w `/danaco/programy/dzwiek/konwersja-glosu/seed-vc/program/` —
  wywołuje się bezpośrednio skrypt `inference.py` z tego katalogu: `python /danaco/programy/dzwiek/konwersja-glosu/seed-vc/program/
  inference.py [opcje]`.
- **Modele w nowym układzie**: `/danaco/programy/modele/lektor/seed-vc/` — kilka wariantów checkpointów
  (`.pth`) i odpowiadających im plików konfiguracyjnych (`.yml`), m.in.:
  - `DiT_uvit_tat_xlsr_ema.pth` + `config_dit_mel_seed_uvit_xlsr_tiny.yml` — bez F0, szybszy (test:
    RTF ~3,7–4,3 na tym CPU).
  - `DiT_seed_v2_uvit_whisper_base_f0_44k_bigvgan_pruned_ft_ema_v2.pth` +
    `config_dit_mel_seed_uvit_whisper_base_f0_44k.yml` — z F0, wyższa jakość/44 kHz, wolniejszy (test:
    RTF ~5,3).
  Zawsze podawaj `--checkpoint`/`--config` jawnie wskazując te pliki — bez tego skrypt próbuje pobrać
  domyślny model z Hugging Face (`Plachta/Seed-VC`), co jest zbędne, skoro modele już są lokalnie.

- **PUŁAPKA 1 (potwierdzona w testach): `inference.py` otwiera `configs/hifigan.yml` ścieżką WZGLĘDNĄ do
  bieżącego katalogu roboczego**, nie względem lokalizacji samego skryptu — uruchomienie z dowolnego innego
  katalogu bez przygotowania kończy się `FileNotFoundError: configs/hifigan.yml`. **Rozwiązanie zgodne z
  zasadą „nie zmieniaj niczego w /danaco/programy"**: NIE uruchamiaj z katalogu `/danaco/programy/dzwiek/konwersja-glosu/seed-vc/program`
  (skrypt próbowałby też tam tworzyć katalog `./checkpoints/` — zapis do chronionego katalogu). Zamiast
  tego, w swoim katalogu roboczym zadania utwórz `configs/hifigan.yml` jako kopię oryginału:
  ```bash
  mkdir -p configs
  cp /danaco/programy/dzwiek/konwersja-glosu/seed-vc/program/configs/hifigan.yml configs/hifigan.yml
  ```
  Wtedy uruchamiaj z TEGO katalogu jako CWD — `HF_HUB_CACHE`/`./checkpoints` i `configs/hifigan.yml`
  wylądują w Twoim katalogu roboczym zadania, nie w `/danaco/programy`.

- **PUŁAPKA 2 (potwierdzona w testach): w tej instalacji `torchaudio.save()` (2.11.0) domyślnie wymaga
  biblioteki `torchcodec`, której NIE MA w tym środowisku** — `inference.py` kończy się błędem
  `ImportError: TorchCodec is required for save_with_torchcodec` tuż PO udanej konwersji (model policzył
  wynik poprawnie, tylko zapis na dysk zawodzi). **Obejście**: gotowy skrypt opakowujący
  `scripts/uruchom_bez_torchcodec.py` (dołączony do tego skilla) podmienia `torchaudio.save` na wersję
  opartą o `soundfile` PRZED uruchomieniem właściwego `inference.py` — używaj tego skryptu zamiast
  wywoływać `inference.py` bezpośrednio (patrz przepis 1). Nie modyfikuje niczego w
  `/danaco/programy/dzwiek/konwersja-glosu/seed-vc/program` — to zewnętrzny wrapper uruchamiany z Twojego katalogu roboczego.

- **PUŁAPKA 3 (potwierdzona w testach, ważna przy współdzielonym, ograniczonym miejscu na dysku): pierwsze uruchomienie pobiera
  ok. 2,9 GB dodatkowych modeli pomocniczych** (koder mówcy CAMPPlus ~27 MB, wokoder HiFT/BigVGAN
  44 kHz ~2,6 GB, ekstraktor wysokości RMVPE ~173 MB przy `--f0-condition True`) do
  `./checkpoints/hf_cache` **względem katalogu roboczego** — potwierdzone bezpośrednim pomiarem w testach
  (`du -sh checkpoints/` → 2,9 GB po jednym pełnym przebiegu z F0). **Nie pozwól, by każde zadanie ściągało
  to na nowo do jednorazowego katalogu roboczego** — ustaw `HF_HUB_CACHE` na stały, współdzielony katalog
  (np. `/sciezka/trwala/cache-seed-vc` albo inny trwały katalog projektu, NIE
  `/danaco/programy`) PRZED pierwszym uruchomieniem, żeby kolejne zadania korzystały z już pobranego cache
  zamiast pobierać ponownie:
  ```bash
  export HF_HUB_CACHE=/sciezka/trwala/cache-seed-vc
  ```
  (Uwaga: sam skrypt `inference.py` i tak nadpisuje `HF_HUB_CACHE` na `./checkpoints/hf_cache` na starcie —
  to nadpisanie dzieje się PRZED importem `hf_utils`, więc jedyny pewny sposób kontroli miejsca cache to
  konsekwentne uruchamianie zawsze z tego samego, trwałego katalogu roboczego jako CWD, nie sama zmienna
  środowiskowa.)

- **To program ciężki** — konwersja nawet krótkiego (4 s) nagrania zajęła 18–42 s czasu rzeczywistego i
  54 s–3min40s czasu CPU (wielowątkowe). Zawsze `nice -n 19 ionice -c3 timeout 600`, jeden proces naraz.

## 3. Przegląd opcji istotnych w praktyce

`inference.py` (uruchamiany przez wrapper `uruchom_bez_torchcodec.py`, patrz rozdz. 2):

| Opcja | Znaczenie |
|---|---|
| `--source <plik.wav>` | nagranie źródłowe (treść, którą zachowujemy) |
| `--target <plik.wav>` | próbka głosu docelowego (barwę, którą przejmujemy) |
| `--output <katalog>` | katalog wyjściowy (plik nazwany automatycznie wg wejść i parametrów) |
| `--checkpoint <plik.pth>` + `--config <plik.yml>` | wskaż lokalny model (patrz rozdz. 2, warianty) |
| `--diffusion-steps <N>` | liczba kroków dyfuzji (domyślnie 30; 15 sprawdzone w testach jako szybszy, wciąż sensowny kompromis) |
| `--length-adjust <X>` | dopasowanie długości wyniku względem źródła (1.0 = bez zmiany) |
| `--inference-cfg-rate <X>` | siła sterowania warunkiem docelowym (domyślnie 0.7) |
| `--f0-condition True/False` | kondycjonowanie wysokości głosu — użyj z modelem `..._f0_44k...` (patrz rozdz. 2) |
| `--auto-f0-adjust True/False` | automatyczne dopasowanie zakresu wysokości do głosu docelowego |
| `--semi-tone-shift <N>` | ręczne przesunięcie wysokości w półtonach |
| `--fp16 False` | wyłącz precyzję fp16 (sprawdzone jako bezpieczna wartość na CPU w testach) |

## 4. Przetestowane przepisy krok po kroku

Testy na przykładowych plikach
dołączonych do repozytorium seed-vc (`examples/source/source_s1.wav` przycięty do 4 s, `examples/
reference/s1p1.wav` przycięty do 6 s jako głos docelowy).

### Przepis 1 — podstawowa konwersja głosu (model bez F0, szybszy)

```bash
mkdir -p configs && cp /danaco/programy/dzwiek/konwersja-glosu/seed-vc/program/configs/hifigan.yml configs/
nice -n 19 ionice -c3 timeout 300 /danaco/programy/dzwiek/konwersja-glosu/srodowisko/bin/python \
  <sciezka_do_tego_skilla>/scripts/uruchom_bez_torchcodec.py \
  --source zrodlo.wav --target docelowy.wav --output wynik/ \
  --checkpoint /danaco/programy/modele/lektor/seed-vc/DiT_uvit_tat_xlsr_ema.pth \
  --config /danaco/programy/modele/lektor/seed-vc/config_dit_mel_seed_uvit_xlsr_tiny.yml \
  --diffusion-steps 15 --fp16 False
```

**Wynik próby**: 18,1 s (54,0 s CPU), log potwierdził `cfm loaded`, `length_regulator loaded`,
`RTF: 3.73`, wynikowy plik `wynik/vc_zrodlo_docelowy_1.0_15_0.7.wav` — mono, **22050 Hz**, 16-bit, 3,99 s
(zgodne z długością źródła — `--length-adjust` domyślnie 1.0 zachowuje czas trwania). Ostrzeżenia
`Warning: Skipped loading some keys due to shape mismatch` przy ładowaniu checkpointu są nieszkodliwe
(dotyczą pomocniczych buforów cache, nie głównych wag modelu).

### Przepis 2 — konwersja z kondycjonowaniem wysokości głosu (F0, wyższa jakość/44 kHz)

```bash
nice -n 19 ionice -c3 timeout 300 /danaco/programy/dzwiek/konwersja-glosu/srodowisko/bin/python \
  uruchom_bez_torchcodec.py \
  --source zrodlo.wav --target docelowy.wav --output wynik_f0/ \
  --checkpoint /danaco/programy/modele/lektor/seed-vc/DiT_seed_v2_uvit_whisper_base_f0_44k_bigvgan_pruned_ft_ema_v2.pth \
  --config /danaco/programy/modele/lektor/seed-vc/config_dit_mel_seed_uvit_whisper_base_f0_44k.yml \
  --f0-condition True --diffusion-steps 15 --fp16 False
```

**Wynik próby**: 41,7 s (3min40s CPU — wyraźnie wolniejszy niż wariant bez F0), log potwierdził
`Loading weights from nvidia/bigvgan_v2_44khz_128band_512x` (wokoder BigVGAN pobrany/wczytany przy
pierwszym użyciu — patrz pułapka 3 w rozdz. 2), `RTF: 5.28`. **Zastosowanie**: gdy oryginalne nagranie ma
wyrazistą melodię/intonację (śpiew, dramatyczna narracja), wariant F0 lepiej ją zachowuje niż wariant
podstawowy — kosztem znacznie dłuższego czasu przetwarzania.

### Przepis 3 — dopasowanie tempa wyniku (gdy docelowy głos naturalnie mówi wolniej/szybciej)

```bash
... --length-adjust 1.1 ...   # wynik o 10% dluzszy niz zrodlo
```

Przydatne, gdy głos docelowy ma naturalnie inne tempo mówienia niż źródło — subtelna korekta długości bez
oddzielnego przepuszczania wyniku przez `rubberband`.

### Przepis 4 — ręczne przesunięcie wysokości (gdy automatyczne dopasowanie F0 nie wystarcza)

```bash
... --f0-condition True --semi-tone-shift 3 ...   # podniesienie o 3 poltony
```

Do drobnej ręcznej korekty wysokości niezależnie od automatycznego dopasowania — np. gdy głos źródłowy i
docelowy mają znacząco różny naturalny rejestr.

## 5. Jakość studyjna, wydajność, limity i pułapki

- **Trzy pułapki krytyczne opisane szczegółowo w rozdz. 2** — brak `configs/hifigan.yml` względem CWD,
  brak `torchcodec` (użyj `scripts/uruchom_bez_torchcodec.py`), ~2,9 GB jednorazowego pobrania modeli
  pomocniczych przy pierwszym użyciu (kontroluj `HF_HUB_CACHE`/katalog roboczy, żeby nie pobierać
  wielokrotnie na dysku ze współdzielonym, ograniczonym miejscem).
- **Zawsze podawaj `--checkpoint`/`--config` jawnie** — bez tego skrypt próbuje własnego, innego modelu z
  Hugging Face zamiast lokalnych plików na serwerze.
- **Model bez F0 jest wyraźnie szybszy** (RTF ~3,7–4,3 vs. ~5,3 z F0 w testach) — używaj go jako domyślny
  wybór do zwykłej mowy konwersacyjnej, przełącz na wariant F0 tylko gdy jakość intonacji/melodii tego
  wymaga.
- **Zawsze zgoda właściciela głosu** — zarówno głosu źródłowego (którego treść jest zachowywana), jak i
  głosu docelowego (którego barwa jest klonowana) — to wymóg etyczny niezależny od licencji oprogramowania.
- **Ostrzeżenia `Skipped loading some keys due to shape mismatch`** przy ładowaniu checkpointu są normalne
  w tej wersji kodu/checkpointów (dotyczą buforów pozycyjnych/cache, nie głównych wag) — nie traktuj ich
  jako błędu blokującego.

## 6. Łączenie z innymi programami i weryfikacja wyniku

**Łańcuchy:**

1. Nagranie źródłowe (dowolne, np. eksport z `python-lektor-xtts`/prawdziwe nagranie) → `seed-vc`
   (konwersja barwy) → `rubberband-r3` (ewentualna dalsza korekta tempa/wysokości) → finalny miks.
2. Nagranie referencyjne klienta → `deep-filter` (odszumienie PRZED użyciem jako `--target`, czystsza
   próbka = lepsza konwersja) → `seed-vc`.
3. `seed-vc` (konwersja) vs. `python-lektor-xtts`/`python-lektor-voxcpm` (klonowanie w syntezie TTS) —
   wybór zależy od tego, czy jest już GOTOWE nagranie do przekonwertowania (seed-vc) czy dopiero TEKST do
   wypowiedzenia nowym głosem (TTS).

**Weryfikacja wyniku:**

- **`soxi wynik.wav`** — kontrola długości zgodnej z `--length-adjust` × długość źródła, częstotliwości
  próbkowania (22050 Hz wariant bez F0, wyższa dla wariantu 44k F0).
- **Odsłuch** — potwierdzenie, że treść/słowa pozostały niezmienione (to konwersja barwy, nie
  transkrypcja/resynteza), a barwa faktycznie przypomina głos docelowy.
- **Kod wyjścia procesu i obecność pliku w katalogu `--output`** — sprawdzaj oba (potwierdzone w testach,
  że błąd zapisu przez brakujący torchcodec pojawia się PO udanym obliczeniu wyniku — proces może wyglądać
  na „prawie udany" w logu mimo braku finalnego pliku, jeśli nie użyto wrappera z rozdz. 2).

## 7. Licencja

Seed-VC (kod) jest wydawany na licencji **MIT** — pełne użycie komercyjne bez ograniczeń. Modele pomocnicze
pobierane przy pierwszym użyciu (CAMPPlus, BigVGAN/HiFT, RMVPE) mają własne licencje poszczególnych
repozytoriów źródłowych na Hugging Face — sprawdź je indywidualnie przed użyciem produkcyjnym na dużą
skalę, jeśli wymagana jest pełna pewność prawna łańcucha licencyjnego. Niezależnie od licencji
oprogramowania, **konwersja/klonowanie głosu konkretnej osoby zawsze wymaga jej zgody**.
