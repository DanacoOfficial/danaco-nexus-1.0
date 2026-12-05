<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/agent-config/check/code.md -->
<!-- Responsibility:   Documents code.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Lista kontrolna bezpieczeństwa — profil `usluga`

Pliki: `<przebieg>/run-kod/ustawienia.json`; flagi: `tools/nexus/agent-config/check/code.flags.txt`; zmienne: `tools/nexus/agent-config/check/code.variables.txt`

| Pozycja | Punkt | Wynik | Do zrobienia | Źródło |
|---|---|---|---|---|
| tryb-omijania-zablokowany | tryb omijania zablokowany (disableBypassPermissionsMode) | OK |  | cc:permissions |
| jawny-tryb-uprawnien | jawny tryb uprawnień przy starcie, nie bypass/auto | OK |  | cc:permission-modes |
| tryb-auto | tryb auto wyłączony lub świadomie skonfigurowany | OK |  | cc:auto-mode-config |
| brak-szerokich-zgod | brak szerokich zgód (Bash, Bash(*), interpretery z *) | OK |  | cc:permissions |
| odczyt-sekretow-zablokowany | odczyt sekretów zablokowany (Read(./.env*), sekrety, klucze) | OK |  | cc:permissions |
| sudo-zablokowane | sudo zablokowane | OK |  | cc:permissions |
| ostrzezenie-trybu-niebezpiecznego | skipDangerousModePermissionPrompt nie jest włączony | OK |  | cc:settings-reference |
| katalogi-dodatkowe | additionalDirectories bez katalogu głównego i domowego | OK |  | cc:permissions |
| regula-edit-i-write | goła reguła Edit nie udaje pokrycia Write | OK |  | próba wtyczki |
| ograniczenie-sieci | ograniczenie sieci (piaskownica z listą domen albo zakazy curl/wget + WebFetch) | BRAK | sandbox.enabled + network.allowedDomains (reguły Bash nie są granicą sieci) | cc:sandboxing |
| piaskownica-bez-cichej-degradacji | piaskownica nie degraduje się po cichu (failIfUnavailable) | OK |  | cc:sandboxing |
| brak-ucieczki-z-piaskownicy | brak ucieczki z piaskownicy na prośbę modelu | OK |  | cc:sandboxing |
| poswiadczenia-poza-podprocesami | poświadczenia poza zasięgiem podprocesów (SCRUB lub sandbox.credentials) | BRAK | CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1 (wymusza tryb default!) lub sandbox.credentials deny/mask | cc:env-vars |
| sekrety-w-env-ustawien | brak sekretów jawnym tekstem w env ustawień | OK |  | cc:settings-reference#env |
| hooki-http-dozwolone-adresy | hooki http tylko na dozwolone adresy (allowedHttpHookUrls) | OK |  | cc:hooks |
| mcp-tylko-jawna-konfiguracja | MCP tylko z jawnej konfiguracji (--strict-mcp-config) | OK |  | cc:mcp |
| mcp-bez-automatycznej-zgody | brak automatycznej zgody na serwery projektu | OK |  | cc:mcp |
| izolacja-od-plikow-konfiguracji | izolacja od plików konfiguracji maszyny/repozytorium (--setting-sources "" lub --bare) | OK |  | cc:headless |
| polecenia-ukosnika | klient nie steruje sesją poleceniami / (--disable-slash-commands) | BRAK | --disable-slash-commands | analiza CLI Nexusa |
| publikacja-i-zdalny-dostep | publikacja i zdalny dostęp wyłączone (artefakty, Remote Control, wiadomości między sesjami) | OK |  | cc:settings-reference |
| konektory-claude-ai | konektory i synchronizacja z claude.ai wyłączone | OK |  | cc:settings-reference |
| katalog-na-dzierzawce | osobny katalog konfiguracji i projektu na dzierżawcę | OK |  | cc:sessions |
| pamiec-automatyczna | pamięć automatyczna wyłączona | OK |  | cc:memory |
| przypieta-wersja-cli | przypięta wersja CLI (bez automatycznych aktualizacji) | OK |  | cc:setup |
| retencja-transkryptow | retencja transkryptów ustawiona | OK |  | cc:settings-reference |
| limit-tur-i-budzetu | limit tur lub budżetu przebiegu | OK |  | cc:headless |
| kontrola-modeli-i-effortu | kontrola modeli (availableModels lub deny Agent(model:*)) i sufit effortu | OK |  | cc:model-config |
| telemetria-bez-tresci | telemetria bez treści rozmów | OK |  | cc:monitoring-usage |

Równoważniki Nexusa (sprawdzone maszynowo w tools/nexus/agent-config/check.py): ograniczenie-sieci — sieć procesu CLI i poleceń wyłącznie przez proxy Nexusa (piaskownica bez sieci hosta, agent/proxy_network.py); piaskownica CLI nie startuje w piaskownicy Nexusa (próba uruchomienia CLI w piaskownicy Nexusa); poswiadczenia-poza-podprocesami — token konta trafia do CLI deskryptorem opróżnianym przy starcie (token_potokiem), zmiennej w środowisku nie ma; czyszczenie środowiska zmienną SCRUB odrzucone (próba: wymusza tryb default, zaślepki w projekcie); polecenia-ukosnika — lista poleceń „/” w runnerze (agent/commands.py): /config, /model, /effort… nie trafiają do CLI; --disable-slash-commands odrzucone decyzją właściciela 2026-10-02 (wyłącza też skille)

Wynik: 28/28.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
