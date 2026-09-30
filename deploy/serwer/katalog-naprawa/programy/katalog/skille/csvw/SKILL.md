---
name: csvw
description: Narzędzia CSVW (CSV on the Web, pakiet csvw 4.1) do opisywania, sprawdzania i konwertowania plików CSV z metadanymi W3C – csvwdescribe (szkic metadanych z pliku CSV), csvwvalidate (zgodność danych z metadanymi), csvw2json, csvw2sqlite, csvw2datasette, csvw2markdown oraz csv2rdf z rdflib (CSV na trójki RDF). Sięgaj po ten skill, gdy tabela CSV ma mieć opisane typy, klucz główny i ograniczenia, gdy trzeba ją zweryfikować, załadować do SQLite albo Datasette, wyeksportować do JSON lub udokumentować w Markdown.
license: csvw – Apache License 2.0; rdflib (csv2rdf) – licencja BSD 3-Clause. Bez ograniczeń użycia komercyjnego.
---

# csvw – metadane i konwersje CSV

## 1. Do czego służy i kiedy sięgać

CSVW to standard W3C opisujący tabele CSV w pliku JSON z metadanymi: kolumny, typy (`integer`, `string`, `date`…), wymagane pola, klucz główny, separatory. Polecenia leżą w środowisku `/danaco/programy/dzwiek/glos/srodowisko/bin/` (katalog jest w `PATH`).

| Polecenie | Do czego |
|---|---|
| `csvwdescribe PLIK.csv…` | szkic metadanych CSVW na standardowe wyjście (`--delimiter` dla innego separatora) |
| `csvwvalidate METADANE.json` | sprawdzenie plików CSV względem metadanych; wypisuje `OK` albo `FAIL` (kod 0 lub 1), `-v` szczegóły, `-l` dopuszcza puste klucze obce |
| `csvw2json METADANE.json` | konwersja do JSON według rekomendacji W3C (tabele, wiersze, opisy) |
| `csvw2sqlite METADANE.json BAZA.sqlite` | załadowanie tabel do nowej bazy SQLite |
| `csvw2datasette -o KATALOG METADANE.json` | baza `datasette.db` i `datasette-metadata.json` gotowe dla Datasette |
| `csvw2markdown METADANE.json` | opis zbioru danych w Markdown (tabele, kolumny, typy) |
| `csv2rdf -b BAZA -p WŁAŚCIWOŚCI PLIK.csv` | CSV na trójki RDF (opisany w sekcji 3) |

Kiedy NIE używać: do zwykłego zbadania pliku CSV wystarczy `qsv`, `mlr` albo `duckdb`; do walidacji z własnymi regułami i raportem błędów – `frictionless` (skill `dane-tabelaryczne`). CSVW ma sens, gdy metadane mają być trwałym, standardowym opisem zbioru.

## 2. Przepisy przetestowane na serwerze

Plik `ludzie.csv` z kolumnami `id,imie,wiek` (trzy wiersze) i metadane w `grupa.json` (opis tabeli w `tables`, z `primaryKey` oraz `dialect`):

```
{"@context":"http://www.w3.org/ns/csvw","tables":[{"url":"ludzie.csv","dc:title":"Ludzie",
 "dialect":{"delimiter":",","header":true},
 "tableSchema":{"columns":[{"name":"id","datatype":"integer","titles":"Identyfikator"},
 {"name":"imie","datatype":"string"},{"name":"wiek","datatype":"integer"}],"primaryKey":"id"}}]}
```

- **Walidacja**: `csvwvalidate grupa.json` → `OK`. Dla pliku z wiekiem `-5` i metadanych z `"minimum": 0` → `FAIL` (kod 1).
- **JSON**: `csvw2json grupa.json` zwraca `tables` → `row` → `describes` z polami `id`, `imie`, `wiek` już jako liczby.
- **SQLite**: `csvw2sqlite grupa.json ludzie.sqlite`; tabela nazywa się jak adres pliku, czyli `"ludzie.csv"` (w cudzysłowie): `sqlite3 ludzie.sqlite 'select * from "ludzie.csv"'` → `1|Anna|31`.
- **Datasette**: katalog wynikowy musi istnieć (`mkdir ds`), potem `csvw2datasette -o ds grupa.json`; program podpowiada uruchomienie serwera na `http://localhost:8001/` (`datasette ds/datasette.db --metadata ds/datasette-metadata.json`, tylko lokalnie).
- **Markdown**: `csvw2markdown grupa.json` wypisuje sekcje „Table”, tabelę właściwości i listę kolumn z typami; klucz główny oznacza opisem „Primary key”.
- **Szkic metadanych**: `csvwdescribe ludzie.csv > ludzie.csv-metadata.json` (typy kolumn rozpoznane jako `integer` i `string`); szkic zawiera pola `dc:conformsTo` i `dc:replaces` w postaci pomocniczego tekstu – przed użyciem jako metadane docelowe warto go uprościć do postaci z przykładu wyżej.

## 3. csv2rdf – CSV na RDF

`csv2rdf` pochodzi z rdflib 7.6. Wiersz staje się zasobem pod adresem `BAZA + numer wiersza`, a każda kolumna – trójką o właściwości `WŁAŚCIWOŚCI + nazwa nagłówka`; wynik w składni N3 idzie na standardowe wyjście.

```
csv2rdf -b http://przyklad.pl/ -p http://przyklad.pl/wl/ ludzie.csv
```

Próba: „Converted 3 rows into 9 triples”. Opcja `-c NAZWA` dodaje trójkę typu (12 trójek), `-l KOLUMNY` etykiety, `-s N` pomija N wierszy, `-d ZNAK` zmienia separator, `--colN` ustawia konwersję kolumny (`ignore`, `int()`, `float()`, `date(format)`, `uri(baza)`).

## 4. Pułapki

- `csvw2markdown` wywraca się wyjątkiem `AttributeError … 'asdict'`, gdy metadane tabeli nie mają sekcji `dialect`; wystarczy `"dialect": {"delimiter": ",", "header": true}`. Program przyjmuje tylko opis grupy tabel (`tables`), a nie pojedynczej tabeli.
- Adres pliku w metadanych jest względny wobec pliku JSON, więc polecenia uruchamia się w katalogu z danymi albo podaje ścieżki spójnie.
- `csv2rdf` z opcją `-i KOLUMNY` (własny identyfikator wiersza) kończy się `TypeError` z powodu usterki rdflib w Pythonie 3 – identyfikatory numeruje się wtedy automatycznie, a nazwy nadaje w dalszym kroku (`sparqlquery` z `CONSTRUCT`, skill `rdflib`).
- Wyniki zapisuje się w katalogu projektu lub w `/danaco/cache/konta/<konto>/tmp`, nie w katalogu domowym konta.

## 5. Łączenie z innymi programami

`sqlite3` i `duckdb` do zapytań po `csvw2sqlite`; `datasette` do przeglądania; `rdflib` (`rdfpipe`, `sparqlquery`) do dalszej obróbki wyniku `csv2rdf`; `frictionless` do walidacji z raportem błędów.
