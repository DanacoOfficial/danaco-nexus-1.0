# ADR-0075: Własny klucz zasad Windows `Software\Policies\Danaco\NexusOne`

- Status: zaakceptowana (decyzja właściciela z 12.10.2026, pozycja 52 rejestru); łatka i szablony napisane, **niepotwierdzone budową**
- Data: 2026-10-12
- Powiązane: ADR-0061 (szablony zasad), ADR-0059, ADR-0073

## Kontekst
Przeglądarka bez marki Google czyta zasady komputera z `HKLM\Software\Policies\Chromium` (stała `kRegistryChromePolicyKey`
generowana przez `components/policy/tools/generate_policy_source.py`). Ten klucz dzielą wszystkie przeglądarki zbudowane z
Chromium bez marki Google, więc zasady jednej wpływały na Nexus One i odwrotnie, a szablony ADMX kolidowały z cudzymi.

## Decyzja
- Łatka `090-profiles` zmienia w `generate_policy_source.py` wartość `CHROMIUM_POLICY_KEY` na
  `SOFTWARE\\Policies\\Danaco\\NexusOne`; z niej powstaje `kRegistryChromePolicyKey` (zasady wymuszone i zalecane
  `\Recommended`), a plik jest w obszarze 090 w `patches/areas.txt`.
- `scripts/generate-policy-templates.py` zapisuje ADMX/ADML i `.reg` do nowego klucza; te same testy pilnują klucza.
- Zasady updatera są osobno w `Software\Policies\Danaco\Update` (ADR-0076), czyli w tej samej gałęzi `Danaco`.
- **Migracja:** wartości ze starego klucza nie są czytane po aktualizacji do wersji z tą zmianą. Administratorzy ustawiają
  zasady ponownie z nowych szablonów albo kopiują wartości poleceniem z `przegladarka/docs/wdrozenie-firmowe.md`
  (sekcja „Migracja z klucza Software\Policies\Chromium”). macOS (`app.nexus-one.NexusOne`) i Linux
  (`/etc/nexus-one/policies`) bez zmian.

## Konsekwencje
- Nie sprawdzono budowy ani odczytu na Windowsie: po zbudowaniu `nexus://policy` musi pokazać zasady ustawione w nowym
  kluczu i nie pokazywać zasad z `Software\Policies\Chromium`. Nie sprawdzono też, czy inne miejsca Chromium (poza
  `kRegistryChromePolicyKey`) czytają literał klucza `Chromium`; wykaże to budowa i przegląd drzewa 156.
- Wersje Nexus One sprzed tej zmiany czytały stary klucz: komputer z mieszanymi wersjami wymaga obu kluczy do czasu pełnej
  aktualizacji.
