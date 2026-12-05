// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/commands.ts
// Responsibility:   Implements commands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wykaz 50 podstawowych poleceń terminala.
//
// Tylko programy, które są w piaskownicy terminala: powłoka bash, podstawowe narzędzia
// systemowe, git, python3, node i npm. Wybór wstawia `przyklad` do wiersza poleceń bez
// Enter, więc każdy przykład da się uruchomić bez zmian albo po dopisaniu nazwy pliku.

export type KategoriaPolecen = "nawigacja" | "pliki" | "tekst" | "procesy" | "archiwa" | "git" | "programy";

export interface Polecenie {
  /** Nazwa polecenia (jedyny klucz w wykazie). */
  polecenie: string;
  /** Jedno zdanie po polsku: co polecenie robi. */
  opis: string;
  /** Tekst wstawiany do wiersza poleceń. */
  przyklad: string;
  kategoria: KategoriaPolecen;
}

export const KATEGORIE: ReadonlyArray<{ id: KategoriaPolecen; nazwa: string }> = [
  { id: "nawigacja", nazwa: "Katalogi i nawigacja" },
  { id: "pliki", nazwa: "Pliki" },
  { id: "tekst", nazwa: "Tekst" },
  { id: "procesy", nazwa: "Procesy i środowisko" },
  { id: "archiwa", nazwa: "Archiwa" },
  { id: "git", nazwa: "Git" },
  { id: "programy", nazwa: "Python, Node i npm" },
];

export const POLECENIA: readonly Polecenie[] = [
  { polecenie: "pwd", opis: "Pokazuje pełną ścieżkę katalogu, w którym znajduje się terminal.", przyklad: "pwd", kategoria: "nawigacja" },
  { polecenie: "ls", opis: "Wypisuje pliki i katalogi; z opcją -la także ukryte, z rozmiarami i datami.", przyklad: "ls -la", kategoria: "nawigacja" },
  { polecenie: "cd", opis: "Przechodzi do innego katalogu; cd .. wraca o poziom wyżej.", przyklad: "cd ..", kategoria: "nawigacja" },
  { polecenie: "mkdir", opis: "Tworzy nowy katalog; z opcją -p także brakujące katalogi pośrednie.", przyklad: "mkdir -p nowy/katalog", kategoria: "nawigacja" },
  { polecenie: "rmdir", opis: "Usuwa pusty katalog; katalog z zawartością wymaga polecenia rm z opcją -r.", przyklad: "rmdir pusty-katalog", kategoria: "nawigacja" },
  { polecenie: "du", opis: "Pokazuje, ile miejsca zajmują katalogi; opcja -sh daje jedną sumę w czytelnych jednostkach.", przyklad: "du -sh *", kategoria: "nawigacja" },

  { polecenie: "cp", opis: "Kopiuje plik; z opcją -r kopiuje cały katalog z zawartością.", przyklad: "cp plik.txt kopia.txt", kategoria: "pliki" },
  { polecenie: "mv", opis: "Przenosi plik lub katalog, a także zmienia nazwę.", przyklad: "mv stara-nazwa.txt nowa-nazwa.txt", kategoria: "pliki" },
  { polecenie: "rm", opis: "Usuwa plik bezpowrotnie – w terminalu nie ma kosza; z opcją -r usuwa katalog z zawartością.", przyklad: "rm plik.txt", kategoria: "pliki" },
  { polecenie: "touch", opis: "Tworzy pusty plik albo odświeża datę zmiany istniejącego.", przyklad: "touch notatki.txt", kategoria: "pliki" },
  { polecenie: "cat", opis: "Wypisuje zawartość pliku w terminalu; z kilkoma plikami łączy je po kolei.", przyklad: "cat plik.txt", kategoria: "pliki" },
  { polecenie: "less", opis: "Otwiera długi plik do przewijania strzałkami; klawisz / szuka tekstu, q zamyka podgląd.", przyklad: "less plik.txt", kategoria: "pliki" },
  { polecenie: "head", opis: "Pokazuje początek pliku; opcja -n 20 wypisuje dwadzieścia pierwszych wierszy.", przyklad: "head -n 20 plik.txt", kategoria: "pliki" },
  { polecenie: "tail", opis: "Pokazuje koniec pliku; opcja -f śledzi nowe wiersze na bieżąco, Ctrl+C kończy śledzenie.", przyklad: "tail -n 20 plik.txt", kategoria: "pliki" },
  { polecenie: "wc", opis: "Liczy wiersze, słowa i bajty w pliku; opcja -l podaje tylko liczbę wierszy.", przyklad: "wc -l plik.txt", kategoria: "pliki" },
  { polecenie: "find", opis: "Szuka plików według nazwy, typu lub daty w wybranym katalogu i jego podkatalogach.", przyklad: "find . -name \"*.py\"", kategoria: "pliki" },
  { polecenie: "chmod", opis: "Zmienia uprawnienia pliku; +x pozwala uruchomić skrypt jako program.", przyklad: "chmod +x skrypt.sh", kategoria: "pliki" },

  { polecenie: "grep", opis: "Wyszukuje wiersze pasujące do wzorca; opcja -rn przeszukuje katalog i podaje numery wierszy.", przyklad: "grep -rn \"szukany tekst\" .", kategoria: "tekst" },
  { polecenie: "sed", opis: "Przekształca tekst strumieniowo, najczęściej zamienia jedno wyrażenie na inne.", przyklad: "sed 's/stare/nowe/g' plik.txt", kategoria: "tekst" },
  { polecenie: "awk", opis: "Wybiera i przetwarza kolumny tekstu, na przykład drugą kolumnę każdego wiersza.", przyklad: "awk '{print $2}' plik.txt", kategoria: "tekst" },
  { polecenie: "sort", opis: "Sortuje wiersze alfabetycznie; opcja -n sortuje liczbowo, -r odwraca kolejność.", przyklad: "sort plik.txt", kategoria: "tekst" },
  { polecenie: "uniq", opis: "Usuwa sąsiadujące powtórzenia wierszy; opcja -c dodatkowo liczy wystąpienia.", przyklad: "sort plik.txt | uniq -c", kategoria: "tekst" },
  { polecenie: "cut", opis: "Wycina wybrane kolumny z wierszy, na przykład pierwsze pole rozdzielone przecinkami.", przyklad: "cut -d, -f1 dane.csv", kategoria: "tekst" },
  { polecenie: "diff", opis: "Porównuje dwa pliki i pokazuje różniące się wiersze; opcja -u daje czytelniejszy zapis.", przyklad: "diff -u stary.txt nowy.txt", kategoria: "tekst" },
  { polecenie: "tr", opis: "Zamienia lub usuwa pojedyncze znaki, na przykład zmienia małe litery na wielkie.", przyklad: "echo tekst | tr a-z A-Z", kategoria: "tekst" },
  { polecenie: "echo", opis: "Wypisuje podany tekst; z przekierowaniem > zapisuje go do pliku.", przyklad: "echo \"Witaj\"", kategoria: "tekst" },

  { polecenie: "ps", opis: "Wypisuje uruchomione procesy; opcja aux pokazuje wszystkie, z użyciem pamięci i procesora.", przyklad: "ps aux", kategoria: "procesy" },
  { polecenie: "top", opis: "Pokazuje na żywo, które procesy najbardziej obciążają maszynę; q zamyka widok.", przyklad: "top", kategoria: "procesy" },
  { polecenie: "kill", opis: "Wysyła sygnał do procesu o podanym numerze; domyślnie prosi go o zakończenie.", przyklad: "kill 1234", kategoria: "procesy" },
  { polecenie: "env", opis: "Wypisuje zmienne środowiska bieżącej powłoki.", przyklad: "env", kategoria: "procesy" },
  { polecenie: "which", opis: "Pokazuje, gdzie leży program uruchamiany danym poleceniem.", przyklad: "which python3", kategoria: "procesy" },
  { polecenie: "date", opis: "Pokazuje bieżącą datę i godzinę.", przyklad: "date", kategoria: "procesy" },
  { polecenie: "clear", opis: "Czyści ekran terminala; podobnie działa skrót Ctrl+L.", przyklad: "clear", kategoria: "procesy" },
  { polecenie: "history", opis: "Wypisuje wcześniej wpisane polecenia; strzałka w górę przywołuje poprzednie po kolei.", przyklad: "history | tail -n 20", kategoria: "procesy" },

  { polecenie: "tar", opis: "Pakuje katalog do archiwum .tar.gz albo je rozpakowuje (opcja -xzf).", przyklad: "tar -czf archiwum.tar.gz katalog", kategoria: "archiwa" },
  { polecenie: "gzip", opis: "Kompresuje pojedynczy plik do formatu .gz; oryginał zostaje zastąpiony spakowanym.", przyklad: "gzip plik.txt", kategoria: "archiwa" },
  { polecenie: "gunzip", opis: "Rozpakowuje plik .gz do postaci pierwotnej.", przyklad: "gunzip plik.txt.gz", kategoria: "archiwa" },
  { polecenie: "zip", opis: "Tworzy archiwum .zip; opcja -r dodaje katalog razem z zawartością.", przyklad: "zip -r archiwum.zip katalog", kategoria: "archiwa" },
  { polecenie: "unzip", opis: "Rozpakowuje archiwum .zip do bieżącego katalogu; opcja -l tylko wypisuje jego zawartość.", przyklad: "unzip archiwum.zip", kategoria: "archiwa" },

  { polecenie: "git status", opis: "Pokazuje, które pliki zostały zmienione, dodane do zatwierdzenia albo są nowe.", przyklad: "git status", kategoria: "git" },
  { polecenie: "git add", opis: "Dodaje zmiany do następnego zatwierdzenia; kropka oznacza wszystkie zmiany w katalogu.", przyklad: "git add .", kategoria: "git" },
  { polecenie: "git commit", opis: "Zapisuje dodane zmiany w historii projektu razem z krótkim opisem.", przyklad: "git commit -m \"Opis zmiany\"", kategoria: "git" },
  { polecenie: "git log", opis: "Wypisuje historię zatwierdzeń; opcja --oneline skraca każdy wpis do jednego wiersza.", przyklad: "git log --oneline -n 10", kategoria: "git" },
  { polecenie: "git diff", opis: "Pokazuje, co dokładnie zmieniło się w plikach od ostatniego zatwierdzenia.", przyklad: "git diff", kategoria: "git" },
  { polecenie: "git branch", opis: "Wypisuje gałęzie projektu; z nazwą tworzy nową gałąź.", przyklad: "git branch", kategoria: "git" },
  { polecenie: "git switch", opis: "Przełącza na inną gałąź; opcja -c tworzy ją i od razu przełącza.", przyklad: "git switch nazwa-galezi", kategoria: "git" },

  { polecenie: "python3", opis: "Uruchamia interpreter Pythona; z nazwą pliku wykonuje skrypt, bez niej otwiera tryb interaktywny (Ctrl+D kończy).", przyklad: "python3 skrypt.py", kategoria: "programy" },
  { polecenie: "node", opis: "Uruchamia program w Node.js; bez nazwy pliku otwiera tryb interaktywny.", przyklad: "node skrypt.js", kategoria: "programy" },
  { polecenie: "npm install", opis: "Pobiera zależności projektu wymienione w pliku package.json; postęp widać na bieżąco.", przyklad: "npm install", kategoria: "programy" },
  { polecenie: "npm test", opis: "Uruchamia testy zdefiniowane w projekcie i pokazuje ich wynik.", przyklad: "npm test", kategoria: "programy" },
];

/** Polecenia wbudowane w powłokę: nie są plikami na `PATH`, więc nie ma ich w liście programów z serwera. */
export const WBUDOWANE_POWLOKI: ReadonlySet<string> = new Set(["cd", "history"]);

/** Czy polecenie da się uruchomić: wbudowane w powłokę albo program z listy piaskownicy (brak listy – wszystkie). */
export function polecenieDostepne(polecenie: Polecenie, dostepne: ReadonlySet<string> | null | undefined): boolean {
  if (!dostepne) return true;
  const program = programPolecenia(polecenie);
  return WBUDOWANE_POWLOKI.has(program) || dostepne.has(program);
}

/** Nazwa programu do porównania z listą z `GET /api/terminal/polecenia` (pierwsze słowo). */
export function programPolecenia(polecenie: Polecenie): string {
  return polecenie.polecenie.split(" ")[0] ?? polecenie.polecenie;
}

/** Wyciąga nazwy programów z odpowiedzi `GET /api/terminal/polecenia` (kształt tolerowany). */
export function nazwyProgramow(odpowiedz: unknown): Set<string> | null {
  const lista = Array.isArray(odpowiedz)
    ? odpowiedz
    : odpowiedz && typeof odpowiedz === "object"
      ? ((odpowiedz as Record<string, unknown>).polecenia ?? (odpowiedz as Record<string, unknown>).programy)
      : null;
  if (!Array.isArray(lista)) return null;
  const nazwy = lista.flatMap((wpis) => {
    if (typeof wpis === "string") return [wpis];
    if (wpis && typeof wpis === "object") {
      const nazwa = (wpis as Record<string, unknown>).nazwa ?? (wpis as Record<string, unknown>).polecenie;
      return typeof nazwa === "string" ? [nazwa] : [];
    }
    return [];
  });
  return nazwy.length > 0 ? new Set(nazwy) : null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
