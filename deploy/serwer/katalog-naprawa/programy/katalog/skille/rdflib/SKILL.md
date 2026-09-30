---
name: rdflib
description: Narzędzia wiersza poleceń pakietu rdflib 7.6 do danych RDF – rdfpipe (zamiana formatów Turtle, N-Triples, RDF/XML, JSON-LD, TriG i innych), sparqlquery (zapytania SPARQL SELECT, ASK, CONSTRUCT, DESCRIBE do plików i punktów końcowych), rdf2dot (rysunek grafu RDF w języku DOT) i rdfs2dot (rysunek schematu RDFS/OWL). Sięgaj po ten skill przy konwersji lub sprawdzaniu danych powiązanych (linked data), wyciąganiu odpowiedzi zapytaniem SPARQL z pliku i rysowaniu ontologii lub grafu.
license: rdflib – licencja BSD 3-Clause. Bez ograniczeń użycia komercyjnego.
---

# rdflib – konwersja, zapytania i rysunki grafów RDF

## 1. Do czego służy i kiedy sięgać

Cztery polecenia z `/danaco/programy/dzwiek/glos/srodowisko/bin/` (katalog w `PATH`), wszystkie działają na plikach lokalnych i bez sieci (adres URL lub punkt końcowy SPARQL wymaga dostępu do sieci).

| Polecenie | Do czego |
|---|---|
| `rdfpipe [-i FORMAT] [-o FORMAT] PLIK…` | parsuje RDF i zapisuje w innym formacie na standardowe wyjście; `-` czyta standardowe wejście |
| `sparqlquery -q ZAPYTANIE PLIK…` | zapytanie SPARQL do plików lub punktu końcowego; `-qf PLIK` czyta zapytanie z pliku |
| `rdf2dot PLIK…` | graf RDF (węzły i krawędzie z etykietami właściwości) w języku DOT |
| `rdfs2dot PLIK…` | schemat RDFS/OWL (klasy, podklasy, właściwości z dziedzinami) w języku DOT |

Do zamiany CSV na RDF służy `csv2rdf` (skill `csvw`), do dużych zbiorów i bazy trójek – silnik grafowy z własnym serwerem, nie te narzędzia.

## 2. Przepisy przetestowane na serwerze

Plik `g.ttl` (8 trójek: klasy `Osoba` i `Pracownik` jako `owl:Class`, podklasa, właściwość `imie`, osoba `anna`):

- **Zamiana formatu**: `rdfpipe -i turtle -o nt g.ttl` daje N-Triples, `rdfpipe -i turtle -o json-ld g.ttl` – JSON-LD. Bez `-i` format wynika z rozszerzenia pliku. Formaty wyjściowe m.in. `xml`, `pretty-xml`, `turtle`, `longturtle`, `nt`, `nquads`, `json-ld`; przestrzenie nazw dodaje `--ns=PREFIKS=ADRES`.
- **SELECT**: `sparqlquery -q 'SELECT ?s ?i WHERE { ?s <http://przyklad.pl/imie> ?i }' g.ttl` → JSON z `bindings` (`s` = `http://przyklad.pl/anna`, `i` = `Anna`). Domyślny format wyniku to JSON dla SELECT, XML dla ASK i Turtle dla DESCRIBE oraz CONSTRUCT; `-f csv` daje `s,i` i wiersz `http://przyklad.pl/anna,Anna`.
- **ASK**: `sparqlquery -f json -q 'ASK { ?s a <http://przyklad.pl/Pracownik> }' g.ttl` → `{"head": {}, "boolean": true}`.
- **Potok**: `rdfpipe plik.rdf -o turtle | sparqlquery - -q '…'`.
- **Rysunek grafu**: `rdf2dot g.ttl 2>/dev/null | dot -Tsvg > graf.svg` (Graphviz `dot` jest w `PATH`); komunikaty „Loading … done” i „Loaded a total of N triples” idą na standardowy strumień błędów, więc na wyjściu zostaje sam DOT.
- **Rysunek schematu**: `rdfs2dot g.ttl 2>/dev/null | dot -Tsvg > schemat.svg` – w próbie powstały dwie tabele-klasy `Osoba` i `Pracownik` z krawędzią podklasy.

## 3. Pułapki

- `rdf2dot` i `rdfs2dot` nie znają `--help` (kończą się `GetoptError`); pomoc wypisuje `-h`, format wejścia ustawia `-f FORMAT`.
- `rdfs2dot` rysuje tylko zasoby zadeklarowane jako klasy (`rdfs:Class`, `owl:Class`); dane instancyjne (`ex:anna`) pomija – do nich służy `rdf2dot`.
- `sparqlquery` domyślnie wypisuje JSON (SELECT) albo XML (ASK), nie tabelę; w skryptach warto podać `-f` jawnie.
- Duże grafy w `rdf2dot` dają nieczytelny rysunek; wcześniej zawęża się dane zapytaniem `CONSTRUCT` (wynik przez `-f turtle`).
- Pliki tymczasowe i wyniki – w katalogu projektu albo `/danaco/cache/konta/<konto>/tmp`.
