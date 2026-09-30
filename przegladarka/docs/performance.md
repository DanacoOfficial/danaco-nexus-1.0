# Pomiary wydajności (F11)

Cele z PRD: zimny start < 2 s, nowa karta < 300 ms, zużycie RAM porównywalne z Microsoft Edge.

## Metoda
`webui/smoke/measure-performance.mjs <binarka> [powtórzenia=10]` (Playwright przez DevTools):
- **zimny start** — od uruchomienia procesu do załadowania pierwszej strony, za każdym razem na nowym
  katalogu profilu;
- **nowa karta** — od otwarcia karty na `chrome://newtab` do wyrenderowania treści strony Nexus
  (`nexus-newtab-app main`); pierwsze otwarcie rozgrzewa proces renderujący i nie jest liczone.

- **pamięć** — suma PSS procesów profilu po otwarciu tych samych pięciu statycznych stron (bez sieci
  i bez strony nowej karty, która w każdej przeglądarce jest inna), mediana z 5 uruchomień.

Wynik to JSON z medianą, p95, minimum i maksimum. Ten sam skrypt mierzy inne przeglądarki Chromium
(Edge, Chrome) — wystarczy podać ich binarkę. Na hoście Edge nie jest instalowany systemowo: paczkę
`microsoft-edge-stable` tej samej wersji głównej rozpakowuje się `dpkg-deb -x` do `tools/edge`
(poza repozytorium) i mierzy `tools/edge/root/opt/microsoft/msedge/msedge`.

## Wymagania wiarygodnego pomiaru
- wariant `linux-x64` (`is_official_build=true`); wariant `*-testing` jest budową komponentową z
  `DCHECK` i daje wyniki tylko orientacyjne;
- zimny start zawiera narzut Playwright (połączenie DevTools, `newPage`) — porównywać tylko wyniki tego
  samego skryptu między przeglądarkami;
- maszyna bez innych obciążeń (budowa Chromium w tle zawyża czasy), ≥ 10 powtórzeń.
