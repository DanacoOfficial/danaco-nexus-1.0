# Bramki faz — stan weryfikacji (2026-09-30)

Każdy wiersz: co bramka wymaga, czym to sprawdzono, wynik. „Otwarte” = brak dowodu, nie „nie działa”.

| Faza | Wymóg | Dowód | Stan |
|---|---|---|---|
| F4 Account | testy, pokrycie ≥ 95% | `pnpm test` 225/225, 98,8% linii / 95,4% gałęzi; E2E portalu 3/3 (w tym panel rodzica, axe) | spełnione |
| F6 Cloud | testy, pokrycie | 98,1% linii / 95,2% gałęzi | spełnione; E2E portalu w stosie F14 |
| F7 Copilot | testy, pokrycie | 98/98, 98,0% / 95,3% | spełnione (E2E portalu → F14, B-02) |
| F8 | build Linux x64 + uruchomienie | `linux-x64-testing` zbudowany, test dymny, pakiet `.deb`/`.tar.xz` | częściowo: wariant oficjalny `linux-x64` nie zbudowany na hoście |
| F8 | `browser_tests` Nexus | 15 testów, każdy osobno `[ OK ]` (pełny przebieg po ostatnich poprawkach) | spełnione |
| F8 | pakiet Linux | `.deb`/`.tar.xz` z `linux-x64-testing` (zasoby WebUI sprawdzane przez `package.sh`), `dpkg-deb -I/-c` | spełnione dla wariantu testowego |
| F8 | `interactive_ui_tests` Nexus | `NexusSidebarShortcutTest` 2/2 (Ctrl+Shift+. i polecenie) | spełnione |
| F8 | profile rodzinne end-to-end | Account (integracja) + `sync_integration_tests FamilyPrefsSyncTest` 2/2 | spełnione |
| F8 | MV3 + CWS | `RunsManifestV3ExtensionsFromWebStore` | spełnione |
| F8 | Nexus Updater | branding, CUP (łatka 080), serwer 21 testów; cel `updater` zbudowany, `updater_tests` 366/366 (izolowane `ISOLATED_OUTDIR`/`HOME`) | spełnione na Linux; aktualizacja end-to-end z serwerem — F14 |
| F8 | Windows/macOS | `args.gn`, joby CI | poza hostem (B-05, runnery CI) |
| F9 | widoki, axe, pl+en | WebUI 48 testów, axe dla stron; tłumaczenia z przeglądarki naprawione | spełnione dla widoków Nexus; upstream bez zmian |
| F10 | skany | Semgrep 0, gitleaks 0, osv 0 (po nadpisaniu esbuild), Trivy obrazów 0 High/Critical; ZAP portali 0 FAIL / 5 WARN | częściowo: CodeQL (tylko CI), ASVS L2 — `docs/security/asvs-l2.md` |
| F11 | start < 2 s, NTP < 300 ms | skrypt pomiarowy; wynik orientacyjny na `*-testing` 3,0 s / 350 ms | otwarte: wymaga `linux-x64` oficjalnego i Edge |
| F12 | CI, ochrona gałęzi, wydania | workflowy (actionlint), branch protection jako kod, release-please | spełnione lokalnie; nie uruchomione na GitHub |
| — | lint + typy we wszystkich projektach | ESLint/Prettier/`tsc`: Account, Cloud, Copilot, DS, WebUI, serwer aktualizacji — czyste (po poprawkach formatowania, konfiguracji lintu serwera i dwóch błędach typów WebUI) | spełnione |
| F13 | dokumentacja | runbook, pakowanie, wydajność, model zagrożeń, runnery | częściowo |
| F14 | E2E całości | `nexus-infra/e2e` przez bramę portali: rejestracja + e-mail, upload Cloud ze skanem ClamAV, odpowiedź modelu Ollama, axe — 1/1 | częściowo: kroki w przeglądarce (PKCE, Sync, panele, rodzina, aktualizacja) otwarte |
