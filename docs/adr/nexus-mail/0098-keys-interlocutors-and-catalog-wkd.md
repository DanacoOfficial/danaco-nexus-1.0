<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0098-keys-interlocutors-and-catalog-wkd.md -->
<!-- Responsibility:   Documents 0098-keys-interlocutors-and-catalog-wkd.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0098: Klucze rozmówców — Autocrypt, WKD i publikacja własnego klucza w katalogu serwera

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/client-core/src/crypto/{directory,keyring}.ts`, `aplikacja/apps/desktop/src-tauri/src/directory.rs`, `aplikacja/apps/web/src/server/control-plane.ts`
- Powiązane: ADR-0011, ADR-0078 (katalog kluczy w płaszczyźnie sterowania), ADR-0096

## Kontekst

Aby zaszyfrować wiadomość, trzeba znać klucz publiczny adresata. Serwer wystawia katalog WKD pod
`openpgpkey.<domena>` i trasę `/v1/me/openpgp-keys/{adres}` (GET/PUT/DELETE) do publikacji kluczy własnych adresów.

## Decyzja

1. **Źródła kluczy rozmówców**, w tej kolejności: pęk kluczy rozmówców w aplikacji (ręczny import klucza lub
   certyfikatu S/MIME), nagłówek `Autocrypt` odebranej wiadomości (tylko od nadawcy o tym samym adresie), katalog WKD
   domeny adresata (metoda advanced, potem direct). Znaleziony klucz jest zapamiętywany ze źródłem
   (`autocrypt`, `directory`, `imported`, `message`) i znacznikiem „odcisk potwierdzony”.
2. Klucz o innym odcisku jest dopisywany obok poprzedniego, nie zastępuje go. Do szyfrowania służy klucz z
   potwierdzonym odciskiem, a gdy żaden nie jest potwierdzony, ostatnio widziany; odświeżenie znanego klucza
   zachowuje jego potwierdzenie i źródło „zaimportowany”.
3. **WKD w przeglądarce**: strona webmaila ma `connect-src 'self'`, więc nie łączy się z cudzymi hostami. Plik z
   katalogu pobiera serwer webmaila (`/api/key-directory?url=…`, tylko dla zalogowanej osoby): wyłącznie `https`, ścieżka
   `/.well-known/openpgpkey/`, nigdy adres z sieci prywatnej (także po przekierowaniach), do 256 KB. Dzięki temu
   katalog domeny adresata nie musi odpowiadać z CORS.
4. **WKD na desktopie**: pobiera powłoka (`directory_key`), bo uprawnienie `http` widoku jest ograniczone do wskazanych
   hostów. Komenda przyjmuje wyłącznie adresy `https` na ścieżce `/.well-known/openpgpkey/`, nie łączy się z adresami
   prywatnymi i lokalnymi (ten sam filtr co proxy obrazów), przyjmuje odpowiedź do 256 KB i oddaje bajty.
5. **Publikacja** własnego klucza: `KeyDirectoryClient` wywołuje `/v1/me/openpgp-keys/{adres}` z tokenem Home
   (desktop, telefon). Web idzie przez BFF: trasa `openpgp-keys/{adres}` jest dopisana do listy dozwolonych tras
   `proxyControlPlane` (GET, PUT, DELETE), wymaga nagłówka tego samego pochodzenia przy zmianach i nie wystawia tokenu
   przeglądarce.
6. Publikacja dotyczy tylko OpenPGP. S/MIME nie ma katalogu w tej wersji: certyfikat rozmówcy importuje się ręcznie
   albo przejmuje z podpisanej przez niego wiadomości (źródło „z podpisu wiadomości”).

## Skutki

- Adres bez klucza blokuje szyfrowanie do niego i jest wymieniony w błędzie; wiadomość można wysłać bez szyfrowania.
- Publikacja w WKD ujawnia, że adres używa OpenPGP; ekran mówi to przy przycisku publikacji.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
