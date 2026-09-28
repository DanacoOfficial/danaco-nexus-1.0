# Dokumenty prawne w wersji 1.4 — projekt do akceptacji

| | |
|---|---|
| **Status** | **Projekt do akceptacji prawnika i właściciela — nieopublikowany.** W mocy jest wersja 1.3. |
| **Tekst projektu** | [`frontend/src/portal/tresc-prawna-projekt.ts`](../../frontend/src/portal/tresc-prawna-projekt.ts) — lista zmian „stare → nowe” nakładanych na wersję obowiązującą (`tresc-prawna.ts`) |
| **Data przygotowania** | 2026-09-28 |
| **Źródło zmian** | plan naprawy (Z36–Z38) i plan naprawczy lejka (S19) z 28.09.2026 |
| **Przełącznik** | `NEXUS_PORTAL_ZGODA_REGULAMINU` — pole akceptacji regulaminu w rejestracji; **domyślnie wyłączony**, włączenie po akceptacji brzmienia |

Ten dokument nie jest opinią prawną. Zbiera zmiany, ich powód i decyzje, na które każda czeka.

## 1. Stan

- Strony `/portal/regulamin`, `/portal/prywatnosc` i `/portal/cookies` pokazują wersję 1.3. Projekt 1.4
  nie jest importowany przez żadną stronę — pilnuje tego test `tresc-prawna-projekt.test.ts`.
- Mechanizm akceptacji regulaminu przy rejestracji jest w kodzie (rejestr zgód `portal_zgody`, pole
  w formularzu), ale nieczynny, dopóki przełącznik jest wyłączony: formularz wygląda jak dotąd,
  a serwer niczego nie wymaga ani nie zapisuje.
- Zapowiedzi zmian nie wysłano. Procedura: `nexus-cli zmiana-dokumentow` (14 dni, regulamin § 14).

## 2. Jak opublikować po akceptacji

1. Prawnik i właściciel akceptują brzmienie zmian z rozdz. 3 i 4 (albo wskazują poprawki).
2. Właściciel ustala datę wejścia w życie — co najmniej 14 dni od wysłania zapowiedzi.
3. Nowe brzmienie rozdziałów przenosi się do `frontend/src/portal/tresc-prawna.ts` (plik bez importów —
   witryna wczytuje go w izolacji), `WERSJA = "1.4"`, `OBOWIAZUJE_OD` = data z pkt 2; te same wartości
   w `REGULAMIN_WERSJA` i `REGULAMIN_DATA` (`backend/nexus/portal/korespondencja.py`). Plik projektu
   się usuwa.
4. Zapowiedź: `nexus-cli zmiana-dokumentow --wyslij` z datą z pkt 2 i listą zmian (do 5 zdań).
5. W dniu wejścia w życie: wydanie aplikacji z wersją 1.4, eksport do witryny
   (`node narzedzia/przenies-tresc-prawna.mjs`), włączenie `NEXUS_PORTAL_ZGODA_REGULAMINU=1`
   w konfiguracji produkcji i przedsionka.

## 3. Zmiany w projekcie

Kolumna „Czeka na” wskazuje decyzję właściciela (numeracja planu naprawy: D…, planu lejka: D… lejka)
albo wdrożenie w kodzie, bez którego zdanie nie byłoby prawdziwe.

| Nr | Zadanie | Dokument, miejsce | Zmiana | Czeka na |
|---|---|---|---|---|
| 1 | Z37 | regulamin § 4 ust. 1 | rejestracja wymaga akceptacji regulaminu; zapis wersji i daty | akceptacja brzmienia; włączenie przełącznika |
| 2 | Z37 | regulamin § 5 ust. 4 | akceptacja regulaminu w kasie płatności przed zapłatą | wdrożenie w kasie Stripe (tor płatności: `consent_collection`, `custom_text`), adres regulaminu w panelu Stripe dla trybu testowego i live (D17) |
| 3 | Z37 | regulamin § 5 ust. 6 | bez „albo rocznym” — tylko okres miesięczny | decyzja o planie rocznym (D17, S54 lejka) |
| 4 | Z37 | regulamin § 15 | numer i data wersji | data wejścia w życie |
| 5 | Z37 | polityka rozdz. 3, 4 i 8 | nowa kategoria „Akceptacja regulaminu”: dane, cel i podstawa (art. 6 ust. 1 lit. b i f), okres — do usunięcia konta | pytanie 3 z rozdz. 5 |

## 4. Brzmienia poza dokumentami (do akceptacji)

| Gdzie | Brzmienie projektu | Uwagi |
|---|---|---|
| Pole wyboru w rejestracji (`backend/nexus/portal/zgody.py`, `TRESC_AKCEPTACJI`) | „Akceptuję regulamin Danaco Nexus (wersja 1.3 z 28 września 2026).” — numer i data z bieżącej wersji | pod polem zdanie informacyjne: „Przeczytaj regulamin. Jak przetwarzamy dane, opisuje polityka prywatności.” z odsyłaczami; polityki się nie akceptuje, dlatego jest poza polem |
| Wejście bez rejestracji `/wyprobuj` | to samo pole przed założeniem konta próbnego (`rodzaj="konto-probne"`) | wdrożenie w torze kont próbnych (`/api/auth/gosc`, `WejscieGoscia.tsx`) |
| Kasa Stripe (`custom_text.terms_of_service_acceptance`) | „Akceptuję [regulamin Danaco Nexus](https://danaco-nexus.pl/portal/regulamin).” | tor płatności; wymaga adresu regulaminu w panelu Stripe |
| Przed kasą w aplikacji — żądanie rozpoczęcia świadczenia | „Chcę, żeby Danaco Nexus zaczął działać od razu, przed upływem 14 dni na odstąpienie od umowy. Wiem, że po pełnym wykonaniu usługi prawo odstąpienia wygaśnie, a jeśli odstąpię wcześniej, zapłacę za część usługi wykonaną do tej chwili.” | tor płatności (S29 lejka); brzmienie zależy od odpowiedzi na pytanie 1 z rozdz. 5 |

## 5. Pytania do prawnika

1. Który reżim odstąpienia stosuje się do Nexusa (usługa czy usługa cyfrowa w rozumieniu ustawy
   o prawach konsumenta), jakie brzmienie żądania rozpoczęcia świadczenia przed upływem terminu
   odstąpienia jest właściwe i czy przy odstąpieniu konsument płaci za część wykonaną (regulamin § 6)?
2. Czy funkcja odstąpienia w interfejsie („przycisk odstąpienia” z dyrektywy 2023/2673) ma powstać
   przed polską transpozycją, czy do tego czasu wystarcza oświadczenie e-mailem (§ 6)? (D17)
3. Czy zapis akceptacji regulaminu ma przetrwać usunięcie konta jako dowód zawarcia umowy
   (art. 6 ust. 1 lit. f RODO, okres przedawnienia roszczeń), czy znikać razem z kontem, jak dziś?
4. Czy uzupełnienie danych identyfikacyjnych usługodawcy (siedziba, KRS, NIP, REGON) w wersji 1.3
   bez zmiany numeru jest dopuszczalne jako uzupełnienie obowiązku informacyjnego (zrobione w Z36,
   do akceptacji przy scaleniu)?
