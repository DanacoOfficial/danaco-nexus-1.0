# ADR-0037: Edycja pliku przez link udostępnienia (CL-04)

- Status: wycofana 2026-10-01 (ADR-0043: pliki edytuje się bezpośrednio w chmurze Nexusa; bez osobnej ścieżki edycji przez link)
- Data: 2026-09-30

## Kontekst
Wymaganie CL-04 obejmuje udostępnianie linkiem z prawem edycji; Cloud miał tylko `view`
i `download`. Anonimowy odbiorca nie ma tokenu z planem, a limity (rozmiar pliku, liczba wersji,
przydział) wynikają z planu właściciela (ADR-0015 — plan z tokenu dostępu).

## Decyzja
- Nowe uprawnienie `edit`, tylko dla pliku (folder → 422 `not_a_file`).
- Link zapamiętuje plan właściciela z chwili utworzenia (`shares.owner_plan`); podmiana liczy się do
  przydziału właściciela i podlega limitom tego planu.
- `PUT /v1/public/shares/{token}/files/{fileId}/content` z ciałem `application/octet-stream`
  (limit jak fragment tus) tworzy nową wersję przez ten sam tor co wysyłka tus (szyfrowanie,
  skan ClamAV, limit wersji); link z hasłem wymaga `X-Share-Grant`; limit 30 żądań / 5 min.
- Portal: opcja „Wyświetlać, pobierać i podmieniać” dla pliku, na stronie linku przycisk
  „Wyślij nową wersję”.

## Konsekwencje
- Zmiana planu właściciela nie zmienia limitów istniejących linków — nowy link odświeża plan.
- Wersje utworzone przez link są widoczne w historii wersji właściciela i można je przywrócić.
- Pliki większe niż limit fragmentu wymagają wysyłki przez właściciela (tus).
