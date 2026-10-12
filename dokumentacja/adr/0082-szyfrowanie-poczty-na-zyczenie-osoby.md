# ADR-0082: Szyfrowanie poczty w spoczynku kluczem osoby (opcja Stalwarta)

- Status: przyjęta
- Data: 2026-10-11
- Uzupełnia: ADR-0011
- Dotyczy: `serwer/packages/stalwart-plan` (`Email.encryptAtRest`, pole `encryptionAtRest`), `serwer/stalwart/environments/host-production.json`

## Kontekst

ADR-0011 przewiduje dwie warstwy: szyfrowanie dysków (LUKS lub dostawca) oraz opcjonalne `encryptionAtRest` Stalwarta per konto. Szyfrowanie dysku jest decyzją otwartą
właściciela (rozdz. 3.3 planu); kopii zapasowych nie ma (ADR-0034).

## Rozważone warianty

| Kryterium | Szyfrowanie dysków | Opcja Stalwarta (klucz publiczny osoby) | Brak szyfrowania |
|---|---|---|---|
| Chroni przed odczytem nośnika | tak | tak (tylko wiadomości osób, które włączyły) | nie |
| Chroni przed administratorem serwera | nie | tak, dla wiadomości zaszyfrowanych | nie |
| Wyszukiwanie po stronie serwera | tak | nie dla zaszyfrowanych wiadomości | tak |
| Zależność od decyzji właściciela | tak (otwarta) | nie | nie dotyczy |

## Decyzja

Plan serwera ustawia `Email.encryptAtRest: true` (pole `encryptionAtRest`, w kontenerze `ENCRYPTION_AT_REST`, domyślnie włączone): osoba może zapisać klucz publiczny OpenPGP lub
S/MIME i wtedy jej nowe wiadomości są szyfrowane w spoczynku. Ustawienie samo niczego nie szyfruje; bez klucza osoby poczta leży jak dotąd. Szyfrowanie dysków pozostaje
poza tym ADR-em.

## Konsekwencje

- Dokumentacja nie twierdzi, że magazyn poczty jest szyfrowany; opis ADR-0011 rozdziela opcję osoby od LUKS.
- Wiadomości zaszyfrowanych kluczem osoby serwer nie przeszuka; wyszukiwanie dla nich działa w kliencie (ADR-0011).
- Interfejs wyboru klucza należy do zakresu klientów.
- Nazwa pola `Email.encryptAtRest` nie została potwierdzona na serwerze (`dokumentacja/blokady.md`).
