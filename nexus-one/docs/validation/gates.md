# Bramki faz — stan weryfikacji (2026-09-30)

Każdy wiersz: co bramka wymaga, czym to sprawdzono, wynik. „Otwarte” = brak dowodu, nie „nie działa”.

| Faza | Wymóg | Dowód | Stan |
|---|---|---|---|
| F4 Account | testy, pokrycie ≥ 95% | `pnpm test` (30.09, po poprawce powrotu logowania przeglądarki) 98,81% linii / 95,6% gałęzi; E2E portalu 3/3 (w tym panel rodzica, axe) | spełnione |
| F5 Sync | serwer + współpraca z przeglądarką | testy protokołu (dwa klienty); 30.09 E2E z prawdziwym Chromium wykrył 422 na każdym żądaniu (gzip ciał) — poprawione | spełnione: `browser.spec.ts` — zalogowana przeglądarka `linux-x64-testing` synchronizuje dane z Nexus Sync, widoczne w portalu (`/privacy`); dwa profile przeglądarki — nie sprawdzone |
| F6 Cloud | testy, pokrycie | 52 testy, 98,16% linii / 95,4% gałęzi (30.09) | spełnione; E2E portalu w stosie F14 |
| F7 Copilot | testy, pokrycie | 97,99% / 95,34% (30.09, po poprawce ReDoS) | spełnione (E2E portalu → F14, B-02) |
| F8 | build Linux x64 + uruchomienie | `linux-x64-testing` zbudowany, test dymny, pakiet `.deb`/`.tar.xz` | częściowo: wariant oficjalny `linux-x64` nie zbudowany na hoście |
| F8 | `browser_tests` Nexus | 18/18 (30.09, w tym `AppMenuOpensNexusSettings`, `PasswordLeakCheckIsOffByDefault`, `OnlyServicePanelsMayUseTheNetwork`), `nexus_unittests` z testami przełączników adresów i adresu autoryzacji | spełnione |
| F8 | pakiet Linux | `.deb`/`.tar.xz` z `linux-x64-testing` (zasoby WebUI sprawdzane przez `package.sh`), `dpkg-deb -I/-c` | spełnione dla wariantu testowego |
| F8 | `interactive_ui_tests` Nexus | `NexusSidebarShortcutTest` 2/2 (Ctrl+Shift+. i polecenie) | spełnione |
| F8 | profile rodzinne end-to-end | Account (integracja) + `sync_integration_tests FamilyPrefsSyncTest` 2/2 | spełnione |
| F8 | MV3 + CWS | `RunsManifestV3ExtensionsFromWebStore` | spełnione |
| F8 | Nexus Updater | branding, CUP (łatka 080), serwer 21 testów; cel `updater` zbudowany, `updater_tests` 366/366 (izolowane `ISOLATED_OUTDIR`/`HOME`) | spełnione na Linux; aktualizacja end-to-end z serwerem — F14 |
| F8 | Windows x64 | budowa krzyżowa na hoście (ADR-0039), uruchomienie w `maszyna-windows` | w toku: `out/win-x64` w budowie |
| F8 | macOS | `args.gn` | otwarte: Chromium nie ma oficjalnej budowy macOS z Linuksa — sposób do ustalenia (ADR-0040), B-05 |
| F8 | Android | — | otwarte: zakres rdzeń + usługi (ADR-0040) |
| F9 | widoki, axe, pl+en, wygląd (stan 1.10: nowa karta, powitanie, ustawienia wg ADR-0042; zrzuty z Windows) | WebUI 53 testy; 1.10 wykryto, że komponenty DS nigdy nie były rejestrowane (testy DOM tego nie widziały) — poprawione; nowa karta wg ADR-0042 | otwarte: bramka wymaga zrzutu ekranu zbudowanych zasobów w przeglądarce; widoki poza nową kartą nie mają jeszcze projektu wizualnego |
| F10 | skany | Semgrep (30.09, reguły `p/default` z GCM, akcjami i pnpm): 3 poprawki (pełny tag GCM, akcje przypięte do SHA, polityki pnpm ADR-0036), nginx — fałszywe alarmy; gitleaks 0, osv 0 (po nadpisaniu esbuild), Trivy obrazów 0 High/Critical; ZAP portali 0 FAIL / 5 WARN; CodeQL lokalnie (Account/Cloud/Copilot): 1 poprawka (ReDoS), reszta fałszywe alarmy z uzasadnieniem | częściowo: CodeQL dla C++ nakładki przeglądarki nie uruchomiony (wymaga budowy pod ekstraktorem; zastępczo Semgrep `p/c` + `p/default` na `browser/`, `services/`, `app/` — 0 znalezisk, reguły C obejmują tylko 17 plików), ASVS L2 — `docs/security/asvs-l2.md` |
| F11 | start < 2 s, NTP < 300 ms | skrypt pomiarowy; wynik orientacyjny na `*-testing` 3,0 s / 350 ms | otwarte: wymaga `linux-x64` oficjalnego i Edge |
| F12 | CI, ochrona gałęzi, wydania | workflowy (actionlint), branch protection jako kod (wymagane checki zgodne z nazwami jobów, także `codeql`), release-please | spełnione lokalnie; nie uruchomione na GitHub |
| — | lint + typy we wszystkich projektach | ESLint/Prettier/`tsc`: Account, Cloud, Copilot, DS, WebUI, serwer aktualizacji — czyste (po poprawkach formatowania, konfiguracji lintu serwera i dwóch błędach typów WebUI) | spełnione |
| F13 | dokumentacja | runbook, wdrożenie (`nexus-infra/docs/deployment.md`), UX (`docs/architecture/ux.md`), TAD i kontrakty API zgodne z kodem, pakowanie, wydajność, model zagrożeń, runnery | częściowo: wykonane od zera z czystych klonów (`logs/fresh`): DS (install → build → lint → typecheck → test; wykryty i poprawiony placeholder `allowBuilds`), WebUI przeglądarki (wymaga sąsiednich DS/Account/Copilot — dopisane w README), serwer aktualizacji, nexus-account (build, lint, `pnpm test` z Testcontainers: 98,85% / 95,68%), nexus-cloud (98,16% / 95,23%), nexus-copilot (97,99% / 95,34%; wykryta wymagana kolejność: service-kit zbudowany przed instalacją — dopisane w README); Chromium od `sync.sh` nie powtórzone od zera |
| F14 | E2E całości | `nexus-infra/e2e` przez bramę portali: rejestracja + e-mail, upload Cloud ze skanem ClamAV, odpowiedź modelu Ollama, axe, link z prawem edycji (gość wysyła nową wersję, ADR-0037); całość 5/5 (30.09, po ponowieniu panelu asystenta przy obciążonym hoście) | częściowo: przeglądarka — logowanie PKCE przez portal, Sync do Nexus Sync i pytanie z panelu asystenta przechodzą (`browser.spec.ts`); panel Cloud w przeglądarce — bez E2E do czasu skrótów ADR-0038 (lista i przesyłanie przez portal w `stack.spec.ts`); filtr rodzinny z przeglądarką dziecka — przechodzi; aktualizacja przeglądarki z serwera — otwarte |
