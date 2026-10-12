"""Skrzynki w domenie Nexusa (``nexus.mail.pl``) założone wcześniej przez Nexusa, na serwerze Stalwart.

Nexus nie zakłada skrzynek (decyzje właściciela 33 i 34): skrzynkę ma konto od rejestracji w Nexus Home. Moduł
obsługuje skrzynki założone wcześniej — hasła aplikacji, eksport, usuwanie i uzgodnienie z serwerem poczty;
moduł
Poczta widzi je jak każde inne konto IMAP/SMTP, tylko poświadczenia wygenerował Nexus. Poczta nie ma limitów
zależnych od planu ani od stażu konta (decyzja 37), więc moduł niczego nie wstrzymuje ani nie ogranicza.

Moduł jest wyłączony, dopóki nie ma ustawień serwera poczty (``NEXUS_SKRZYNKI_*``,
``nexus.skrzynki.konfiguracja``): na serwerze bez Stalwarta nic się wtedy nie zmienia.
"""
