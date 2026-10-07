# Wzorzec wyglądu strony produktu

## Cel
Zrzuty strony głównej (strona produktu Nexusa, `https://nexus.danaco-nexus.pl`) w wersji zaakceptowanej
przez właściciela. Bramka wydania (`deploy/wydania/aplikacja.sh`, krok „wygląd strony produktu”) porównuje
z nimi każdą budowaną wersję i zatrzymuje wydanie, gdy wygląd się zmienił, chyba że commit od wydania
produkcyjnego niesie wiersz `Zgoda-wlasciciela: strona-produktu`.

Źródło akceptacji: wersja z 01.10.2026 (znacznik `witryna-zaakceptowana-2026-10-01`), wystawiona ponownie
pod `nexus.` 07.10.2026; wzorzec zrobiony z wydania produkcyjnego `2026-10-07_0922_nr-8`.

## Kto korzysta
Bramka wydania Nexusa; koordynator wydań przy odbiorze zmian strony przez właściciela.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | ręcznie | tak |
| `strona-glowna-1440-NN.png` | zrzut strony przy 1440 px, części po 4000 px | `frontend/scripts/wzorzec-strony.mjs zrob` | tak |
| `strona-glowna-390-NN.png` | zrzut strony przy 390 px, części po 4000 px | `frontend/scripts/wzorzec-strony.mjs zrob` | tak |

## Sprzątanie
Pliki wymienia się wyłącznie po odbiorze nowej wersji strony przez właściciela:
`cd frontend && node scripts/wzorzec-strony.mjs zrob --dist dist` (stare części usunąć przez `rm` przed
zapisem, gdy liczba części się zmienia), commit z wierszem `Zgoda-wlasciciela: strona-produktu`.
