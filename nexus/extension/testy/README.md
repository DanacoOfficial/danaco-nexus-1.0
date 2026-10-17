# Testy rozszerzenia

## Cel

Testy jednostkowe Vitest rozszerzenia.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `deploy/wydania`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `ekstraktor.test.ts` | test wyciągania treści strony | zespół (git) | tak |
| `opinie.test.ts` | test zbierania opinii | zespół (git) | tak |
| `panel.test.ts` | test panelu | zespół (git) | tak |
| `przybornik.test.ts` | Przybornik zaznaczenia: pojawia się przy zaznaczeniu, wykonuje skrót, oddaje wynik | zespół (git) | tak |
| `wstawianie.test.ts` | test wstawiania tekstu | zespół (git) | tak |
| `zakres.test.ts` | Zakres dostępu do stron: co dodatek wolno czytać i kiedy | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
