<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/funnel/utm.md -->
<!-- Responsibility:   Documents utm.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Parametry kampanii i pomiar lejka

Jak oznaczać odsyłacze kampanii, co z nich zapisuje aplikacja i skąd biorą się liczby
w zestawieniach lejka. Pomiar po stronie serwera. Raport marży planów prowadzi Nexus Home.

## Parametry w odsyłaczach

| Parametr | Co znaczy | Wartości (przykłady) |
|---|---|---|
| `utm_source` | skąd przychodzi ruch | `google`, `bing`, `facebook`, `linkedin`, `newsletter`, `partner-<nazwa>` |
| `utm_medium` | rodzaj kanału | `cpc`, `social`, `email`, `referral`, `display`, `qr` |
| `utm_campaign` | kampania | `<rok>-<miesiąc>-<nazwa>`, na przykład `2026-10-start-pro` |
| `utm_content` | wariant reklamy albo miejsce odsyłacza | `baner-a`, `baner-b`, `link-stopka` |
| `utm_term` | fraza (tylko płatne wyszukiwanie) | `ocr-faktur` |
| `z` | wezwanie do działania wewnątrz serwisu | `<strona>-<miejsce>`: `cennik-pro`, `hero`, `stopka` |

Zasady: małe litery, słowa łączone kreską, bez polskich znaków i spacji, najwyżej 100 znaków.
**Żadnych danych osobowych** — ani adresu e-mail, ani imienia, ani identyfikatora odbiorcy
w newsletterze. Serwer i tak odrzuca znaki spoza `a–z 0–9 . _ ~ + -` i spacji.

Odsyłacz kampanii prowadzi na stronę produktu albo wprost na `/wyprobuj`, na przykład
`https://danaco-nexus.pl/wyprobuj?utm_source=newsletter&utm_medium=email&utm_campaign=2026-10-start-pro`.

## Co robi aplikacja

- **Przenoszenie parametrów.** Aplikacja zapamiętuje adres wejścia w pamięci karty (nie
  w ciasteczku ani `localStorage`) i dopisuje `utm_*` oraz `z` do klikanych odsyłaczy na
  `/wyprobuj` i do rejestracji (`/portal/konto`) — także przy przejściu, które przeładowuje
  stronę (`apps/nexus-web/src/funnel/input.ts`). Odsyłacze witryny (osobne repozytorium) muszą
  nieść parametry same.
- **Zapis źródła wejścia.** Po założeniu konta próbnego i po rejestracji interfejs wysyła
  `POST /api/funnel/source`. Serwer zapisuje pierwsze wejście konta (`lejek_zrodla_wejscia`):
  parametry `utm_*`, ścieżkę strony wejścia bez zapytania, **samą domenę** odsyłającą (bez
  ścieżki; adresy IP i własna domena odpadają) i znacznik `z`. Późniejsze wejścia go nie nadpisują.
- **Włącznik.** Zapis działa wyłącznie przy `DANACO_NEXUS_1_FUNNEL_SOURCE_INPUTS=1` — włączany dopiero
  po wejściu w życie polityki prywatności 1.4, która go opisuje. Domyślnie wyłączony:
  punkt odpowiada `{"zapisane": false}` i niczego nie zapisuje.

## Zdarzenia lejka

Szesnaście zdarzeń (`services/nexus-api/nexus/funnel/events.py`), bez treści pracy i bez adresów:

| Zdarzenie | Skąd |
|---|---|
| `wejscie_konto_probne`, `rejestracja`, `adres_potwierdzony` | konta portalu (`portal_users`) |
| `pierwsze_zadanie`, `okres_probny_rozpoczety`, `doladowanie`, `zakres_85_procent`, `zakres_wyczerpany` | księga kredytów |
| `platnosc_udana` | faktury opłacone |
| `rezygnacja_zlozona` | subskrypcje z rezygnacją (chwila = ostatnia zmiana subskrypcji) |
| `zaproszenie_wyslane`, `zaproszenie_przyjete` | zaproszenia do Grupy |
| `plik_wynikowy_pobrany` | zapis przy pobraniu wyniku (raz na konto) |
| `plany_obejrzane`, `kasa_otwarta`, `platnosc_nieudana` | zapis w miejscu zdarzenia (`zapisz_zdarzenie`) |

Zdarzenia z danych działają wstecz — widok liczy je z tabel, które aplikacja i tak prowadzi.
`zakres_85_procent` zachodzi, gdy saldo schodzi do 15% ostatniego przydziału albo niżej,
a `zakres_wyczerpany` — poniżej progu zlecenia.

**Stan po przeniesieniu kont i płatności do Nexus Home (07.10.2026):** Nexus zapisuje już tylko
źródło wejścia (`lejek_zrodla_wejscia`) i zdarzenia zapisywane w miejscu (`zapisz_zdarzenie`).
Polecenia `nexus-cli lejek …` i `konto-testowe`, oznaczanie kont testowych i widoki zestawień
opisane niżej nie istnieją ani w Nexusie, ani w Home — zestawienia łączące zdarzenia z kontami
i płatnościami czekają na decyzję, w którym miejscu je odbudować. Dwa rozdziały niżej opisują
stan sprzed przeniesienia.

## Konta testowe

Konto testowe albo wewnętrzne nie wchodziło do żadnego zestawienia. Było nim konto:

- założone poleceniem `nexus-cli konto-testowe` (przydział „konto-testowe” w księdze),
- oznaczone ręcznie: `nexus-cli lejek oznacz-testowe --email <adres>` (`odznacz-testowe` zdejmuje),
- z adresu wewnętrznego (`DANACO_NEXUS_1_FUNNEL_ADDRESSES_INTERNAL`, domyślnie domeny firmy i domeny
  testowe `example.*`) — oznacza je `nexus-cli lejek testowe-wstecz`. Widok nie zna tej listy
  (żyje w konfiguracji), więc polecenie trzeba powtórzyć po założeniu każdego konta wewnętrznego
  albo uruchamiać cyklicznie.

## Widoki zestawień

`nexus-cli lejek widoki` zakłada (albo odświeża) widoki w bazie etapu; wykonuje operator po
wydaniu z tym kodem. W PostgreSQL to `CREATE OR REPLACE VIEW`, które zachowuje uprawnienia roli
analitycznej, ale przyjmuje zmianę widoku tylko wtedy, gdy **nowe kolumny dochodzą na końcu**
(bez zmiany nazw, typów i kolejności istniejących). Rola analityczna czyta wyłącznie
widoki — żaden nie ma kolumny z adresem ani treścią:

| Widok | Zawartość |
|---|---|
| `lejek_konta` | konto (32 znaki szesnastkowe), rodzaj: `probne` / `zarejestrowane`, plan, daty, znacznik `testowe` |
| `konta_bez_testowych` | to samo bez kont testowych — podstawa każdego zestawienia |
| `lejek_zdarzenia_wszystkie` | zdarzenia zapisane i wyliczone z danych |
| `lejek_zdarzenia_klientow` | zdarzenia wyłącznie kont klientów |
| `lejek_zrodla_klientow` | źródła pierwszego wejścia kont klientów |

Przykład — lejek od konta próbnego do płatności w ostatnich 30 dniach:

```sql
SELECT zdarzenie, count(DISTINCT konto) AS konta
FROM lejek_zdarzenia_klientow
WHERE chwila > now() - interval '30 days'
GROUP BY zdarzenie ORDER BY konta DESC;
```

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
