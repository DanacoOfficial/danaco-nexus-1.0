---
name: python-nlp-pl
description: Interpreter Pythona ze środowiskiem NLP dla języka polskiego — spaCy (pl_core_news_lg: tokenizacja, lematyzacja, POS, składnia, encje), Stanza PL (drzewa zależności), textstat (czytelność), BERTopic i sentence-transformers na modelu MMLW (tematy, podobieństwo semantyczne). Sięgaj po ten skill, gdy potrzebna jest analiza gramatyczna/składniowa polskiego tekstu, grupowanie wielu tekstów w tematy, ocena czytelności albo podobieństwo semantyczne dwóch tekstów — nie do samej ekstrakcji fraz kluczowych z jednego dokumentu (to `slowa-kluczowe`) i nie jako CLI (to interpreter Pythona ze środowiskiem, skrypty pisze i uruchamia agent).
---

# python-nlp-pl — środowisko Pythona NLP dla polskiego (spaCy, Stanza, textstat, BERTopic, sentence-transformers)

## 1. Do czego służy i mocne strony

`python-nlp-pl` to **nie CLI**, a interpreter Pythona z zainstalowanym środowiskiem NLP dla polskiego:
spaCy z modelem `pl_core_news_lg`, Stanza z modelami PL, textstat, KeyBERT, BERTopic i
sentence-transformers (model MMLW). Agent pisze mały skrypt `.py` w `proby/` i uruchamia go
`python-nlp-pl skrypt.py` — tak jak `python-mowa`/`python-3d` w rejestrze programów. Ten sam model MMLW
(`mmlw-retrieval-roberta-large`) i biblioteka KeyBERT są **współdzielone** ze skillem `slowa-kluczowe`
(wrapper `/danaco/programy/bin/slowa-kluczowe`) — po ekstrakcję fraz kluczowych z **jednego** dokumentu
sięgaj po ten, osobny skill; ten dokument skupia się na tym, czego `slowa-kluczowe` nie robi: analiza
gramatyczna/składniowa (spaCy, Stanza), czytelność (textstat), grupowanie **wielu** tekstów w tematy
(BERTopic) i podobieństwo semantyczne dwóch tekstów wprost przez embeddingi (sentence-transformers).

**Mocne strony:**
- **spaCy `pl_core_news_lg`** — pełny potok: tokenizacja, lematyzacja, POS, morfologia, **parser
  zależności** (`dep_`, `head`) i **rozpoznawanie nazwanych encji** (`persName`, `orgName`, `placeName`,
  `date`) w jednym wywołaniu, ładowanie **poniżej 1 s** (zmierzone: 0,44 s) — dużo szybsze niż Stanza.
- **Stanza PL** — niezależny od spaCy parser zależności (UD, `deprel`+`head` w numeracji słów), przydatny
  jako **drugi silnik do potwierdzenia** analizy składniowej albo gdy potrzebny format Universal
  Dependencies wprost (integracje zewnętrzne). Ładowanie ok. 2-4 s.
- **textstat** — biblioteka czytelności z **jawnym wsparciem polskiego** (`textstat.set_lang("pl")`,
  inne współczynniki formuły Flescha dla PL), plus metryki niezależne od języka (`lexicon_count`,
  `sentence_count`, `syllable_count`) — szybka (kilka s), bez modelu do ładowania.
- **BERTopic + sentence-transformers (MMLW)** — grupowanie **wielu** krótkich tekstów (np. wpisów
  blogowych, tytułów artykułów) w tematy na podstawie embeddingów semantycznych, bez potrzeby
  nadzorowanego treningu; oraz gotowy `SentenceTransformer` do liczenia podobieństwa semantycznego
  dwóch tekstów (kosinus embeddingów) niezależnie od BERTopic.

**Kiedy NIE używać i czym zastąpić:**
- **Frazy/słowa kluczowe z jednego dokumentu (SEO, tagi)** — skill `slowa-kluczowe` (ten sam MMLW+KeyBERT,
  ale opakowany w gotowe CLI z filtrowaniem fraz rzeczownikowych) — nie pisz tego od nowa tutaj.
- **Kontrola zrozumiałości jednym poleceniem, bez pisania skryptu** — `fog-pl` (ten sam pakiet nlp-pl,
  osobny wrapper CLI, licznik sylab dedykowany dla polskiego, bez zależności od nltk — patrz pułapka
  niżej dotycząca `textstat`).
- **Sprawdzanie pisowni/gramatyki** — `hunspell`/`aspell`/`languagetool-server`, nie ten skill (spaCy/
  Stanza to analiza składniowa, nie korektor).
- **Synonimy, tezaurus** — `tezaurus` (mythes-pl) albo Słowosieć przez `python-tekst-pl`
  (Morfeusz+Słowosieć) — inny pakiet Pythona, inne środowisko (`python-tekst-pl`, nie `python-nlp-pl`).
- **Bardzo duże korpusy (tysiące dokumentów) do BERTopic** — na CPU embeddingi MMLW dla dużej liczby
  dokumentów będą wolne (rzędu sekund na dokument dla modelu large); do wstępnego, szybkiego podglądu
  tematów na dużym korpusie lepszy prostszy model embeddingów albo próbka, nie cały zbiór na raz.

## 2. Uruchamianie na serwerze Nexusa i warunki piaskownicy

`python-nlp-pl` to **interpreter**, nie polecenie z argumentami tekstowymi — wywołanie ma postać
`python-nlp-pl skrypt.py [argumenty]` albo `python-nlp-pl -c "kod"`. Wrapper (`sh`):
```sh
export STANZA_RESOURCES_DIR="${STANZA_RESOURCES_DIR:-/danaco/programy/modele/tekst/stanza-pl}"
export MMLW_MODEL="${MMLW_MODEL:-/danaco/programy/modele/tekst/mmlw-retrieval-roberta-large}"
export PYTHONPATH="/danaco/programy/tresci/nlp-pl/program${PYTHONPATH:+:$PYTHONPATH}"
exec /danaco/programy/tresci/nlp-pl/srodowisko/bin/python "$@"
```
Wersje zainstalowane (zmierzone w tej sesji): spaCy **3.8.16** (model `pl_core_news_lg` **3.8.0**),
Stanza **1.14.0**, textstat **0.7.13**, KeyBERT **0.9.0**, BERTopic **0.17.4**, sentence-transformers
**6.1.0**. Model MMLW: `/danaco/programy/modele/tekst/mmlw-retrieval-roberta-large` (ta sama ścieżka co
w `slowa-kluczowe`). Modele Stanzy PL: `/danaco/programy/modele/tekst/stanza-pl/pl/` (pakiet `pdb`,
tokenizacja+MWT+POS+lemma+depparse). `/danaco/programy/tresci/nlp-pl/program/` zawiera też
`slowa_kluczowe.py` i `fog_pl.py` (kod skillów-siostrzanych) — dostępne do importu przez `PYTHONPATH`,
ale nie ma tam gotowych modułów specyficznych dla spaCy/Stanza/BERTopic; te trzeba pisać samemu.

**Piaskownica agenta Nexusa** (`run_program`): HOME i zapis wyłącznie w katalogu roboczym zadania,
`/danaco/programy` tylko do odczytu, sieć wyłącznie przez pośrednika. **Zweryfikowane w tej sesji, z
podziałem na biblioteki — to najważniejsza sekcja tego skilla:**

- **spaCy** — zero zapisów do `$HOME` (przepis 9): model wczytywany z pakietu Pythona zainstalowanego w
  środowisku (`site-packages`), nie z cache w `$HOME`. Bezpieczny bez żadnych dodatkowych ustawień.
- **Stanza** — zero zapisów do `$HOME`, ale **tylko pod dwoma warunkami łącznie** (przepis 10 i pułapka
  w przepisie 5): (a) zmienna `STANZA_RESOURCES_DIR` musi wskazywać istniejący katalog z modelami — **już
  ustawiona przez wrapper**, więc nie trzeba nic dodawać; Stanza czyta ją **automatycznie przy imporcie**
  jako `DEFAULT_MODEL_DIR` (potwierdzone odczytem `stanza.resources.common.DEFAULT_MODEL_DIR` — patrz
  przepis 5), nie trzeba przekazywać `dir=` jawnie w kodzie. (b) **`download_method=None` jest
  obowiązkowe** w każdym `stanza.Pipeline(...)` — bez tego Stanza próbuje sprawdzić `resources.json` na
  serwerze zdalnym i **próbuje dopisać plik tymczasowy do samego katalogu modeli** (`STANZA_RESOURCES_DIR`,
  który w piaskownicy jest **tylko do odczytu**) → `PermissionError: [Errno 13] Permission denied` (pełny
  ślad w przepisie 4, dokładnie odtworzony w tej sesji).
- **textstat i `cmudict`** — **sprawdzone ponownie w piaskownicy `run_program`: domyślnie NIE jest to
  pułapka.** `NLTK_DATA=/danaco/cache/nltk` jest już ustawione w `/etc/environment` i ten katalog **ma
  już** `corpora/cmudict`/`cmudict.zip` pobrane wcześniej — pierwsze wywołanie `textstat` w domyślnym
  (angielskim) trybie, **przed** `textstat.set_lang("pl")`, działa od razu, bez sieci, bez żadnego
  zapisu (sprawdzone: `textstat.flesch_reading_ease(...)` na zdaniu angielskim daje wynik natychmiast,
  zero nowych plików). **Nie ustawiaj `NLTK_DATA` na katalog roboczy zadania „na wszelki wypadek"** —
  to WŁAŚNIE psuje działanie: sprawdzone, że `NLTK_DATA=<katalog-roboczy>/nltk_data` przed importem
  `textstat` **chowa** wspólny, już wypełniony `/danaco/cache/nltk` i kończy się
  `LookupError: Resource 'cmudict' not found` (bez sieci — a w piaskownicy zadania sieci nie ma domyślnie).
  Zostaw `NLTK_DATA` nietknięte. Mimo to `textstat.set_lang("pl")` jako **pierwsza** operacja na
  module (przed jakąkolwiek inną funkcją `textstat`) jest wciąż dobrą praktyką — nie potrzebuje wtedy
  `cmudict` (słownika angielskiego) wcale, jest szybsze i nie zależy od tego, czy wspólny cache akurat
  ma tę jedną pozycję — ale to optymalizacja/odporność na przyszłość, nie naprawa realnego naruszenia
  piaskownicy na dziś.
- **BERTopic z `language="polish"`** — używa domyślnie **innego mechanizmu doboru stop-słów niż spaCy**
  (przez `nltk`/wewnętrzną listę), co w tej sesji przy pierwszym izolowanym uruchomieniu (świeży
  `$HOME`/`NLTK_DATA`, bez wcześniej pobranych zasobów) **przekroczyło rozsądny czas** — samo pierwsze
  pobranie zasobu językowego przez sieć pośrednika bywa wolne albo się zawiesza; **nie zakładaj, że
  BERTopic z `language="polish"` jest w pełni offline przy pierwszym uruchomieniu na czystym `$HOME`**.
  **Zalecenie potwierdzone praktyką**: podawaj własny `vectorizer_model` z `CountVectorizer(stop_words=…)`
  zasilonym listą stop-słów spaCy (`nlp.Defaults.stop_words`, w pełni lokalna, zero sieci) **zamiast**
  parametru `language="polish"` — patrz przepis 8b.
- **sentence-transformers / KeyBERT na `MMLW_MODEL`** — zero zapisów do `$HOME` w obu wariantach
  (z i bez `HF_HUB_OFFLINE=1`, przepis 11) — model wczytywany ze ścieżki **lokalnej, absolutnej**
  (`MMLW_MODEL`), nie z identyfikatora Hugging Face Hub, więc `sentence-transformers` nigdy nie sięga do
  `~/.cache/huggingface`.

**Wniosek ogólny dla agenta**: w piaskownicy `run_program` (HOME = katalog roboczy zadania) to
środowisko jest bezpieczne „z pudełka” — **jedno konkretne wywołanie wymaga uwagi**:
`stanza.Pipeline(..., download_method=None)` zawsze. `textstat` działa od razu dzięki wspólnemu,
już wypełnionemu `NLTK_DATA` z `/etc/environment` — **nie przestawiaj** tej zmiennej na katalog
roboczy, `textstat.set_lang("pl")` jako pierwsza operacja jest tylko dodatkową optymalizacją.

## 3. Przegląd modułów istotnych w praktyce

| Moduł | Do czego | Koszt ładowania (zmierzony) |
|---|---|---|
| `spacy.load("pl_core_news_lg")` | tokenizacja, lemma, POS, `dep_`/`head`, `ents` | ~0,4 s |
| `stanza.Pipeline("pl", download_method=None, processors=...)` | drzewa zależności UD, alternatywny silnik | ~2-4 s |
| `textstat` (+ `set_lang("pl")`) | czytelność, liczba słów/zdań/sylab | poniżej 1 s (bez modelu) |
| `SentenceTransformer(MMLW_MODEL)` | embeddingi, podobieństwo semantyczne | ~0,3-1 s (przy ciepłym cache dysku) |
| `BERTopic(embedding_model=...)` | grupowanie wielu tekstów w tematy | zależne od liczby dokumentów, kilka-kilkanaście s dla kilku-kilkunastu tekstów |
| `KeyBERT` | frazy kluczowe programowo (patrz `slowa-kluczowe` po gotowe CLI) | jak sentence-transformers |

Ważne opcje w praktyce: `spacy.load(..., disable=[...])` do wyłączenia niepotrzebnych komponentów
potoku dla szybkości — **ale nie wyłączaj `parser` jeśli potrzebujesz `doc.sents`** (patrz pułapka
przepis 7); `stanza.Pipeline(processors="tokenize,pos,lemma,depparse")` ogranicza wczytywane modele do
potrzebnych (szybciej niż cały domyślny zestaw); `textstat.set_lang("pl")` zawsze na początku.

## 4. Przepisy krok po kroku (przetestowane na ns341156)

Tekst próbny `tekst1.txt` (6 zdań o Danaco Nexus) i `docs_blog.txt` (8 krótkich tytułów: 3 tematy —
marketing/AI, kulinaria, bieganie). Wywołania przez wspólną kolejkę autorów dla ciężkich programów
(`nice -n 19 ionice -c3 timeout 300`) — dla agenta tę kolejkę zapewnia `run_program` automatycznie.
**Od przepisu 9 wszystkie testy piaskownicy uruchamiane z jawnym
`HOME` w `proby/home-testN/`, nigdy z domyślnym `$HOME` sesji — zgodnie z zasadą, że katalog domowy
agenta nie jest miejscem do zapisu prób.**

**1. spaCy — tokenizacja, lematyzacja, POS, składnia w jednym przebiegu**
```python
import spacy
nlp = spacy.load("pl_core_news_lg")
doc = nlp(open("tekst1.txt", encoding="utf-8").read())
for tok in list(doc)[:5]:
    print(tok.text, tok.lemma_, tok.pos_, tok.dep_, tok.head.text)
```
**25,5 s całkowitego wywołania** (ładowanie interpretera+modelu ~0,4 s, resztę czasu zajął start
procesu Pythona przez wrapper). Wynik m.in.: `Danaco danaco PROPN nsubj agent`, `Nexus Nexus PROPN flat
Danaco`, `agent agent NOUN ROOT agent` — pełna lematyzacja (`danaco`, nie `Danaco`) i etykiety zależności
składniowej gotowe do dalszej analizy.

**2. spaCy — rozpoznawanie nazwanych encji (NER)**
```python
nlp = spacy.load("pl_core_news_lg")
print(nlp.pipe_names)  # ['tok2vec','morphologizer','parser','lemmatizer','tagger','attribute_ruler','ner']
doc = nlp("Danaco Nexus działa na serwerze ns341156 w Polsce. Marek Kowalski pracuje w firmie "
          "Danaco Group od 2020 roku.")
for ent in doc.ents:
    print(ent.text, ent.label_)
```
**12,6 s.** Wynik: `Polsce placeName`, `Marek Kowalski persName`, `Danaco Group orgName`, `2020 roku
date` — cztery różne typy encji poprawnie rozpoznane w jednym, krótkim akapicie; przydatne do
automatycznego wykrywania danych osobowych/nazw firm w treści przed publikacją albo do anonimizacji.

**3. Stanza — drzewo zależności (Universal Dependencies)**
```python
import os, stanza
nlp = stanza.Pipeline("pl", processors="tokenize,pos,lemma,depparse", download_method=None,
                       dir=os.environ["STANZA_RESOURCES_DIR"])
doc = nlp("Agent Nexusa automatyzuje tworzenie treści na strony internetowe.")
for sent in doc.sentences:
    for w in sent.words:
        print(w.id, w.text, w.lemma, w.upos, w.deprel, w.head)
```
**3,9 s** (w tym ~2,4 s ładowania modeli `pdb`/`pdb_charlm`). Wynik: `3 automatyzuje automatyzować VERB
root 0`, `4 tworzenie tworzyć NOUN obj 3`, `5 treści treść NOUN obj 4` — poprawna numeracja UD (`head`
jako numer słowa nadrzędnego, `0` dla korzenia zdania), format inny i niezależny od spaCy, przydatny do
weryfikacji krzyżowej albo integracji wymagających formatu UD.

**4. Pułapka krytyczna potwierdzona testem — Stanza bez `download_method=None` próbuje pisać do
katalogu modeli tylko-do-odczytu i wywala `PermissionError`**
```python
import stanza
nlp = stanza.Pipeline("pl", processors="tokenize")  # BEZ download_method=None
```
Wynik: **`PermissionError: [Errno 13] Permission denied:
'…/stanza-pl/tmp8c08_td3'`** — Stanza przy domyślnym
`download_method=DownloadMethod.DOWNLOAD_RESOURCES` najpierw próbuje sprawdzić aktualność
`resources.json` przez sieć (`Checking for updates to resources.json...`), a mechanizm tego sprawdzenia
tworzy katalog tymczasowy **wewnątrz** `STANZA_RESOURCES_DIR` (`tempfile.TemporaryDirectory(dir=basedir)`)
— w piaskownicy Nexusa ten katalog to `/danaco/programy/...`, **tylko do odczytu** dla zadania, więc
zapis się wywala. **Napraw zawsze przez `download_method=None`** w każdym `stanza.Pipeline(...)` na tym
serwerze — bez wyjątków, niezależnie od tego, czy modele są już na dysku.

**5. Weryfikacja — `STANZA_RESOURCES_DIR` jest odczytywany automatycznie przy imporcie, `dir=` nie jest
konieczne**
```python
import stanza
from stanza.resources.common import DEFAULT_MODEL_DIR
print(DEFAULT_MODEL_DIR)  # /danaco/programy/modele/tekst/stanza-pl — bez ustawiania dir= w kodzie
nlp = stanza.Pipeline("pl", processors="tokenize", download_method=None)  # bez dir=
```
**3,4 s**, działa poprawnie bez podawania `dir=` — `stanza.resources.common` czyta zmienną środowiskową
`STANZA_RESOURCES_DIR` (ustawioną przez wrapper `python-nlp-pl`) w momencie importu i ustawia ją jako
`DEFAULT_MODEL_DIR`. **Wniosek praktyczny**: w tym środowisku `dir=` w `stanza.Pipeline(...)` jest
opcjonalne (wrapper już to zapewnia), ale `download_method=None` **nie jest opcjonalne** (przepis 4).

**6. `textstat` w domyślnym (angielskim) trybie — sprawdzone ponownie: DZIAŁA od razu w `run_program`**
```python
import textstat
print(textstat.flesch_reading_ease("This is a simple test sentence for readability."))
```
Sprawdzone w piaskownicy `run_program` (`NLTK_DATA=/danaco/cache/nltk` domyślne z `/etc/environment`,
BEZ sieci, bez żadnej zmiany zmiennych): wynik liczbowy natychmiast (`87,9`), **zero nowych plików** —
`corpora/cmudict` jest już w tym wspólnym katalogu z wcześniejszego użycia przez inne zadanie. **Ta
sama próba z jawnie przestawionym `NLTK_DATA=<katalog-roboczy>/nltk_data` (żeby „nic nie pisało poza
katalogiem zadania") kończy się `LookupError: Resource 'cmudict' not found`** — bo chowa wspólny
cache, a bez sieci nie ma skąd pobrać zamiennika. **Wniosek: nie przestawiaj `NLTK_DATA`.** Jeśli
kiedyś na innym serwerze/koncie `NLTK_DATA` nie miałoby jeszcze `cmudict`, dopiero WTEDY pierwsze
użycie trybu domyślnego pociągnie pobranie przez sieć do katalogu z tej zmiennej — na dziś, na tym
serwerze, to się nie zdarza.

**6b. Dobra praktyka (nie naprawa pułapki) — `set_lang("pl")` jako pierwsza operacja**
```python
import textstat
textstat.set_lang("pl")          # PRZED jakąkolwiek inną funkcją textstat
tekst = open("tekst1.txt", encoding="utf-8").read()
print("flesch:", textstat.flesch_reading_ease(tekst))
print("lexicon_count:", textstat.lexicon_count(tekst))
print("sentence_count:", textstat.sentence_count(tekst))
print("syllable_count:", textstat.syllable_count(tekst))
print("gunning_fog:", textstat.gunning_fog(tekst))
```
**14,8 s** (uruchomienie interpretera + import), zero nowych plików w `NLTK_DATA`/`$HOME` (potwierdzone
`find`). Wynik: `flesch: -39.1`, `lexicon_count: 67`, `sentence_count: 5`, `syllable_count: 184`,
`gunning_fog: 16.1` — wszystkie metryki policzone lokalnie, bez sieci. Jedno ostrzeżenie bez znaczenia
dla ryzyka piaskownicy: *„There is no easy words vocabulary for pl, using english”* (dotyczy tylko
wewnętrznej listy „łatwych słów” dla wskaźnika Dale-Chall, nie powoduje żadnego zapisu/sieci). **Reguła
praktyczna**: `textstat.set_lang("pl")` zawsze jako pierwsza linia po `import textstat`, bez wyjątków.
Uwaga interpretacyjna: skala Flescha dla PL po `set_lang` może wychodzić **poniżej zera** dla trudniejszych
tekstów (to normalne, inna kalibracja formuły niż angielska) — nie porównuj wartości PL i EN wprost; do
prostszej, dedykowanej dla polskiego miary użyj `fog-pl` (ten sam pakiet nlp-pl, osobny skill CLI).

**7. Pułapka potwierdzona testem — wyłączenie `parser` w spaCy psuje segmentację na zdania**
```python
nlp = spacy.load("pl_core_news_lg", disable=["ner", "parser"])
doc = nlp(tekst)
for sent in doc.sents: ...  # ValueError: [E030] Sentence boundaries unset.
```
Wynik: **`ValueError: [E030] Sentence boundaries unset. You can add the 'sentencizer' component...`** —
w domyślnym potoku `pl_core_news_lg` segmentacja zdań (`doc.sents`) zależy od komponentu `parser`
(spaCy nie ma tu osobnego `senter`); wyłączenie `parser` dla przyspieszenia (bo nie potrzebujesz składni)
**łamie** możliwość iteracji po zdaniach. **Naprawa**: albo nie wyłączaj `parser`, albo dopisz
`nlp.add_pipe("sentencizer")` przed przetwarzaniem, jeśli naprawdę nie chcesz kosztu pełnego parsera.

**8. spaCy + textstat połączone — czytelność każdego zdania osobno**
```python
import spacy, textstat
textstat.set_lang("pl")
nlp = spacy.load("pl_core_news_lg", disable=["ner"])  # bez "parser" tym razem — potrzebny do sents
doc = nlp(open("tekst1.txt", encoding="utf-8").read())
for i, sent in enumerate(doc.sents, 1):
    print(i, round(textstat.flesch_reading_ease(sent.text.strip()), 1), sent.text.strip()[:60])
```
**3,6 s** (ciepły cache modeli). Wynik: 5 zdań z wynikami czytelności od `-9,1` do `-73,5` —
najbardziej złożone zdanie (5.: „Klienci agencji doceniają szybkość i przewidywalny koszt...”) ma
najniższy (najtrudniejszy) wynik. **Zastosowanie praktyczne**: wykrywanie **konkretnego** zdania, które
psuje ogólną czytelność akapitu, do redakcji punktowej, nie całego tekstu na raz.

**8b. BERTopic — grupowanie 8 krótkich tytułów w tematy, bez `language="polish"` (stop-słowa spaCy)**
```python
import os
from sentence_transformers import SentenceTransformer
from bertopic import BERTopic
from sklearn.feature_extraction.text import CountVectorizer
import spacy
stopy = list(spacy.load("pl_core_news_lg", disable=["ner","parser","lemmatizer"]).Defaults.stop_words)
docs = [l.strip() for l in open("docs_blog.txt", encoding="utf-8") if l.strip()]
model = SentenceTransformer(os.environ["MMLW_MODEL"], device="cpu")
embeddings = model.encode(docs)
topic_model = BERTopic(embedding_model=model, min_topic_size=2,
                        vectorizer_model=CountVectorizer(stop_words=stopy))
topics, probs = topic_model.fit_transform(docs, embeddings)
print(topics)
```
Wariant przetestowany **bez** `vectorizer_model` (`language="polish"`, przepis 8): **20,1 s**, tematy
`[0, 0, -1, 1, 1, 1, 0, 0]` — trzy klastry: temat 0 = marketing/AI (4 dok.), temat 1 = kulinaria+bieganie
połączone (3 dok., bo tylko 8 dokumentów to mało dla wyraźnego rozdzielenia), `-1` = szum (1 dok.
o pierogach, zbyt odosobniony). `topic_model.get_topic(0)` bez własnego `vectorizer_model` zwrócił też
słowa funkcyjne (`dla`, `na`) w top-5 — **stop-słowa nie są filtrowane po polsku domyślnie** (BERTopic
liczy TF-IDF słów-reprezentantów tematu wewnętrznym `CountVectorizer` bez polskiej listy stop-słów, jeśli
nie podasz jej sam). Wariant z `vectorizer_model=CountVectorizer(stop_words=stopy)` (stop-słowa **z
samego spaCy**, w pełni lokalne, zero sieci) daje czystsze słowa-reprezentanty tematu bez funktorów —
**zalecany zamiast `language="polish"`**, które w tej sesji przy pierwszym izolowanym uruchomieniu na
czystym `$HOME` przekroczyło rozsądny czas wykonania (patrz sekcja 2) — mechanizm doboru stop-słów dla
`language="polish"` nie jest tak przewidywalnie offline jak podanie własnej listy.

**9. Weryfikacja piaskownicy — spaCy, zero zapisów do `$HOME` izolowanego**
```bash
mkdir -p proby/home-spacy
env HOME=proby/home-spacy python-nlp-pl skrypt_z_przepisu_2.py
find proby/home-spacy -type f   # brak wynikow
```
**2,0 s**, wynik NER identyczny jak w przepisie 2, `find` **zero plików** w izolowanym `$HOME` —
spaCy bezpieczne bez dodatkowych ustawień.

**10. Weryfikacja piaskownicy — Stanza, zero zapisów do `$HOME` izolowanego (z `download_method=None`)**
```bash
mkdir -p proby/home-stanza3
env HOME=proby/home-stanza3 python-nlp-pl skrypt_z_przepisu_3.py
find proby/home-stanza3 -type f   # brak wynikow
```
**4,1 s**, wynik drzewa zależności identyczny jak w przepisie 3, `find` **zero plików** — potwierdza,
że kombinacja `STANZA_RESOURCES_DIR` (już ustawione przez wrapper) + `download_method=None` (przepis 4)
daje w pełni bezpieczne, offline działanie Stanzy w piaskownicy zadania.

**11. Weryfikacja piaskownicy — sentence-transformers/MMLW, podobieństwo semantyczne, zero zapisów**
```python
import os
from sentence_transformers import SentenceTransformer
model = SentenceTransformer(os.environ["MMLW_MODEL"], device="cpu")
zdania = ["zapytanie: automatyzacja marketingu internetowego",
          "Agent Nexusa automatyzuje tworzenie treści na strony internetowe.",
          "Kot siedzi na płocie i patrzy na ptaki."]
emb = model.encode(zdania)
import numpy as np
cos = lambda a, b: float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))
print(round(cos(emb[0], emb[1]), 3), round(cos(emb[0], emb[2]), 3))
```
Uruchomione dwukrotnie z izolowanym `$HOME` (`proby/home-sbert`, `proby/home-sbert2`, z i bez
`HF_HUB_OFFLINE=1`): **5,6-5,7 s**, wynik identyczny w obu wariantach: `0,775` (zapytanie vs zdanie o
tym samym temacie) kontra `0,492` (zapytanie vs zdanie o kocie, temat niezwiązany) — model poprawnie
różnicuje podobieństwo semantyczne, **zero plików** w obu izolowanych `$HOME` (potwierdzone `find`),
bo `MMLW_MODEL` jest ścieżką lokalną, nie identyfikatorem Hugging Face Hub. **Uwaga konwencji modelu**:
karta modelu MMLW-retrieval zaleca prefiks `"zapytanie: "` dla strony zapytania w parach
zapytanie-dokument (użyte wyżej) — dla porównań symetrycznych (dokument-dokument) prefiks można
pominąć.

**12. spaCy — częstość lematów jako prosta alternatywa dla KeyBERT (bez modelu embeddingów)**
```python
import spacy
from collections import Counter
nlp = spacy.load("pl_core_news_lg", disable=["ner"])
doc = nlp(open("tekst1.txt", encoding="utf-8").read())
lematy = [t.lemma_.lower() for t in doc if t.pos_ in ("NOUN","VERB","ADJ") and not t.is_stop]
for lemat, n in Counter(lematy).most_common(8):
    print(n, lemat)
```
**1,8 s** — najszybszy z wszystkich przepisów (bez MMLW, bez Stanzy). Wynik: `3 agent`, `3 agencja`,
`2 internetowy`, `2 serwer`, `2 klient` — prosta częstość lematów po odfiltrowaniu stop-słów i
nierzeczownikowych/nieprzymiotnikowych/niewerbalnych części mowy. **Zastosowanie**: szybki podgląd
głównych tematów tekstu **bez** kosztu ładowania modelu MMLW, gdy pełna jakość KeyBERT/`slowa-kluczowe`
nie jest potrzebna (np. wstępny filtr przed wybraniem, które teksty warto przepuścić przez droższą
analizę).

## 5. Jakość, wydajność CPU, limity, pułapki (zbiorczo)

- **Wydajność ładowania** (ciepły cache dysku): spaCy **~0,4 s**, Stanza **~2-4 s**, sentence-
  transformers/MMLW **~0,3-1 s**, textstat **poniżej 1 s** (brak modelu). Najdroższy element to zawsze
  **BERTopic na wielu dokumentach** (rzędu kilku-kilkunastu sekund nawet dla 8 krótkich tytułów, przepis
  8) — to koszt liczenia embeddingów + UMAP/HDBSCAN wewnątrz BERTopic, nie samego MMLW.
- **Determinizm**: spaCy, Stanza, textstat, embeddingi MMLW są deterministyczne (to samo wejście → ten
  sam wynik). BERTopic z domyślnym UMAP/HDBSCAN ma **elementy losowości** w redukcji wymiarowości przy
  większych zbiorach — na bardzo małych zbiorach (jak w przepisie 8, 8 dokumentów) obserwowana
  powtarzalność wyniku, ale przy większych korpusach warto ustawić ziarno losowości (`random_state` w
  `UMAP`) dla powtarzalnych raportów.
- **Pułapki krytyczne piaskownicy — zapamiętaj obie**:
  1. `stanza.Pipeline(..., download_method=None)` **zawsze** (przepis 4) — inaczej `PermissionError`
     przy próbie zapisu do katalogu modeli tylko-do-odczytu.
  2. `BERTopic(..., language="polish")` — **nie gwarantowane w pełni offline** przy pierwszym
     uruchomieniu na czystym `$HOME`; zamiast tego podaj `vectorizer_model=CountVectorizer(stop_words=
     lista_ze_spacy)` (przepis 8b), w pełni lokalne.

  `textstat` NIE jest pułapką na tym serwerze (przepis 6) — `NLTK_DATA` z `/etc/environment` już ma
  `cmudict`; **nie przestawiaj `NLTK_DATA` na katalog roboczy** „na wszelki wypadek" — to jedyna
  rzecz, która realnie psuje `textstat` (sprawdzone: `LookupError`). `set_lang("pl")` jako pierwsza
  operacja (przepis 6b) to wciąż dobra praktyka, nie naprawa naruszenia.
- **Pułapka**: wyłączenie komponentu `parser` w spaCy psuje `doc.sents` (przepis 7) — zawsze sprawdź,
  czy dany komponent nie jest potrzebny pośrednio przez inną funkcję spaCy, zanim go wyłączysz dla
  przyspieszenia.
- **Limit**: model spaCy `pl_core_news_lg` i Stanza `pdb` to modele ogólnego języka pisanego — na
  tekstach silnie potocznych/z błędami (np. transkrypcje mowy, komentarze) jakość lematyzacji i
  składni spada; nie oczekuj takiej precyzji NER/POS jak na redagowanym tekście marketingowym.
- **Limit**: `textstat` nie ma dedykowanej polskiej listy „łatwych słów” (ostrzeżenie w przepisie 6b) —
  wskaźnik Dale-Chall dla PL będzie mniej wiarygodny niż Flesch-PL; do dedykowanej polskiej miary
  mglistości użyj `fog-pl` (osobny skill, bez tej wady).

## 6. Łączenie z innymi programami serwera

- **Ekstrakcja treści → analiza gramatyczna/czytelność**: `trafilatura`/`markitdown`/`pdftotext -layout`
  → skrypt `python-nlp-pl` (spaCy NER do wykrycia nazw firm/osób do anonimizacji, `textstat`
  do czytelności per akapit/zdanie, przepis 8) → decyzja o redakcji.
  **znów przez `python-nlp-pl` z modelem `SentenceTransformer` (przepis 11), a nie żmudne porównanie
  ręczne.
- **Grupowanie tematów bloga przed planowaniem treści**: eksport tytułów/leadów wielu wpisów bloga →
  BERTopic (przepis 8/8b) → tematy jako kategorie/tagi zbiorcze strony, bez ręcznego przeglądania
  dziesiątek artykułów.
- **Kontrola przed publikacją, łańcuch trójstronny**: `python-nlp-pl` (czytelność per zdanie, przepis 8)
  + `slowa-kluczowe` (frazy SEO, osobny skill) + `cspell`/`typograf` (pisownia/typografia PL) — trzy
  niezależne, uzupełniające się kontrole tego samego tekstu.
- **Weryfikacja wyniku**: brak dedykowanego narzędzia — kontrola przez proste `print`/`assert` w samym
  skrypcie (jak w przepisach wyżej) i sprawdzenie kodu wyjścia procesu Pythona (`0` = sukces, traceback
  na stderr przy błędzie, jak w każdym skrypcie Pythona).

## 7. Licencja

Biblioteki tego środowiska mają licencje wolne, w tym do użytku komercyjnego, bez obowiązku
ujawniania wyników analizy — zweryfikowane wprost w metadanych zainstalowanych pakietów (`METADATA` w
`site-packages`); **wyjątek: model językowy `pl_core_news_lg` (poniżej) jest na GNU GPL 3.0, nie MIT**:
- **spaCy** (biblioteka/kod): **MIT**.
- **Model `pl_core_news_lg`** — **GNU GPL 3.0**, NIE MIT (sprawdzone wprost w pliku modelu
  `pl_core_news_lg/meta.json`, pole `"license":"GNU GPL 3.0"` — inna licencja niż sama biblioteka
  spaCy). GPL 3.0 to copyleft: dystrybucja programu, który model **statycznie łączy/zawiera** w
  sposób podlegający GPL, może wymagać udostępnienia kodu na tych samych warunkach — dla wyników
  ANALIZY tekstu (nie redystrybucji samego modelu jako część innego programu) to zwykle bez
  znaczenia, ale przy pytaniu klienta o licencję modelu podawaj GPL 3.0, nie MIT.
- **Stanza**: **Apache License 2.0**.
- **textstat**: **MIT**.
- **KeyBERT**: **MIT License**.
- **BERTopic**: **MIT License**.
- **sentence-transformers**: **Apache-2.0**.
- **Model MMLW** (`mmlw-retrieval-roberta-large`, OPI PIB/sdadas): **Apache License 2.0** (potwierdzone
  w `README.md` modelu — ta sama weryfikacja co w skillu `slowa-kluczowe`).
Żadna z licencji nie ogranicza komercyjnego wykorzystania wyników analizy tekstu klienta.

## Polecenia spacy, weasel i segments

Trzy polecenia leżą w osobnym środowisku (`/danaco/programy/dzwiek/glos/srodowisko/bin/`) i nie widzą modeli z `python-nlp-pl`. Polski model `pl_core_news_lg` uruchamia się przez środowisko tego skilla (`python-nlp-pl -m spacy …`), a polecenie `spacy` z osobnego środowiska ma tylko angielski `en_core_web_sm`.

**`spacy`** (3.8.16) – interfejs wiersza poleceń do treningu i obsługi potoków. Podpolecenia: `info`, `validate`, `download`, `apply`, `assemble`, `convert`, `train`, `evaluate`, `package`, `pretrain`, `init`, `debug`, `benchmark`, `project`. Typowy przebieg własnego modelu NER:

```
spacy init config config.cfg --lang pl --pipeline ner
spacy train config.cfg --paths.train train.spacy --paths.dev dev.spacy -o model
```

`spacy info` wypisuje wersję i zainstalowane potoki (w próbie: `en_core_web_sm 3.8.0`). Na starcie pojawia się ostrzeżenie o przestarzałym `torch.jit.script` – nieszkodliwe. Trening na procesorze bywa wolny; dane i wyniki zapisuje się w katalogu projektu.

**`weasel`** (1.0) – projekty ML/NLP opisane w `project.yml`: `weasel clone` (szablon), `assets` (pobranie danych), `run NAZWA` lub `run all` (kroki i przepływy uruchamiane tylko po zmianie wejść), `document` (README z opisu), `dvc` (konfiguracja DVC), `pull` i `push` (pamięć zdalna). Wywołuje się w katalogu z `project.yml`: `weasel assets && weasel run all`.

**`segments`** (2.4) – dzieli tekst na grafemy Unicode i według profilu ortograficznego zamienia je na inne symbole (np. IPA). Podpolecenia: `tokenize` i `profile`. Bez profilu każdy znak jest osobną jednostką (`szczaw` → `s z c z a w`). Profil to plik TSV z kolumną `Grapheme` i kolumną docelową; z profilem zawierającym `sz` i `cz` polecenie `echo 'szczaw' | segments --profile profil.tsv --mapping IPA tokenize` zwróciło `ʃ tʃ � �` – dwuznaki zostały złożone i zamienione, a znaki spoza profilu (`a`, `w`) dały znak zastępczy. Profil trzeba więc uzupełnić o wszystkie grafemy. Silnik ten służy jako backend `phonemize`.
