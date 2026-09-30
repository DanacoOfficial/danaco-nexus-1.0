---
name: copy-szablon
description: Szkielety polskich tekstów copywriterskich i limity znaków platform z linii poleceń – AIDA, PAS, FAB, 4U, BAB, opis produktu, hero strony, e-mail, reklamy Google i Meta. Sięgaj po to polecenie na początku pisania tekstu sprzedażowego albo gdy trzeba sprawdzić limity znaków tytułu, opisu i reklamy.
---

# copy-szablon – szkielety tekstów i limity znaków

Karta jednego polecenia z zestawu copywriterskiego. Pełna metodyka pisania (brief, formuły, ton marki, limity) jest w skillu `copywriting`.

## 1. Narzędzia na serwerze

| Polecenie | Do czego | Przykład |
|---|---|---|
| `copy-analiza` | czytelność (FOG-PL, indeks Pisarka), długość zdań, strona bierna, wypełniacze i puste slogany, anglicyzmy, wykryte CTA, perspektywa „Ty” kontra „my”, frazy SEO (liczba, gęstość, obecność w 1. akapicie, title i meta), długość title i meta description | `copy-analiza opis.txt --frazy "ekspres do kawy,espresso" --title "…" --meta "…"` |
| `copy-sprawdz` | pisownia, gramatyka, interpunkcja w lokalnym LanguageTool 6.6 (usługa `danaco-nexus-languagetool`, port 8010, język pl-PL) | `copy-sprawdz opis.txt` |
| `copy-szablon` | szkielety: `aida`, `pas`, `fab`, `4u`, `bab`, `opis-produktu`, `landing-hero`, `email`, `google-ads`, `meta-ads`; `--limity` wypisuje limity znaków platform | `copy-szablon opis-produktu --produkt "Aroma 3000" --odbiorca "biuro 10-osobowe"` |

Wspólne cechy:

- wejście: plik UTF-8 albo `-` (standardowe wejście), np. `pbpaste | copy-analiza -`;
- `--json` w `copy-analiza` i `copy-sprawdz` daje wynik maszynowy (do porównywania wersji tekstu);
- `copy-sprawdz` kończy się kodem 1, gdy LanguageTool zgłosił uwagi, 3 – gdy usługa nie odpowiada
  (sprawdź `systemctl status danaco-nexus-languagetool`); adres zmienisz `--adres` albo zmienną
  `COPY_LT_ADRES`;
- program: `/danaco/programy/tresci/copywriting/copy.py`, tylko biblioteka standardowa Pythona.

Pozostałe narzędzia tekstowe serwera: `vale` (przewodnik stylu, `/danaco/programy/dokumenty/vale`),
`hunspell -d pl_PL` (słownik), `yake` (frazy kluczowe z tekstu), `typos` (literówki w kodzie, nie w
polskiej prozie). Szukanie innych: `grep -i tresci /danaco/programy/INDEKS.md`.

### Zalecany przebieg pracy

1. `copy-szablon <formuła>` – szkielet pod typ tekstu.
2. Pierwsza wersja (bez redakcji, szybko).
3. `copy-analiza tekst.txt --frazy "…"` – popraw wszystko z sekcji „Uwagi”.
4. `copy-sprawdz tekst.txt` – popraw błędy językowe; uwagi o nazwach własnych (marka, model) pomiń.
5. Czytanie na głos i lista kontrolna z rozdziału 11.
6. Dla SEO i reklam: ponownie `copy-analiza` z `--title` i `--meta`, sprawdzenie limitów `copy-szablon --limity`.
