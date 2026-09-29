"""Pomiar lejka sprzedażowego po stronie serwera (plan lejka S17, etap 1).

* ``konta_testowe`` — znacznik kont testowych i wewnętrznych, wykluczanych z zestawień;
* ``zrodlo`` — źródło pierwszego wejścia (parametry kampanii, strona wejścia, domena
  odsyłająca), zapisywane tylko przy włączonym ``NEXUS_LEJEK_ZRODLO_WEJSCIA``;
* ``zdarzenia`` — taksonomia 16 zdarzeń lejka i zapis tych, których nie da się wyliczyć
  z istniejących danych;
* ``widoki`` — widoki SQL do zestawień (``konta_bez_testowych``, zdarzenia klientów),
  zakładane poleceniem ``nexus-cli lejek widoki``.

Żadna tabela nie niesie treści pracy ani adresów e-mail. Błąd pomiaru nigdy nie przerywa
pracy użytkownika (zakupu, pobrania pliku, zakładania konta) — trafia tylko do dziennika.
"""
