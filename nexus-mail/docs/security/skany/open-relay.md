# Test open relay — Stalwart (2026-09-30)

Cel: port MX stosu deweloperskiego (127.0.0.1:12525), plan konfiguracji z `nexus-mail-server`. Sesje bez
uwierzytelnienia, `EHLO relay-test.example.net`; obsługiwana domena lokalna: `example.edu`.

| Próba | RCPT | Odpowiedź |
|---|---|---|
| obcy nadawca → obcy odbiorca | `victim@example.org` | `550 5.1.2 Relay not allowed.` |
| nadawca udający domenę lokalną → obcy odbiorca | `victim@example.org` | `550 5.1.2 Relay not allowed.` |
| literał adresu IP | `victim@[127.0.0.2]` | `501 5.1.3 Bad destination mailbox address syntax.` |
| „percent hack” | `victim%example.org@example.edu` | `550 5.1.2 Mailbox does not exist.` |
| trasa źródłowa (RFC 5321 §4.1.2) | `@example.edu:victim@example.org` | `550 5.1.2 Relay not allowed.` |

Wynik: brak open relay — bramka F14 w tym punkcie spełniona. Test do powtórzenia na hoście produkcyjnym
(port 25) po wdrożeniu (F15, lista kontrolna wdrożenia).
