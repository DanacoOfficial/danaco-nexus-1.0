# dokumenty

## Cel
Jedno źródło treści dokumentów platformy Danaco Nexus (regulamin, polityka prywatności, pliki cookie, kontakt) i generator statycznych stron `strona/regulamin.html`, `prywatnosc.html`, `cookies.html`, `kontakt.html`.

## Kto korzysta
Autorzy treści dokumentów (edycja `tresc.json`), wydanie strony (strony są plikami statycznymi), test `backend/tests/test_dokumenty_platformy.py` (pilnuje zgodności stron z danymi).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `tresc.json` | treść dokumentów w Markdown (akapity, listy, tabele), wersje i daty obowiązywania, dane administratora, kontakt | ręcznie | tak |
| `generuj.py` | zapisuje strony do `strona/`; `--sprawdz` kończy kodem 1, gdy strony różnią się od danych | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Po zmianie `tresc.json` uruchom `python3 deploy/dokumenty/generuj.py` i zatwierdź wygenerowane strony razem z danymi.
