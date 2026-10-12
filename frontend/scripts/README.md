# Skrypty budowy warstwy klienckiej

## Cel

Skrypty uruchamiane przy budowie warstwy klienckiej: prerender, porównanie ze wzorcem strony, przygotowanie zasobów.

## Kto korzysta

`npm run build`, bramka wydań i zespół Nexusa.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `kopiuj-axe.mjs` | Kopiuje axe-core do katalogu publicznego jako zasób statyczny podawany ramce podglądu WWW | zespół (git) | tak |
| `narzedzia.py` | Wypisuje katalog narzędzi agenta do `frontend/src/dane/narzedzia.ts` | zespół (git) | tak |
| `prerender-lib.ts` | Czyste funkcje prerenderu (bez odwołań do systemu plików i sieci): składanie dokumentu, | zespół (git) | tak |
| `prerender.ts` | Prerender stron witryny i portalu (karta 5.1 planu naprawy) | zespół (git) | tak |
| `scena-hero.py` | Wycina scenę hero strony produktu z filmu „Nexus w pracy” (karta 6.1, krok 3) | zespół (git) | tak |
| `szerokosci.mjs` | Szuka poziomego przelewu na telefonie: strony, które da się przewinąć w bok | zespół (git) | tak |
| `wzorzec-strony.mjs` | Ochrona zaakceptowanej strony produktu (decyzja właściciela 07.10.2026): zrzut strony głównej | zespół (git) | tak |
| `zasoby.py` | Przenosi gotowe pakiety marki do katalogu publicznego aplikacji | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
