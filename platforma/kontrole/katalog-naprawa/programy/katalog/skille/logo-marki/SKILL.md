---
name: logo-marki
description: Wyszukiwanie i eksport logotypów marek (integracje, partnerzy) – lokalny indeks kilkunastu tysięcy marek z licencją, Wikidata i Wikimedia Commons, logo.dev i Brandfetch po domenie; eksport SVG z kolorem i plikiem licencji. Sięgaj po to polecenie, gdy na stronie lub w aplikacji trzeba wstawić logo firmy, partnera albo narzędzia.
---

# logo-marki – logotypy marek

Karta jednego polecenia. Mapa wszystkich bibliotek zasobów, licencje i przepisy są w skillu `biblioteki-zasobow`.

## 3.2. Logotypy – `logo-marki`

```bash
logo-marki allegro                                  # lokalny indeks + Wikidata
logo-marki "google cloud" --limit 10
logo-marki stripe --zrodlo simple-icons             # tylko jeden zestaw
logo-marki --svg iconify:simple-icons:allegro -o public/logos/allegro.svg
logo-marki --svg iconify:simple-icons:allegro --kolor '#FF5A00' -o allegro.svg
logo-marki --svg /danaco/programy/zasoby/web/ikony/svgl/vercel_dark.svg -o vercel.svg
logo-marki orlen --online                           # + Wikimedia Commons API (licencja pliku)
logo-marki --domena inpost.pl                       # logo.dev / Brandfetch po domenie
logo-marki --pobierz <URL z Commons> -o orlen.svg --licencja "Public domain (PD-textlogo)"
```

Kolejność trafień lokalnych: Simple Icons (ma oficjalny kolor i odsyłacz do wytycznych), gilbarbara
(`logos:` – kolorowe, często z wariantem `-icon` i wordmarkiem), svgl (jasne/ciemne), theSVG (kolor),
Devicon, selfh.st, Skill Icons, pozostałe. Każdy eksport zapisuje obok `.licencja.txt`.

Tryb online:

- **Wikimedia Commons** – bez klucza; wynik ma licencję pliku (`LicenseShortName`) i uwagi
  (`trademarked`). Logo tekstowe są zwykle „Public domain (PD-textlogo)” – prawo autorskie nie
  chroni, ale znak towarowy nadal obowiązuje. Plików CC BY-SA używaj tylko, gdy akceptujesz
  warunek „na tych samych zasadach” (w praktyce: omijaj w materiałach klienta).
- **logo.dev** – `LOGO_DEV_TOKEN=pk_…` (obrazy `img.logo.dev/<domena>`), `LOGO_DEV_SECRET=sk_…`
  (wyszukiwarka nazw). Klucz: darmowe konto na logo.dev. Plan darmowy wymaga podpisu
  „Logos provided by Logo.dev”.
- **Brandfetch** – `BRANDFETCH_KLUCZ` (Brand API: wszystkie warianty logo, kolory, fonty marki),
  `BRANDFETCH_CLIENT_ID` (Search API i Logo CDN). Klucz: developers.brandfetch.com.
- Bez klucza polecenie wypisuje, gdzie go uzyskać, i działa dalej na pozostałych źródłach.

Skala: lokalnie 12,9 tys. marek (wektor gotowy offline); przez Wikidata/Commons ok. 147 tys.
elementów z logo; logo.dev i Brandfetch – kilkadziesiąt milionów domen (online, z kluczem).
Nie istnieje legalny, wolny zbiór „setek tysięcy” logotypów do pobrania hurtowo – duża skala
jest tylko online.
