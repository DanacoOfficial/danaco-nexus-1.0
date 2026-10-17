# konto

## Cel

Podstrony panelu konta serwowane pod `/konto/…` (bez rozszerzenia dzięki regule `try_files` serwera Caddy).

## Kto korzysta

Zalogowani użytkownicy (`/konto/plany`), testy `e2e/tests/plany.spec.mjs`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `plany.html` | plan i płatności: plan obecny, wybór planu, doładowanie, kod rabatowy, zgody przed kasą, faktury; skrypt `../js/plany.js` | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.
