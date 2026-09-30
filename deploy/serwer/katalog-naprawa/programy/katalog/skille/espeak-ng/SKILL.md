---
name: espeak-ng
description: >-
  eSpeak NG 1.52 na serwerze Danaco: szybka, wyraźnie syntetyczna synteza mowy (141 głosów, w tym
  polski, 104 warianty barwy) do plików WAV i potoków, transkrypcja IPA i fonemy, SSML oraz wejście
  fonemowe [[...]]. Najważniejsze zastosowanie to kontrola wymowy przed lektorem Piper, który używa
  tych samych fonemów eSpeak, czyli liczb, kwot, dat, telefonów i nazw firm. Nie na lektora dla
  klienta (do tego piper i python-lektor-*); głos mb-pl1 nie działa. Sięgaj, gdy pada: IPA, wymowa
  słowa, fonemy, robotyczny głos testowy, espeak, synteza mowy do testów.
license: eSpeak NG — GNU GPL v3. Dane głosów — mieszane licencje wolne (głównie GPL/MPL); generowany dźwięk
  bez ograniczeń.
---

# eSpeak NG 1.52 — szybka synteza mowy, fonemy i IPA

eSpeak NG to syntezator **formantowy**: generuje mowę z reguł języka, bez modelu AI i bez nagrań głosu.
Brzmi wyraźnie syntetycznie, ale startuje w milisekundy i zajmuje kilka MB RAM. Ma 141 głosów (języków),
w tym polski `pl`, 104 warianty barwy (`pl+f3`, `pl+Andrea` i inne), transkrypcję fonetyczną IPA
(`--ipa`) i fonemy (`-x`), obsługę SSML (`-m`) i wejście fonemowe w tekście (`[[…]]`).

Najważniejsze dla Danaco: **Piper, lektor neuronowy na serwerze, wymawia tekst fonemami eSpeak NG.**
`piper --debug` pokazał dla „Firma Danaco” fonemy `fˈirma danˈatsɔ`, identyczne z
`espeak-ng -v pl --ipa`. espeak-ng pozwala więc sprawdzić i poprawić wymowę, zanim uruchomi się
droższy lektor.

Wszystkie wyniki w tym skillu sprawdzono 29.09.2026 na serwerze Danaco (host `danaco-nexus`)
w `$TMPDIR/rozb/es`.

## Do czego służy i kiedy sięgać

- sprawdzanie wymowy przed lektorem Piper: nazwy firm, skróty, liczby, daty, numery telefonów (przepisy 3–5);
- transkrypcja IPA tekstu polskiego i innych języków;
- robocze nagrania: timing napisów, placeholder w montażu, test długości tekstu;
- odsłuch danych i kodu (`--punct`) oraz szybkie komunikaty w skryptach;
- nagrania wielojęzyczne do testów (141 języków).

### Kiedy nie używać i czym zastąpić

| Potrzeba | Narzędzie | Różnica |
|---|---|---|
| lektor dla klienta, naturalny głos | `piper` (modele `pl_PL-gosia-medium`, `pl_PL-darkman-medium`, `pl_PL-mc_speech-medium` w `/danaco/programy/modele/piper/`) | ten sam tekst: 0,61 s i 239 MB wobec 0,01 s i 7,5 MB espeak-ng; brzmi naturalnie |
| klon głosu, ekspresja, długie formy | `python-lektor-f5`, `python-lektor-xtts`, `python-lektor-voxcpm`, `moss-tts` | modele neuronowe, ciężkie, wolne na CPU |
| rozpoznawanie mowy (odwrotny kierunek) | `whisperx`, `python-mowa` | espeak-ng tylko syntezuje |
| głos `mb-pl1` (MBROLA) | niedostępny | `Cannot find MBROLA voice file 'pl1'`, na serwerze nie ma programu `mbrola` ani głosów |

## Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `/usr/bin/espeak-ng` (pakiet systemowy), w standardowym PATH |
| Wersja | `espeak-ng --version` → `eSpeak NG text-to-speech: 1.52.0  Data at: /usr/lib/x86_64-linux-gnu/espeak-ng-data` |
| Dane | `/usr/lib/x86_64-linux-gnu/espeak-ng-data` (25 MB, 125 pozycji, słownik polski `pl_dict` 76 620 B, tylko skompilowany) |
| Piper | `/danaco/programy/dzwiek/lektor/piper/program/piper` ma własną kopię `libespeak-ng.so.1.52.0.1` i `espeak-ng-data`, więc fonemy są te same |
| Rejestr | `/danaco/programy/katalog/rejestr/dzwiek.json`, status „dziala”, zweryfikowano 2026-09-29 |
| Wyjście | WAV `pcm_s16le`, 22050 Hz, mono, 16 bitów |

## Pliki tymczasowe i pamięć podręczna

- espeak-ng nie tworzy plików tymczasowych ani pamięci podręcznej. Zapisuje tylko `-w PLIK`, a
  `--stdout` pisze WAV na standardowe wyjście.
- **Zawsze używaj `-w` albo `--stdout`**, bo bez nich program próbuje odtworzyć dźwięk na urządzeniu
  audio, którego serwer nie ma.
- `--compile=pl` kompiluje słownik z plików źródłowych `pl_list` i `pl_rules` w bieżącym katalogu.
  **Na serwerze ich nie ma** (`find` nie znalazł), a dane w `/usr/lib/…` są tylko do odczytu. Wymowę
  koryguj w tekście (przepis 5).
- Nagrania robocze zapisuj w `$TMPDIR=/danaco/cache/konta/$USER/tmp`, a gotowe w projekcie. Nie zapisuj
  ich w `~`.

## Przegląd opcji

| Opcja | Działanie |
|---|---|
| `-v GŁOS[+WARIANT]` | głos i barwa: `pl`, `en-us`, `pl+f3`, `pl+Andrea`, `pl+klatt`; lista: `--voices`, `--voices=pl`, `--voices=variant` |
| `-w PLIK.wav`, `--stdout` | zapis do pliku albo na stdout |
| `-s N` | tempo w słowach na minutę (domyślnie 175) |
| `-p N` | wysokość 0–99 (50) |
| `-a N` | głośność 0–200 (100) |
| `-g N` | przerwa między słowami w jednostkach 10 ms |
| `-k N` | sygnalizacja wielkich liter (podniesienie tonu) |
| `-z` | bez końcowej pauzy po zdaniu |
| `-m` | SSML: `<break>`, `<prosody>`, `<emphasis>`, `<say-as interpret-as="characters">` |
| `-q` | bez dźwięku (z `--ipa` albo `-x` tylko analiza) |
| `--ipa`, `-x`, `-X` | IPA, fonemy eSpeak, fonemy ze śladem reguł tłumaczenia |
| `[[fonemy]]` w tekście | wymowa podana wprost w notacji eSpeak, np. `[[dan'ako]]` |
| `-f PLIK`, `--stdin` | tekst z pliku albo stdin |
| `-b 1/2/4` | kodowanie wejścia: UTF-8, 8 bit, 16 bit |
| `--punct[="znaki"]` | wymawianie interpunkcji |
| `--split=N` | dzielenie długiego nagrania na pliki co około N minut |
| `--compile=GŁOS` | kompilacja słownika (wymaga źródeł, których tu nie ma) |

## Przepisy krok po kroku

### 1. Nagranie robocze po polsku

```bash
espeak-ng -v pl -s 160 -w test_pl.wav "Dzień dobry, to jest test syntezy mowy po polsku, z polskimi znakami: ąćęłńóśźż."
ffprobe -v error -show_entries stream=codec_name,sample_rate,channels:format=duration -of compact test_pl.wav
```

Wynik: `pcm_s16le`, 22050 Hz, mono, 6,31 s nagrania w 0,01 s. Polskie znaki są wymówione poprawnie.
Tak szybko sprawdzisz, czy tekst mieści się w oknie sceny, zanim uruchomisz lektora.

### 2. Wymowa w IPA bez nagrywania

```bash
espeak-ng -v pl -q --ipa "Dzień dobry"      # dʑˈɛɲ dˈɔbrɨ
espeak-ng -v pl -q -x "Danaco"               # dan'atsO   (notacja eSpeak)
espeak-ng -v pl -q -X "Danaco"               # ślad reguł: Translate 'danaco', litera po literze
```

`ˈ` oznacza akcent. Notacja `-x` przydaje się do wejścia `[[…]]` w przepisie 5.

### 3. Liczby, daty, kwoty, skróty: jak to przeczyta

```bash
espeak-ng -v pl -q --ipa "Cena: 12,50 zł (rabat 10%)."
```

| Tekst | Jak przeczytał (według IPA) | Poprawka |
|---|---|---|
| `12,50 zł` | „dwanaście pięćdziesiąt zet eł” | „dwanaście złotych pięćdziesiąt groszy” |
| `12 zł 50 gr` | „dwanaście zet eł pięćdziesiąt gie er” | słownie |
| `10%` | „dziesięć procent” | poprawne |
| `29.09.2026` | „dwadzieścia dziewięć zero dziewięć dwa tysiące dwadzieścia sześć” | „dwudziestego dziewiątego września…” |
| `14:30` | „czternaście trzydzieści” | poprawne |
| `ul.`, `tel.` | „ul”, „tel” | „ulica”, „telefon” |
| `3/5` | „trzy slesz pięć” | „trzy przez pięć” albo „trzy łamane przez pięć” |
| `601 234 567` | „sześćset jeden milionów dwieście…” (jedna liczba) | `601-234-567`: „sześćset jeden, dwieście trzydzieści cztery, pięćset sześćdziesiąt siedem” |
| `API`, `REST` | „a pe i”, „rest” | poprawne |

Przed nagraniem w Piper przepuść cały skrypt przez `--ipa` i popraw zapis. Piper przeczyta go tak samo
(przepis 4).

### 4. Kontrola wymowy dla Pipera

```bash
echo "Firma Danaco" | piper --debug -m /danaco/programy/modele/piper/pl_PL-gosia-medium.onnx -f dan.wav 2>&1 | grep 'phoneme(s) to ids'
espeak-ng -v pl -q --ipa "Firma Danaco"
```

Piper wypisał `Voice uses eSpeak phonemes (pl)`, a potem `Converting 15 phoneme(s) to ids: fˈirma
danˈatsɔ`. espeak-ng dał ten sam wynik: `fˈirma danˈatsɔ`. Nazwa marki zostałaby przeczytana jako
„Danaco” z polskim „c”. Poprawkę sprawdź najpierw w espeak-ng (przepis 5), a dopiero potem generuj
nagranie w Piper.

### 5. Poprawienie wymowy: przepisanie albo fonemy

```bash
espeak-ng -v pl -q --ipa "Danako"                          # danˈakɔ
espeak-ng -v pl -q --ipa "Firma [[dan'ako]] Nexus"          # fˈirma danˈako nˈɛksus
espeak-ng -v pl -w fon.wav "Firma [[dan'ako]] Nexus"
```

Najprościej zmienić zapis w tekście dla lektora (`Danako`). Wejście `[[…]]` podaje fonemy wprost w
notacji `-x`. W Piper działa tylko przepisanie, bo on czyta zwykły tekst. Słownika `pl_extra` nie
skompilujesz, bo na serwerze nie ma źródeł.

### 6. Tempo, wysokość i barwa

```bash
for v in pl pl+f3 pl+Andrea pl+klatt; do espeak-ng -v $v -w w-$v.wav "Dzień dobry"; done
espeak-ng -v pl -s 120 -p 30 -w wolno_nisko.wav "…"
espeak-ng -v pl -s 220 -p 70 -w szybko_wysoko.wav "…"
```

Warianty zmieniają barwę i nieco tempo. „Dzień dobry” trwało 1,01 s (`pl`), 1,00 s (`pl+f3`), 0,89 s
(`pl+Andrea`) i 0,99 s (`pl+klatt`). `-s` zmienia długość nagrania proporcjonalnie, a `-p` wysokość.
`-a` zmienia tylko amplitudę, nie długość. Głośność między nagraniami wyrównuj na gotowym pliku
(`ffmpeg-normalize`).

### 7. SSML: pauzy, tempo, litera po literze

```bash
cat > ssml.xml <<'EOF'
<speak>Zwykły tekst. <break time="800ms"/> Po pauzie. <prosody rate="slow">Wolno wypowiedziane.</prosody> <emphasis>Ważne!</emphasis> <say-as interpret-as="characters">AGH</say-as></speak>
EOF
espeak-ng -v pl -m -f ssml.xml -w ssml.wav
```

Wynik: 5,75 s, a bez `<break>` 5,28 s, więc pauza doszła do wypowiedzi. `say-as characters` przeczytało
„AGH” jako litery (`ˌaɡjˌɛxˈa`). Bez `-m` znaczniki zostałyby odczytane jako tekst.

### 8. Potok do MP3 bez pliku pośredniego

```bash
espeak-ng -v pl --stdout "Test potoku do ffmpeg" | ffmpeg9 -v error -y -i - -c:a libmp3lame -b:a 64k potok.mp3
```

Wynik: MP3 o długości 1,85 s. espeak-ng pisze tylko WAV, a kodowanie należy do ffmpeg.

### 9. Pauza na końcu i sklejanie komunikatów

```bash
espeak-ng -v pl -w zpauza.wav "Koniec."        # 0,83 s
espeak-ng -v pl -z -w bezpauzy.wav "Koniec."    # 0,54 s
```

`-z` usuwa końcową ciszę po zdaniu. Przydaje się, gdy komunikaty są potem sklejane (`ffmpeg9 -f concat`)
i każdy dodatkowy fragment ciszy się sumuje.

### 10. Długi tekst podzielony na pliki

```bash
espeak-ng -v pl --split=1 -w seg.wav -f dlugi.txt
```

59 zdań dało pliki `seg_01.wav` (61,6 s), `seg_02.wav` (60,2 s), `seg_03.wav` (61,8 s) i `seg_04.wav`
(49,7 s). Podział wypada w najbliższym końcu zdania po upływie około N minut, a nazwy dostają numer
`_01`, `_02` i kolejne.

### 11. Odsłuch danych: interpunkcja i wielkie litery

```bash
espeak-ng -v pl --punct -w interpunkcja.wav "Cena: 12,50 zł (rabat 10%)."
espeak-ng -v pl -k 20 -w wielkie.wav "To jest WAŻNE słowo."
```

`--punct` nazywa znaki interpunkcyjne na głos, a `-k` podnosi ton przy wielkich literach. Pomagają
wyłapać pomyłki w danych i akronimach podczas szybkiego odsłuchu.

### 12. Inne języki

```bash
espeak-ng --voices=en
espeak-ng -v en-us -w test_en.wav "This is a short English test sentence."
espeak-ng -v de -q --ipa "Guten Tag"
```

Składnia jest ta sama dla wszystkich 141 głosów. IPA innych języków pomaga przy nazwach obcych
w polskim tekście (sprawdź zapis, a potem przepisz go po polsku dla lektora).

### 13. Tempo `-s` a rzeczywista liczba słów na minutę

100 powtórzeń słowa „słowo” (dwie sylaby) dało:

| `-s` | Czas | Słów na minutę |
|---|---|---|
| 120 | 58,54 s | 102 |
| 175 (domyślne) | 38,58 s | 156 |
| 250 | 26,30 s | 228 |
| 450 | 16,41 s | 366 |
| 1000 | 7,31 s | 821 |

Rzeczywiste tempo to około 0,85–0,9 wartości `-s` (zależy od długości słów i pauz). Program nie obcina
wartości powyżej 450. Do odsłuchu zostań przy 150–200.

### 14. Szkic napisów SRT z czasów wymowy

```bash
#!/bin/bash
# szkic-srt.sh TEKST.txt [TEMPO] — szkic napisów SRT z czasów wymowy espeak-ng (jedna linia = jeden napis)
set -euo pipefail
export LC_ALL=C
tekst=$1 tempo=${2:-160} przerwa=0.2
tmp=$(mktemp -d "${TMPDIR:-/tmp}/srt.XXXXXX")
czas() { awk -v t="$1" 'BEGIN{h=int(t/3600); m=int((t%3600)/60); s=t-h*3600-m*60; ms=int((s-int(s))*1000+0.5); if(ms==1000){ms=0;s+=1} printf "%02d:%02d:%02d,%03d", h, m, int(s), ms}'; }
start=0 nr=0
while IFS= read -r linia; do
  [ -z "$linia" ] && continue
  nr=$((nr+1))
  espeak-ng -v pl -s "$tempo" -z -w "$tmp/l.wav" "$linia"
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$tmp/l.wav")
  koniec=$(awk -v a="$start" -v b="$d" 'BEGIN{print a+b}')
  printf '%d\n%s --> %s\n%s\n\n' "$nr" "$(czas "$start")" "$(czas "$koniec")" "$linia"
  start=$(awk -v a="$koniec" -v p="$przerwa" 'BEGIN{print a+p}')
done < "$tekst"
rm -r "$tmp"
```

```bash
./szkic-srt.sh napisy.txt 147 > szkic.srt
```

Trzy linie („Witamy w materiale o bezpieczeństwie danych.”, „Pokażemy trzy proste zasady.”, „Po pierwsze:
silne hasła.”) dały w 0,08 s szkic `00:00:00,000 --> 00:00:02,775`, `00:00:02,975 --> 00:00:04,946` i
`00:00:05,146 --> 00:00:07,086` (przy `-s 160`). Porównanie z Piperem (`pl_PL-gosia-medium`) na tych
samych liniach: suma 7,35 s, a espeak-ng dał 7,44 s przy `-s 145` i 7,16 s przy `-s 150`. **Tempo
około 147 dobrze przybliża Pipera**, więc szkic nadaje się do planowania montażu przed nagraniem.
Ostateczne czasy wyznacz na nagraniu lektora (`whisperx` z czasami słów). `shellcheck` nie zgłosił
uwag, a `LC_ALL=C` chroni przed przecinkiem dziesiętnym z polskiej lokalizacji w `awk` i `printf`.

### 15. Normalizacja tekstu przed syntezą (espeak-ng i Piper)

```sed
# zamiany bezpieczne gramatycznie; skróty odmieniane (ul., godz., nr) popraw ręcznie
s/\bnp\. /na przykład /g
s/\btel\. /telefon /g
s/\([0-9]\+\),\([0-9][0-9]\) zł\b/\1 złotych \2 groszy/g
s/\([0-9]\+\) zł\b/\1 złotych/g
s/\([0-9]\{3\}\) \([0-9]\{3\}\) \([0-9]\{3\}\)/\1-\2-\3/g
```

```bash
sed -f normalizuj.sed skrypt.txt > skrypt-lektor.txt
espeak-ng -v pl -q --ipa -f skrypt-lektor.txt
grep -noE '\b(ul|al|pl|godz|pok|nr|ok|r|tys|mln)\. ' skrypt-lektor.txt   # skróty do ręcznej poprawy
```

Dla „tel. 601 234 567, np. rano. Cena 12,50 zł, dopłata 5 zł.” reguły dały „telefon 601-234-567,
na przykład rano. Cena 12 złotych 50 groszy, dopłata 5 złotych.”, a IPA potwierdziło odczyt grupami
cyfr i słowami zamiast liter. Ograniczenia:

- reguły rozróżniają wielkość liter („Tel.” na początku zdania zostało);
- polska odmiana ich przerasta: „2 zł” wymaga „2 złote”, a „przy ul. Długiej” wymaga „przy ulicy
  Długiej”; automatyczna zamiana na „ulica” albo „godzina” psuje gramatykę.

Dlatego skrypt zamienia tylko to, co jest bezpieczne gramatycznie, a pozostałe skróty wypisuje `grep`
do ręcznej poprawy. Ten sam plik po normalizacji podaj Piperowi.

### 16. Słownik wymowy nazw i masowe komunikaty

```bash
while read -r n; do printf '%s\t%s\n' "$n" "$(espeak-ng -v pl -q --ipa "$n")"; done < nazwy.txt > slownik-wymowy.tsv
while IFS=';' read -r id tekst; do espeak-ng -v pl -z -w "komunikaty/$id.wav" "$tekst"; done < komunikaty.csv
```

Słownik dla listy nazw:

| Nazwa | IPA | Ocena |
|---|---|---|
| Danaco | `danˈatsɔ` | do poprawy (przepis 5) |
| Nexus | `nˈɛksus` | dobrze |
| Shotcut | `ʃˈɔttsut` | źle, angielskie „cut” jako „cut” po polsku; zapis „Szotkat” |
| LilyPond | `lˈilɨ pˈɔnt` | do decyzji |
| IKEA | `ikˈɛa` | jako słowo, zgodnie z polskim zwyczajem |
| Wrocław, Gdańsk | `vrˈɔtswaf`, `ɡdˈaɲsk` | dobrze |

Tabelę daj do akceptacji osobie odpowiedzialnej za materiał, a poprawki wpisz do tekstu dla lektora.
100 komunikatów z pliku `id;tekst` powstało sekwencyjnie w 1,05 s (16 MB WAV). Przy takiej szybkości
równoległość nie jest potrzebna. Do dystrybucji skompresuj pliki do MP3 albo Opus przez `ffmpeg9`.

### 17. Komunikaty dla centrali telefonicznej i głos żeński

```bash
espeak-ng --voices=variant | awk 'NR>1{print $3}' | sort | uniq -c    # 18 żeńskich (F), 86 męskich (M)
espeak-ng -v pl+f3 -z --stdout "Dzień dobry, połączenie jest nagrywane." \
  | ffmpeg9 -v error -y -i - -ar 8000 -ac 1 -c:a pcm_mulaw ivr.wav
espeak-ng -v pl+f3 -z --stdout "Dzień dobry, połączenie jest nagrywane." \
  | ffmpeg9 -v error -y -i - -c:a libopus -b:a 16k ivr.opus
```

Wśród 104 wariantów jest 18 żeńskich i 86 męskich (kolumna Age/Gender, np. `--/F`, `70/F`). Głos
podstawowy `pl` jest męski, a żeński robi się dopisaniem wariantu (`+f1`…`+f5`, `+Andrea`, `+Alicia`).
Plik dla centrali to `pcm_mulaw` 8000 Hz: 2,47 s i 19 826 B. Wersja Opus 16 kb/s to 5553 B. Format
docelowy sprawdź w dokumentacji centrali (Asterisk przyjmuje WAV μ-law 8 kHz).

### 18. Z Pythona i pułapka nagłówka WAV przy `--stdout`

```python
import subprocess

def ipa(tekst: str, glos: str = "pl") -> str:
    return subprocess.run(["espeak-ng", "-v", glos, "-q", "--ipa", tekst],
                          capture_output=True, text=True, check=True).stdout.strip()

def wav(tekst: str, glos: str = "pl") -> bytes:
    return subprocess.run(["espeak-ng", "-v", glos, "-z", "--stdout", tekst],
                          capture_output=True, check=True).stdout

print(ipa("Zażółć gęślą jaźń"))                  # zˈaʒuwdʑ ɡˈɛɲɕlɔ̃ jˈaʑɲ
dane = wav("Test z Pythona")
print(round((len(dane) - 44) / (22050 * 2), 2))  # 0.97 s: licz z długości danych
```

WAV wypisany przez `--stdout` ma w nagłówku **zastępcze rozmiary** (RIFF `0x7ffff024`, data `0x7ffff000`),
bo program nie zna długości z góry. Plik z `-w` ma prawdziwe wartości (`0xa78c`). Moduł `wave` Pythona
ufa nagłówkowi i dla tego nagrania zwrócił 48 695,68 s zamiast 0,97 s. ffmpeg i ffprobe liczą z rozmiaru
pliku, więc podają dobrze 0,97 s. Z `--stdout` licz czas z liczby bajtów albo zapisuj przez `-w`.

### 19. Fonemy z pliku: phonemize

`phonemize` (fonemizator w środowisku syntezy mowy `dzwiek/glos`, backend espeak, polecenie w `/danaco/programy/bin`) zamienia
tekst na fonemy IPA w wielu językach, także po polsku, i przetwarza cały plik naraz. Nadaje się do przygotowania
danych syntezy mowy i do masowej kontroli wymowy, gdy `espeak-ng -q --ipa` byłby wołany wiersz po wierszu.

```bash
echo 'Dzień dobry' | phonemize -l pl                                 # dʑɛɲ dɔbrɨ
phonemize -l pl -b espeak --strip teksty.txt -o fonemy.txt              # wiersz na wiersz
echo 'Firma Danaco' | phonemize -l pl -b espeak -p ' ' -w ' | ' --strip # f i r m a | d a n a ts ɔ
```

`-p` ustawia separator głosek, `-w` separator słów, `--strip` usuwa końcowe separatory, `-o` zapisuje do pliku.
Flaga `-V` kończy się błędem, wersji nie ma po co sprawdzać. Próba z rejestru:
`echo 'Dzień dobry' | phonemize -l pl | grep -q 'dʑ'` (kod 0).

## Integracja z innymi programami serwera

- **piper:** kontrola wymowy przez `--ipa` przed syntezą (przepisy 3–5). Oba programy używają fonemów
  eSpeak NG 1.52.
- **ffmpeg9, ffmpeg-normalize:** konwersja do MP3/FLAC/AAC, normalizacja głośności, sklejanie
  komunikatów (przepisy 8–9).
- **whisperx:** odwrotny kierunek, czyli transkrypcja nagrań. Do kontroli nagrania lektora porównaj
  tekst rozpoznany z wejściowym.
- **Montaż:** placeholder audio w `auto-editor`, `python-wideo` i Shotcut, zamieniany na nagranie
  lektora po akceptacji tekstu.
- **Skrypty:** komunikaty głosowe w pipeline'ach (`espeak-ng -v pl --stdout … | ffmpeg9 …`).

## Wydajność

- Zdanie w około 0,01 s przy 7,5 MB RAM. Piper potrzebował dla tego samego zdania 0,61 s i 239 MB.
  Można generować tysiące komunikatów bez obciążania serwera.
- WAV 22 kHz mono zajmuje około 44 KB na sekundę. Długie teksty dziel (`--split`) albo koduj od razu
  do MP3 przez potok.
- Nie trzeba `nice` ani limitu procesów.

## Typowe błędy

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `Cannot find MBROLA voice file 'pl1'` | głos `mb-pl1` wymaga MBROLA, którego nie ma | `-v pl` albo wariant `pl+f3` |
| brak pliku, próba odtwarzania | nie podano `-w` ani `--stdout` | zawsze `-w` albo `--stdout` |
| kwoty i skróty przeczytane literami („zet eł”) | brak rozwinięcia skrótów | zapis słowny (przepis 3) |
| numer telefonu jako „milionów” | spacje jako separator tysięcy | myślniki albo zapis słowny |
| „Danaco” jako „danatso” (także w Piper) | polska reguła dla „c” | przepis 5: `Danako` albo `[[dan'ako]]` |
| znaczniki SSML czytane na głos | brak `-m` | `-m` |
| krzaki zamiast polskich liter | wejście nie w UTF-8 | `-b 1` albo `iconv` |
| `--compile=pl` się nie udaje | brak źródeł słownika | korekta w tekście |
| za długie przerwy przy sklejaniu | końcowa pauza każdego zdania | `-z` |
| `printf: … nieprawidłowa liczba` w skryptach z czasami | przecinek dziesiętny z `LANG=pl_PL.UTF-8` | `LC_ALL=C` w skrypcie (przepis 14) |
| absurdalna długość WAV w Pythonie albo innym programie | zastępczy nagłówek przy `--stdout` | `-w PLIK` albo liczenie z bajtów (przepis 18) |

## Checklista

- [ ] Nagranie przez `-w` albo `--stdout`, głos `pl` (nie `mb-pl1`).
- [ ] Skrypt dla lektora sprawdzony `--ipa`: liczby, kwoty, daty, skróty, nazwy własne.
- [ ] Poprawki zapisane w tekście, który trafi do Pipera, a nie tylko w notatce.
- [ ] Format docelowy (MP3/FLAC) i głośność ustawione przez ffmpeg.
- [ ] espeak-ng nie trafia do materiału dla klienta, chyba że klient wprost chce głos syntetyczny.

## Ścieżka nauki

1. **Podstawy:** `-v`, `-w`, `-s`, `-p`, warianty barwy (przepisy 1 i 6).
2. **Fonetyka:** `--ipa`, `-x`, `-X`, wejście `[[…]]` (przepisy 2 i 5).
3. **Przygotowanie tekstu dla lektora:** liczby, daty, skróty, kontrola Pipera (przepisy 3–4).
4. **Sterowanie nagraniem:** SSML, `-z`, `--split`, potoki do ffmpeg (przepisy 7–10).
5. **Szerzej:** inne języki, `--punct`, `-k`, integracja z montażem i transkrypcją (przepisy 11–12).
6. **Planowanie montażu i produkcja:** tempo a słowa na minutę, szkic SRT dopasowany do Pipera,
   normalizacja tekstu, słownik wymowy, masowe komunikaty, formaty telefoniczne, Python (przepisy 13–18).

## Licencja

eSpeak NG jest wydany na licencji **GNU GPL v3 lub nowszej** (`/usr/share/doc/espeak-ng/copyright`:
„either version 3 of the License, or…”; pojedyncze pliki, np. `ieee80.c`, mają własne liberalne warunki). Dane językowe mają licencje wolne, głównie GPL i MPL.
Uruchamianie programu nie nakłada warunków na wygenerowane nagrania. GPL dotyczy tylko rozpowszechniania
samego programu i jego zmian. Modele Pipera mają własne licencje, opisane w karcie modelu i skillu
`piper`.
