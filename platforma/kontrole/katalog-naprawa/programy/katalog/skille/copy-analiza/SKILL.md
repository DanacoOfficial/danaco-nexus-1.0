---
name: copy-analiza
description: Analiza polskiego tekstu marketingowego z linii poleceń – czytelność (FOG-PL, indeks Pisarka), długość zdań, strona bierna, wypełniacze i puste slogany, anglicyzmy, wykryte wezwania do działania, frazy SEO, długość title i meta description. Sięgaj po to polecenie po napisaniu wersji tekstu na stronę, do opisu produktu, reklamy albo e-maila, przed sprawdzeniem pisowni i publikacją.
---

# copy-analiza – analiza czytelności i stylu tekstu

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

### Jak czytać wynik `copy-analiza`

- **Średnia długość zdania**: w tekście sprzedażowym celuj w 10–15 słów, w opisie technicznym do 20.
  Zdania powyżej 25 słów narzędzie wypisuje osobno – dziel je.
- **FOG-PL**: 0,4 × (średnia długość zdania + odsetek słów o czterech i więcej sylabach). Przybliża
  skalę Jasnopisu (Jasnopis sam nie ma otwartego algorytmu): do 9 – tekst łatwy (klasa 1–4),
  9–12 – przeciętny (klasa 5), 12–15 – dość trudny (6), powyżej 15 – trudny. Tekst reklamowy dla
  szerokiego odbiorcy: FOG-PL ≤ 9; B2B i usługi specjalistyczne: ≤ 12.
- **Indeks Pisarka (nowy)**: √(ŚDZ² + %trudnych²) / 2 – druga miara do porównań wersji tego samego tekstu.
- **Strona bierna**: heurystyka „został/była/jest + imiesłów”; potwierdź ręcznie, bo część
  przymiotników wygląda jak imiesłów.
- **Wypełniacze**: lista pustych słów i sloganów („kompleksowy”, „innowacyjny”, „lider rynku”,
  „najwyższej jakości”, „szeroki wachlarz”). Każde trafienie zastąp faktem, liczbą albo dowodem.
- **Anglicyzmy**: lista z polskimi odpowiednikami; część oznaczono jako dopuszczalne (newsletter,
  premium), decyzja zależy od tonu marki i grupy docelowej.
- **CTA**: wykryte czasowniki wezwań. „BRAK” w tekście sprzedażowym to błąd.
- **Perspektywa Ty/my**: przybliżone liczenie form 2. i 1. osoby. Gdy „my” przeważa, tekst mówi o
  firmie, nie o kliencie.
- **Frazy SEO**: dopasowanie po rdzeniu (odmiana: „ekspresu do kawy” też się liczy), gęstość w %
  liczona jako słowa frazy / wszystkie słowa. Powyżej 3% – ryzyko upychania.
