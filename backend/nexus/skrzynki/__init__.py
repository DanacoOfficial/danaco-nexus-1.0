"""Skrzynki pocztowe użytkowników w domenie Nexusa (``nexus.mail.pl``) na serwerze Stalwart.

Projekt: ``dokumentacja/poczta/PLAN-USLUGI-POCZTY.md`` rozdz. 4 z późniejszymi zmianami (Stalwart
zamiast Postfix+Dovecot, serwer poczty na tej samej maszynie co Nexus). Skrzynka
przysługuje wyłącznie przy opłaconym planie, a moduł Poczta widzi ją jak każde inne konto
IMAP/SMTP — różni się tylko tym, że poświadczenia generuje Nexus, a nie człowiek.

Moduł jest wyłączony, dopóki nie ma ustawień serwera poczty (``NEXUS_SKRZYNKI_*``,
``nexus.skrzynki.konfiguracja``): na serwerze bez Stalwarta nic się wtedy nie zmienia.
"""
