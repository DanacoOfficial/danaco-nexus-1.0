# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/funnel/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pomiar lejka sprzedażowego po stronie serwera (etap 1).

* ``zrodlo`` — źródło pierwszego wejścia (parametry kampanii, strona wejścia, domena
  odsyłająca), zapisywane tylko przy włączonym ``DANACO_NEXUS_1_FUNNEL_SOURCE_INPUTS``;
* ``zdarzenia`` — taksonomia 16 zdarzeń lejka i zapis tych, które zachodzą w Nexusie.

Zestawienia łączące zdarzenia z kontami i płatnościami należą do Nexus Home (konta i płatności są tam).

Żadna tabela nie niesie treści pracy ani adresów e-mail. Błąd pomiaru nigdy nie przerywa
pracy użytkownika (zakupu, pobrania pliku, zakładania konta) — trafia tylko do dziennika.
"""

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
