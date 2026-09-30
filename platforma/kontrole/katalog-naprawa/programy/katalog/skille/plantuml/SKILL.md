---
name: plantuml
description: PlantUML 1.2026.8 (polecenie `plantuml`, Java 21, bez ekranu) – rysuje diagramy UML z tekstu @startuml do SVG, PNG i PDF: klas, sekwencji, przypadków użycia, stanów, aktywności, komponentów i wdrożenia, a także diagramy ER, Gantta i mapy myśli. Użyj, gdy dokumentacja lub projekt wymaga ścisłej notacji UML (klasy, sekwencje komunikatów, maszyny stanów) generowanej z tekstu wersjonowanego w repozytorium. Do diagramów architektury w nowoczesnym stylu wybierz d2, do prostych wykresów w Markdownie mmdc (Mermaid), do grafów `dot`.
---

# plantuml – diagramy UML z tekstu

## 1. Do czego służy

`plantuml` czyta opis diagramu (`@startuml … @enduml`) i zapisuje obraz obok pliku albo na standardowe
wyjście. Działa na Javie 21 bez ekranu (nakładka `/danaco/programy/bin/plantuml` ustawia tryb headless);
plik `plantuml.jar` leży w `/danaco/programy/grafika/plantuml/program`. Diagramy wymagające układu grafowego
(klas, komponentów) korzystają z `dot` (Graphviz, jest na serwerze).

Kiedy NIE: architektura i infrastruktura w nowoczesnym wyglądzie – `d2`; diagram do osadzenia w Markdownie
– `mmdc` (Mermaid); dowolny graf – `dot`; diagram do dalszej ręcznej edycji – `drawio`.

## 2. Polecenia

```bash
plantuml -version                          # wersja
plantuml -tsvg diagram.puml                # diagram.svg obok źródła
plantuml -tpng -o wyniki diagram.puml      # PNG do katalogu wyniki (względem pliku)
printf '@startuml\nA -> B : x\n@enduml\n' | plantuml -pipe -tsvg > sekwencja.svg
plantuml -tsvg katalog/                    # wszystkie pliki .puml w katalogu
```

Formaty: `-tsvg` (najlepszy do stron i dokumentów), `-tpng`, `-tpdf`, `-teps`, `-ttxt` (ASCII).
Polskie znaki w nazwach i etykietach działają (pliki UTF-8).

## 3. Przykład – diagram klas

```
@startuml
class Zamówienie {
  +numer: int
  +suma(): decimal
}
Zamówienie "1" --> "*" Pozycja : zawiera
Zamówienie --> Klient : złożył
@enduml
```

## 4. Pułapki

- Błąd składni nie daje kodu wyjścia różnego od zera: powstaje obraz z komunikatem błędu. Po renderze
  otwórz wynik albo sprawdź, czy w SVG nie ma napisu „Syntax Error”.
- Pierwszy render trwa ok. 1–2 s (start JVM); wiele diagramów renderuj jednym wywołaniem na katalogu.
- Bez `dot` diagramy klas i komponentów nie powstaną – sprawdź `dot -V`.
- Nie osadzaj cudzych adresów `!include` z sieci: piaskownica agenta nie ma sieci.
