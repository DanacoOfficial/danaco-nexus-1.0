// Wstępy list portalu (blog, centrum wiedzy, dokumentacja): 80–120 słów, reklamowo, do osoby
// prowadzącej sprawy domowe i jednoosobową firmę (decyzja 2.9); tytuły i opisy list dla wyszukiwarki.
// Karta 6.9 planu naprawy – wstęp nad listą daje stronie treść także wtedy, gdy lista jeszcze się wczytuje.

export const WSTEP_BLOGA =
  "Tu opisujemy, jak Nexus zmienia się z wydania na wydanie i jak wykorzystać go na co dzień: przy rachunkach, umowach, zdjęciach, nagraniach i poczcie. " +
  "Każdy wpis pokazuje jedną sytuację, polecenie, które ją rozwiązuje, i wynik, który odbierasz w rozmowie. " +
  "Piszemy prosto i bez obietnic bez pokrycia – razem z opisem tego, czego Nexus nie zrobi. " +
  "Zajrzyj tu, zanim zlecisz agentowi pierwsze zadanie, albo wróć, gdy chcesz wiedzieć, co nowego wchodzi do produktu: plany, konto próbne, prywatność i katalog narzędzi. " +
  "Wybierz wpis i przełóż go na własne papiery.";

export const WSTEP_WIEDZY =
  "Masz stos skanów, nagranie ze spotkania, umowę po angielsku albo pomysł na logo? " +
  "Poradniki z centrum wiedzy prowadzą od polecenia do gotowego pliku. " +
  "Każdy dotyczy jednej sytuacji z życia domowego albo jednoosobowej firmy: co dołączyć, co napisać, co dostaniesz i co sprawdzić przed użyciem. " +
  "Przeczytasz go w kilka minut, a potem zrobisz to samo na własnym pliku, w rozmowie z Nexusem, bez instalowania czegokolwiek. " +
  "Zacznij od zadania, które ciąży Ci najbardziej, i odbierz arkusz, tekst albo przekład zamiast kolejnego wieczoru z papierami.";

export const WSTEP_DOKUMENTACJI =
  "Dokumentacja prowadzi od pierwszego uruchomienia do codziennej pracy z Nexusem. " +
  "Dowiesz się, gdzie co jest, jak zlecić zadanie, żeby dostać właściwy plik, i jak podłączyć pocztę, kalendarz oraz chmurę osobistą. " +
  "Każda strona opisuje jeden ekran albo moduł, krok po kroku, bez zakładania, że znasz programy do dokumentów. " +
  "Wybierz zagadnienie ze spisu treści albo idź po kolei: zacznij od pierwszego uruchomienia, przejdź do zlecania zadań, a potem dołóż pocztę i kalendarz. " +
  "Po kilku stronach Nexus jest ustawiony pod Twoją pracę, a kolejne zadania zlecasz jednym zdaniem.";

export const TYTUL_SEO_BLOGA = "Blog o pracy z agentem AI – Danaco Nexus";
export const OPIS_SEO_BLOGA =
  "Wpisy o tym, jak korzystać z Danaco Nexus przy rachunkach, umowach, zdjęciach i nagraniach, oraz o zmianach w produkcie.";
export const TYTUL_SEO_WIEDZY = "Centrum wiedzy: poradniki krok po kroku – Danaco Nexus";
export const OPIS_SEO_WIEDZY =
  "Poradniki: skany na arkusz, transkrypcja nagrań, tłumaczenie dokumentów, projekt logo. Co dołączyć, co napisać i co sprawdzić.";
export const TYTUL_SEO_DOKUMENTACJI = "Dokumentacja: uruchom Nexusa i podłącz konta – Danaco Nexus";

/** Liczba słów tekstu (rozdzielanych białymi znakami) – do testu długości wstępów. */
export const liczbaSlow = (tekst: string): number => tekst.split(/\s+/).filter(Boolean).length;
