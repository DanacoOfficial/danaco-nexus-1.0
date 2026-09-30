---
name: rdfgraphisomorphism
description: rdfgraphisomorphism – sprawdza, czy dwa lub więcej plików RDF (RDF/XML, N3, N-Triples, TriX) opisuje ten sam graf, niezależnie od kolejności trójek i etykiet węzłów pustych; kod wyjścia 0 = grafy takie same, 1 = różne. Użyj do kontroli, że konwersja albo serializacja RDF niczego nie zmieniła (np. po rdfpipe). Do zapytań SPARQL służy sparqlquery, do konwersji formatów rdfpipe.
---

# rdfgraphisomorphism – czy dwa pliki RDF to ten sam graf

## 1. Do czego służy

Porównuje grafy RDF przez izomorfizm (`rdflib.compare.isomorphic`): etykiety węzłów pustych (`_:a`, `_:b`)
nie mają znaczenia, kolejność trójek też nie. Polecenie `/danaco/programy/bin/rdfgraphisomorphism` jest
nakładką na rdflib 7.6 (środowisko dzwiek/glos); dawne polecenie z pakietu kończyło się błędem
`TypeError: unhashable type: 'IsomorphicTestableGraph'`.

Kiedy NIE: zapytania i filtry – `sparqlquery`; zamiana formatu – `rdfpipe`; podgląd grafu – `rdf2dot`.

## 2. Wywołanie

```bash
rdfgraphisomorphism --format=nt stary.nt nowy.nt      # cisza i kod 0, gdy grafy są takie same
rdfgraphisomorphism --format=xml a.rdf b.rdf c.rdf    # porównuje każdą parę
rdfpipe -i turtle -o nt dane.ttl | rdfgraphisomorphism --format=nt -s stary.nt   # jeden graf ze stdin (-s)
```

Opcja `--format` przyjmuje `xml` (domyślnie), `n3`, `nt`, `trix`, `rdfa`; format Turtle wczytuje `n3`.
Gdy pliki się różnią, nazwy niezgodnej pary trafiają na stderr (`a.nt != c.nt`), a kod wyjścia to 1.

## 3. Pułapki

- Wszystkie pliki muszą być w tym samym formacie (`--format`); inne najpierw zamień `rdfpipe`.
- Graf porównuje się w całości w pamięci – bardzo duże zbiory (miliony trójek) porównuj fragmentami.
- Kod 1 oznacza różnicę albo błąd wczytania; treść błędu jest na stderr.
