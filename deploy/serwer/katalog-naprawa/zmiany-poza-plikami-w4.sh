#!/usr/bin/env bash
# Zmiany serwera z naprawy prób programów rejestru (W4, 30.09.2026), których nie da się przenieść jako pliki
# pakietu: pobrania, pakiety środowisk, pamięć Hugging Face, cel rustup, prawa pliku. Skrypt jest zapisem
# tego, co wykonano na danaco-nexus, i pozwala powtórzyć to na czystym serwerze (idempotentny: sudo bash …).
# Dziennik zmian z kopiami zapasowymi: wykonanie/runda-2/g1/koordynator/katalog-zmiany.tsv.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Uruchom jako root: sudo bash $0" >&2; exit 1; }
UV=${UV:-/danaco/programy/bin/uv}
P=/danaco/programy

# plantuml: brakujący plik nakładki bin/plantuml (nakładka jest w pakiecie).
J=$P/grafika/plantuml/program/plantuml.jar
if [ ! -s "$J" ]; then
  install -d -m 2775 -g programy-zapis "$(dirname "$J")"
  curl -fsSL -o "$J" https://github.com/plantuml/plantuml/releases/download/v1.2026.8/plantuml-1.2026.8.jar
  echo "5e1ecfa8ecd32c90b03bbf3b1eb6f020943f98ab0fcf4032be31a0002ee2c462  $J" | sha256sum -c -
  chgrp -R programy-zapis "$P/grafika/plantuml"; chmod -R g+rwX,o+rX "$P/grafika/plantuml"
fi

# Pakiety środowisk Pythona w wersjach zainstalowanych 30.09.2026 (bez zmian istniejących pakietów; sprawdzone uv pip install --dry-run).
$UV pip install --python $P/bezpieczenstwo/semgrep/srodowisko/bin/python "typer==0.27.2" "opentelemetry-distro==0.58b0"
$UV pip install --python $P/wideo/awatary/fasterliveportrait/srodowisko/bin/python "colorama==0.4.6"
$UV pip install --python $P/dzwiek/konwersja-glosu/srodowisko/bin/python "torchcodec==0.16.0+cpu" --index-url https://download.pytorch.org/whl/cpu
$UV pip install --python $P/dzwiek/mowa/srodowisko/bin/python "torch==2.14.0+cpu" "transformers==5.17.0" \
  --index-url https://download.pytorch.org/whl/cpu --extra-index-url https://pypi.org/simple --index-strategy unsafe-best-match

# Cel Rust dla cargo-xwin.
RUSTUP_HOME=$P/kod/rust/rustup CARGO_HOME=$P/kod/rust/cargo $P/kod/rust/cargo/bin/rustup target add x86_64-pc-windows-msvc

# Flutter: blokada SDK. W4 dawała jej o+rw; od rundy 3 prawa 0664 i ACL kont grupy (zmiany-poza-plikami-r3.sh).
bash "$(dirname "$0")/zmiany-poza-plikami-r3.sh"
bash "$(dirname "$0")/zmiany-poza-plikami-r4.sh"

# ACE-Step: kod modelu zsynchronizowany z pakietem (kopie zapasowe: katalog-kopia).
$P/dzwiek/muzyka/ace-step/srodowisko/bin/python -c "
from pathlib import Path
from acestep.model_downloader import _sync_model_code_files as s
s('acestep-v15-turbo', Path('$P/modele/muzyka/ace-step-1.5'))"

# chatterbox: wspólne dane spacy_pkuseg (kopia z pamięci konta admin, gdzie zostały pobrane z GitHuba).
[ -f /danaco/cache/pkuseg/spacy_ontonotes.zip ] || {
  install -d -m 2775 -g programy-zapis /danaco/cache/pkuseg
  curl -fsSL -o /danaco/cache/pkuseg/spacy_ontonotes.zip \
    https://github.com/explosion/spacy-pkuseg/releases/download/v0.0.26/spacy_ontonotes.zip
  unzip -q -o /danaco/cache/pkuseg/spacy_ontonotes.zip -d /danaco/cache/pkuseg
}

# Pamięć Hugging Face (offline dla kokoro i F5-TTS): config kokoro + dowiązania do wag w modele/, wokoder vocos.
export HF_HOME=${HF_HOME:-/danaco/cache/huggingface} HF_HUB_OFFLINE=0
HF=$P/kod/python/srodowiska/wiedza/bin/hf
$HF download hexgrad/Kokoro-82M config.json
$HF download charactr/vocos-mel-24khz
S=$(ls -d "$HF_HOME"/hub/models--hexgrad--Kokoro-82M/snapshots/*)
ln -sfn $P/modele/lektor/kokoro-82m/kokoro-v1_0.pth "$S/kokoro-v1_0.pth"
ln -sfn $P/modele/lektor/kokoro-82m/voices "$S/voices"

# irb: gemy konta admin wymagają rbs >= 4.0 (jako konto, którego dotyczy).
echo "Konto admin: gem install rbs   # jako admin – naprawia UnsatisfiableDependencyError irb"
