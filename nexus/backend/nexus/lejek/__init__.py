"""Pomiar lejka sprzedażowego po stronie serwera (plan lejka S17, etap 1).

* ``zrodlo`` — źródło pierwszego wejścia (parametry kampanii, strona wejścia, domena
  odsyłająca), zapisywane tylko przy włączonym ``NEXUS_LEJEK_ZRODLO_WEJSCIA``;
* ``zdarzenia`` — taksonomia 16 zdarzeń lejka i zapis tych, które zachodzą w Nexusie.

Zestawienia łączące zdarzenia z kontami i płatnościami należą do Nexus Home (konta i płatności są tam).

Żadna tabela nie niesie treści pracy ani adresów e-mail. Błąd pomiaru nigdy nie przerywa
pracy użytkownika (zakupu, pobrania pliku, zakładania konta) — trafia tylko do dziennika.
"""
