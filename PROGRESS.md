# Postęp

Ostatnia aktualizacja: 2026-10-01 (przedpołudnie).

| Faza | Stan | Bramka | Uwagi |
|---|---|---|---|
| F0 Środowisko | ukończona | `docs/research/environment.md` | Chromium 154.0.8037.57 przypięty |
| F1 Research Chromium | ukończona | `python3 tools/check-chromium-paths.py` — 119/119 ścieżek istnieje w drzewie 154.0.8037.57 | 10 dokumentów w `docs/research/` |
| F2 Architektura | ukończona | `python3 tools/check-mermaid.py docs/architecture/*.md` (18/18) | PRD, C4, sekwencje, model danych, kontrakty, ADR 0001–0018 |
| F3 Design System | ukończona (nexus-design-system `5df6929`) | `pnpm test` 122/122, pokrycie 99,0%/96,9%; `pnpm test:visual` 160/160 (parytet Lit=React, axe) | 4 motywy, ruch, 18 komponentów; logotyp przeprojektowany w rodzinie Danaco Nexus (ADR-0020, kierunek „Brama”, geometria w `packages/brand/src/draw.ts`) + 119 assetów; nakładka `nexus-one-browser` `47c64df` |
| F4 Account | ukończona (nexus-account `48e2a1c`) | `pnpm test` 205/205 (unit, integracja Testcontainers, portal w Chromium), pokrycie 98,8% linii / 96,1% gałęzi; `pnpm test:e2e` 2/2 (rejestracja → e-mail → logowanie → TOTP → logowanie z MFA, axe bez serious/critical); `apps/api/openapi.json` generowany i sprawdzany testem kontraktu | API + portal React; poprawka bezpieczeństwa: asercja passkey w MFA związana z kontem wyzwania |
| F5 Sync | serwer ukończony (nexus-account `62282ce`); test z dwiema przeglądarkami → F8 | `pnpm test` 216/216, pokrycie gałęzi 95,5%; `sync.test.ts`: dwa klienty protokołu synchronizują zakładki i hasła, baza zawiera wyłącznie szyfrogram haseł | ADR-0021; `docs/sync.md`; punkt wejścia `sync-main.ts` |
| F6 Cloud | API i portal ukończone (nexus-cloud `54e416a`); E2E portalu Cloud → F14 | `pnpm test` 51/51 (unit, integracja z PostgreSQL/Valkey/MinIO/ClamAV, portal w Chromium), pokrycie 98,2% linii / 95,2% gałęzi; `openapi.json` sprawdzany testem kontraktu | ADR-0023, ADR-0024; `docs/uploads.md` |
| F7 Copilot | API, adaptery i portal ukończone (nexus-copilot `4febb83`); E2E portalu → F14; sidebar przeglądarki → F9 | `pnpm test` 98/98 (adaptery na nagraniach, integracja z PostgreSQL/Valkey/prawdziwą Ollamą `qwen2.5:0.5b`, portal w Chromium), pokrycie 98,0% linii / 95,3% gałęzi; `openapi.json` ze schematem `text/event-stream` sprawdzany testem | ADR-0025; `docs/streaming.md`; BLOCKERS B-02 (klucze AI — strumienie 4 dostawców z dokumentacji, nie nagrane) |
| F8 Rdzeń przeglądarki | w toku (nexus-one-browser) | zrobione: branding „Nexus One” + podmiana nazwy w tekstach, `nexus://` (omnibox, wiersz poleceń, wyświetlanie), wbudowana konfiguracja Gaia/Sync na Nexus, domyślne ustawienia bez usług Google (GCM, Safe Browsing, tłumaczenie, DuckDuckGo) — test dymny `pnpm -C webui smoke` zaliczony; `nexus_unittests` (URL, Gaia, kolekcje, most WebUI, logowanie PKCE, mikser kolorów); WebUI sidebaru (Lit, 25 testów, axe); w budowie: sidebar (4 moduły, `Ctrl+Shift+.`), logowanie kontem Nexus, motywy z tokenów DS + pref wariantu ciemnego (wybór w panelu Kolekcji, sekcja „Motyw ciemny”) (`nexus.theme.dark_variant`, most `get/setDarkVariant`), synchronizacja kolekcji przez PREFERENCES (ADR-0027), Workspaces (`nexus.workspaces`, zapis kart okna, otwarcie w nowym oknie, sekcja w panelu Kolekcji, sync jak kolekcje), `browser_tests`/`interactive_ui_tests` `Nexus*` | ADR-0026; klient updatera: `chrome/updater/branding.gni` (łatka 080) — tożsamość Nexus One Updater, nowe appid, `update_check_url`/crash/log na `update.nexus-one.app` (serwer Omaha w F11 musi obsłużyć `/service/update2/json`, `/cr/report`, `/log/` i podpisywać CUP; łatka `components/update_client/request_sender.cc` podmieni klucze CUP Google na klucz Nexus — `docs/research/update-server-notes.md`); serwer `infrastruktura/update-server` (Omaha 4 + CUP, intake crash/log, Dockerfile) — 21 testów, 100% linii; obraz uruchomiony: `/healthz` ok; Trivy/Semgrep/gitleaks bez znalezisk (npm z obrazu bazowego usunięty); Dockerfile Account/Cloud/Copilot (kontekst = obszar roboczy, `/.dockerignore`), `infrastruktura/compose/compose.yaml` (Postgres z bazą na usługę, Valkey, MinIO, ClamAV, Ollama, Mailpit, migracje jednorazowe, API, Sync, serwer aktualizacji; sekrety dev z `gen-dev-env.sh`) — obrazy Account/Cloud/Copilot zbudowane; cały stos `docker compose` działa: migracje Account/Cloud/Assistant przechodzą, Account API, Sync, Cloud API, Assistant API — `/health/live` 200, serwer aktualizacji `/healthz` 200; `nexus_unittests` 48/48; Historia w sidebarze: upstream `kByDateHistoryInSidePanel` w przypiętej wersji jest niedokończona (awaria w `HistorySidePanelCoordinator::CreateHistoryWebView`), więc powstał własny moduł Historii Nexus (`nexus-history.top-chrome`, most `queryHistory`/`deleteHistoryUrl` na `HistoryService`, wyszukiwanie, grupowanie po dniach); skrót `Ctrl+Shift+.` przełącza sidebar przez polecenie panelu asystenta (osobne `IDC_TOGGLE_NEXUS_SIDEBAR` usunięte — Chromium go nie rejestrował); `browser_tests Nexus*`: pierwszy przebieg 3/9, po poprawkach 4/10 (filtr rodzinny przechodzi; 6 testów paneli sidebara padało: skrypty stron pod `../<strona>/…` nie były zarejestrowane w źródle danych i uchwyt `showUI` trzymał wiszący wskaźnik do kontrolera — poprawione); wcześniej — panele WebUI nie wysyłały `showUI`, poprawione (+ `webui/dist` musi być przebudowany przed ninja, reguła DNS w setupie testu, panel Historii włączony), ponowny przebieg w `logs/nexus-browser-tests.log`, odpowiedź z `X-Cup-Server-Proof` (`logs/update-server-smoke.log`); łatka CUP klienta: klucz Nexus dla hosta serwera aktualizacji, upstream dla CWS; profile (ADR-0028): `nexus.profile.kind`, filtr rodzinny `FamilyNavigationThrottle` (łatka 090) + test przeglądarkowy; zostaje: polityki/SSO profilu biznesowego, panel rodzica w Account, budowa i test updatera, MV3+CWS, pakowanie; nexus-account `pnpm test` (przez `sg docker`) 218/218, 98,9% linii / 95,5% gałęzi; passkeys: serwer Sync przyjmuje `WEBAUTHN_CREDENTIAL` (895275) tylko zaszyfrowane (typ wrażliwy, test jednostkowy) — test end-to-end passkeys z przeglądarką w F14 |
| F9 WebUI | ponownie otwarta (1.10) | zrzut ekranu zbudowanych zasobów | komponenty DS nie były rejestrowane; nowa karta wg ADR-0042 w toku |
| F10 Bezpieczeństwo | częściowo | skany bez High/Critical | brak CodeQL C++, ASVS L2 w toku |
| F11 Wydajność | otwarte | pomiar na `out/linux-x64` (zbudowany 30.09 15:49) | |
| F12 CI/CD | spełnione lokalnie | actionlint, ochrona gałęzi jako kod | nie uruchomione na GitHub |
| F13 Dokumentacja | częściowo | instrukcje usług od zera | PRD/TAD/UX o F8–F9, Chromium od zera |
| F14 Walidacja | częściowo | `infrastruktura/e2e` 5/5 | obowiązkowo: E2E portalu Cloud + E2E portalu asystenta (odsunięte z F6/F7) |

## Bramki pozostałych faz (ze zlecenia, streszczenie)
- F8: Linux x64 zbudowany i uruchomiony; zaliczone `browser_tests`/`interactive_ui_tests` dla kodu Nexus; pozostałe platformy — joby CI albo wpis w BLOCKERS. Zakres: branding, `nexus://`, UA Chromium, „O programie”; profile prywatne/biznesowe (polityki, SSO)/rodzinne (ochrona rodzicielska, filtrowanie); sidebar (Copilot, Zakładki, Historia, Kolekcje, Notatki, Cloud; szerokość, przypinanie, skróty); Workspaces z synchronizacją; MV3 + CWS per profil; hasła z sync i passkeys; klient Nexus Updater; `args.gn` Win x64/ARM64, Linux x64, macOS x64/arm64 z `is_official_build=true`. Z F5: endpoint sync na Nexus i logowanie kontem Nexus w UI przeglądarki. Z F6: panel Cloud w sidebarze, zapis pobrań do Cloud, backup profilu. Z F7: podsumowanie strony (ekstrakcja w przeglądarce, Mojo do panelu), notatki do Kolekcji.
- F9: 15 widoków WebUI (Start, New Tab, Home, Settings, Profile, Accounts, Copilot, Cloud, Downloads, Passwords, History, Bookmarks, Collections, Extensions, Workspaces); motywy, klawiatura, ARIA, stany pusty/ładowanie/błąd, pl+en przez GRIT; testy UI + axe bez serious/critical.
- F10: STRIDE, CSP nonce, nagłówki, TLS 1.3, SAST (CodeQL, Semgrep), SCA (osv-scanner, npm audit), Trivy, gitleaks, ZAP; ASVS 5.0 L2; zero High/Critical.
- F11: zimny start < 2 s, nowa karta < 300 ms, RAM vs Edge; ≥10 powtórzeń, mediana i p95; bez Edge na hoście → skrypt + BLOCKERS.
- F12: Actions dla repo, self-hosted runnery (`infrastruktura/docs/ci-runners.md`), branch protection jako kod, release-please, pipeline wydań; `actionlint` + lokalny przebieg backendu (`act`).
- F13: PRD, TAD, Security Architecture, API docs, UX, Deployment, Runbook, instrukcje budowy; każda instrukcja wykonana od zera.
- F14: `docker compose up`, testy wszystkich repo, build Linux, E2E rejestracja → MFA → sync → upload Cloud → zapytanie do Copilota z panelu przeglądarki; E2E portali Cloud i asystenta; sprzątanie artefaktów.

## Stan 30.09 rano
- Strona nowej karty Nexus (ADR-0030): `chrome://nexus-newtab` (`NexusNewTabUI`), przekierowanie `chrome://newtab` w `NewTabURLDetails::ForProfile` (`search.cc`, łatka 040; pasek adresu zostaje `chrome://newtab/` jak upstream); commit nexus-one-browser `772cd2d`. Do sprawdzenia na żywo: `search::IsNTPURL` nie rozpoznaje strony Nexus (zachowanie omniboxa na nowej karcie).
- F9: strona powitalna `chrome://nexus-welcome` (ADR-0031, pierwsze uruchomienie), ustawienia `chrome://nexus-settings`, „Zapisz w Cloud” dla pobrań w panelu Cloud (ADR-0032, most `listDownloads`/`readDownload`); plan i stan widoków: `docs/architecture/f9-webui-plan.md`.
- F8: pakowanie Linux (`scripts/package.sh` → `.tar.xz` + `.deb`, `docs/packaging.md`; próbny pakiet z `linux-x64-testing` zbudowany i sprawdzony `dpkg-deb`; pierwszy pakiet miał nieaktualne zasoby WebUI; przepakowany 09:31 po przebudowie `chrome`, `package.sh` sprawdza teraz świeżość zasobów), kopia zapasowa danych Nexus profilu do Cloud (ADR-0032), panel rodzica w Nexus Account (ADR-0033: kod zaproszenia, filtr w `family_filters` zapisywany przez serwer jako PREFERENCES w Sync dziecka, odtwarzany po resecie; hash tagu zgodny z Chromium — test po obu stronach; sekcja „Rodzina” w portalu).
- Nexus Updater: cel `updater` zbudowany na `linux-x64-testing`, `updater_tests` 366/366 (z `ISOLATED_OUTDIR` i `HOME` w `logs/`, bo testy markowanego updatera instalują się w systemie).
- ROZWIĄZANE: `interactive_ui_tests NexusSidebarShortcutTest` 2/2 (skrót i polecenie) — test nie wyłączał opóźnień panelu (`SetNoDelaysForTesting`), a przełącznik zamykał panel jeszcze ładujący stronę (poprawione: zamyka tylko widoczny). Wcześniejszy opis: pada — polecenie `IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL` jest włączone i otwiera panel wywołane wprost (`browser_tests`), ale zdarzenie klawiatury Ctrl+Shift+. pod xvfb nie otwiera panelu; do zbadania, czy akcelerator z Shift+kropka jest dopasowywany na Linux, czy polecenie wykonuje się dwa razy (`ToggleNexusSidebar` zamyka panel, jeśli ma już bieżący wpis — dwa wywołania z rzędu dałyby otwarcie i natychmiastowe zamknięcie); log `logs/iut-nexus.log`.
- Rodzina end-to-end po stronie przeglądarki: `sync_integration_tests *FamilyPrefsSyncTest*` 2/2 (tryb pełnego Sync i samego logowania, bez flag) — prefy w postaci pisanej przez serwer ustawiają profil rodzinny i blokują host. Poprawki po przeglądzie: CONFLICT nadaje nową wersję, akceptacja zaproszenia odrzucana przy haśle Sync.
- Naprawiony błąd portali (wykryty testem całego stosu przez bramę `:8443`): produkcyjne paczki portali Account/Cloud/asystenta zawierały drugą kopię Reacta (źródła Design Systemu z innego repozytorium) — strony wywracały się na pierwszym hooku; testy jednostkowe i E2E na serwerze deweloperskim tego nie widziały. `resolve.dedupe` w Vite. Brama portali dostała nagłówki CSP/XFO/nosniff/Permissions-Policy/COOP/CORP po skanie ZAP (0 FAIL, 8 WARN przed poprawką).
- F14 stos: `infrastruktura/e2e` 1/1 przez bramę portali (rejestracja → e-mail → Cloud upload ze skanem ClamAV → odpowiedź Ollamy, axe). Po drodze: portal Cloud nie ogłaszał końca przesyłania (tekst `files.uploaded` nieużywany) — dodany `role=status`; ClamAV i Ollama nie były uruchomione w stosie (warunek w `docs/validation/f14-e2e.md`). Następne: ZAP po nagłówkach (`logs/zap-portal.log`), kroki przeglądarkowe F14.
- 30.09 przedpołudnie: wpis „Nexus settings” w menu aplikacji (`IDC_SHOW_NEXUS_SETTINGS`, test `AppMenuOpensNexusSettings`); przełączniki adresów usług `--nexus-*` (ADR-0034, `//nexus/services:service_endpoints`, testy jednostkowe); naprawiony przepływ logowania przeglądarki — autoryzacja na originie portalu, powrót z portalu pełną nawigacją (ADR-0023 uzupełnienie; compose: Account pod `http://localhost:47300` jako wystawca); CodeQL lokalnie dla Account/Cloud/Copilot + job `codeql` w CI (poprawki: ReDoS w `trimSlash`, ciało PATCH tus); Helm: HPA, PDB, NetworkPolicy (`kubeconform` 30/30); dokumenty: `deployment.md`, `ux.md`, korekty TAD. Wpis menu wymagał akcji `kActionShowNexusSettings` (w tej wersji Chromium polecenia idą przez `CommandActionUpdater`; opis w `docs/sidebar.md`). Portal Cloud odświeża folder do końca skanu (wcześniej „Scanning” zostawało do przeładowania). Instrukcje od zera: DS (poprawiony `allowBuilds`), WebUI (README: wymagane sąsiednie repozytoria), serwer aktualizacji, Account (testy 98,85% / 95,68%), Cloud, Copilot (README: service-kit budowany przed instalacją — zależność `file:`). `browser_tests Nexus*` 16/16. E2E stosu 1/1 po poprawce odpytywania. Produkcyjny nginx: `proxy_redirect` dla tus. W toku: przebudowa `chrome`/`browser_tests` z akcją, potem `browser_tests Nexus*`, E2E stosu i `infrastruktura/e2e/browser.spec.ts` (logowanie PKCE przez portal + panel Cloud).
- F14 przeglądarka (`infrastruktura/e2e/browser.spec.ts`): logowanie kontem Nexus przez portal (PKCE) działa end-to-end na binarce `linux-x64-testing` z przełącznikami ADR-0034. E2E wykrył i pozwolił naprawić: (1) Chromium blokował logowanie (`kSigninNotAllowed`), bo konfiguracja Gaia miała tylko klienta MAIN — teraz wszyscy klienci OAuth; (2) sprawdzanie wycieków haseł wysyłało skróty do Google — domyślnie wyłączone; (3) konto z `hd` było rejestrowane w serwerze DM Google — `userinfo` zwraca `NO_HOSTED_DOMAIN`; (4) CSP paneli nie obejmowała ścieżek pod prefiksem bramy (`CspSourceFor`); (5) API bez `CORS_ORIGINS` dla originów paneli; (6) brama nginx trzymała stare IP odtworzonych kontenerów; (7) serwer Sync odrzucał każde żądanie prawdziwego Chromium (422) — `HttpBridge` kompresuje ciała gzipem, a testy F5 używały klienta protokołu bez kompresji; serwer dekompresuje `Content-Encoding: gzip`, klient testowy wysyła jak Chromium. Wniosek: bramka F5 („dwa klienty synchronizują”) nie dowodziła współpracy z przeglądarką — po poprawce test Sync w `browser.spec.ts` przechodzi (dane zalogowanej przeglądarki widoczne w portalu). F14 E2E (`infrastruktura/e2e`, 5/5): stos portali; przeglądarka — logowanie PKCE, Sync, panel asystenta, filtr rodzinny u dziecka. Otwarte w F14: aktualizacja przeglądarki z serwera (krok 8). F11: Microsoft Edge 154 rozpakowany do `tools/edge` (bez instalacji systemowej), skrypt pomiarowy mierzy też pamięć (PSS, 5 stron statycznych); trwa budowa oficjalnego `out/linux-x64` (`logs/build-official.log`) — pomiar dopiero na niej i bez innych obciążeń. (8) panele Cloud i asystenta nie mogły wysłać żadnego żądania do usług — Chromium zabijał renderer („bad Mojo message: Incorrect scheme”, strony WebUI bez prawa do sieci); ADR-0035: oba panele na liście `IsWebUIAllowedToMakeNetworkRequests`, test `OnlyServicePanelsMayUseTheNetwork`. Panele boczne w E2E: `e2e/side-panel.ts` otwiera sidebar prawdziwym skrótem (xdotool pod Xvfb) i steruje panelem przez cel CDP `browser_ui`; test „assistant side panel answers with the local model” — przechodzi po poprawce ADR-0035 (`browser_tests Nexus*` 18/18). Wcześniej: krok panelu Cloud — test otwierał `chrome://nexus-cloud.top-chrome` w zwykłej karcie, a przeglądarka zabija taki renderer („bad Mojo message: Incorrect scheme”, bad_message 123); panel trzeba sterować w panelu bocznym (cel CDP nie-karta) — `test.fixme`, kroki 4–5 (Sync, panel) bez dowodu E2E (panele pokryte `browser_tests`).
- Naprawiony błąd WebUI (2): sekcja Workspaces miała metodę `remove` nadpisującą `Element.remove()` — zmieniona na `deleteWorkspace` (wykryte przez `tsc` WebUI, które nie było uruchamiane).
- Naprawiony błąd WebUI: teksty z przeglądarki (`/strings.m.js`) nie ładowały się — ścieżka względna wskazywała `shared/` — więc strony zawsze były po angielsku; test przeglądarkowy sprawdza teraz język strony. Wykryte przy pomiarze wydajności (osobno: binarka `chrome` miała stare zasoby WebUI, bo przebudowywany był tylko `browser_tests`).
- Pomiar orientacyjny (`linux-x64-testing`, host obciążony innymi procesami, z narzutem Playwright): zimny start mediana 3,0 s / p95 4,1 s, nowa karta 350 / 492 ms — nie jest to wynik F11 (wymaga `linux-x64` oficjalnego).
- E2E 30.09 po zmianach Cloud: 4/5 w pełnym przebiegu — panel asystenta przekroczył 150 s oczekiwania na model przy obciążonym hoście; ponowienie przeszło (22,9 s) — 5/5.
- Semgrep 30.09: odszyfrowanie AES-GCM wymaga pełnego tagu (service-kit, Cloud; testy skróconych danych — Cloud 98,16% / 95,23%), akcje CI przypięte do SHA, polityki pnpm (`blockExoticSubdeps`, `minimumReleaseAge` 1 doba — 7 dni blokowało świeże poprawki w lockfile, `trustPolicy: no-downgrade` z wyjątkami `semver@6.3.1` i `why-is-node-running@3.2.2` — wydania sprzed atestacji); nginx — fałszywe alarmy (`docs/security/asvs-l2.md`).
- MV3 + CWS: test `RunsManifestV3ExtensionsFromWebStore` (rozszerzenie MV3 z service workerem działa, aktualizacje z CWS) — przechodzi; browser_tests Nexus* = 15.
- F12: workflow `nexus-infra` (shellcheck, actionlint, nginx -t, compose, Trivy), ochrona gałęzi jako kod (`infrastruktura/github`, `scripts/apply-branch-protection.sh`), `docs/ci-runners.md`; CI przeglądarki pakuje `linux-x64` i mierzy wydajność; release-please + obraz ze skanem Trivy w Account/Cloud/Copilot.
- Infra: monitoring (`infrastruktura/monitoring`: kolektor OTel → Prometheus/Tempo, 4 reguły alertów; `otelcol validate`, `promtool` OK), Terraform (`infrastruktura/terraform`: przestrzeń nazw `restricted` + release Helm; `terraform validate`/`fmt` OK), obie walidacje w CI. Wykres Helm `infrastruktura/helm/nexus` (5 usług, migracje jako hooki, utwardzone pody; `helm lint` + `kubeconform -strict` 18/18, w CI). Release workflows Cloud/Copilot pobierają `nexus-account` (service-kit); nie były uruchomione na GitHub — repo obszaru `nexus-one/nexus-one` to założenie.
- F13 (częściowo): `infrastruktura/docs/runbook.md`, `docs/ci-runners.md`, `przegladarka/docs/{packaging,performance}.md`, `docs/security/threat-model.md`.
- Nexus Account po panelu rodzica: 225/225, 98,8% linii / 95,4% gałęzi (commit `466491b`).
- F10 rozpoczęte: `docs/security/threat-model.md` (STRIDE); Semgrep `--config auto` na nowym kodzie (rodzina, Sync, WebUI, most) — 0 znalezisk; gitleaks na historii 6 repozytoriów — bez wycieków; osv-scanner na lockach 6 projektów — po nadpisaniu `esbuild` w loaderze drizzle-kit (GHSA-67mh-4wv8-2f99, Medium, tylko dev) 0 podatności; Nginx brzegowy (TLS 1.3, HSTS; `infrastruktura/nginx/nexus.conf`, `nginx -t` OK, commit `7d07e55`).
- F11: `webui/smoke/measure-performance.mjs` (zimny start, nowa karta; mediana i p95, ten sam skrypt dla innych przeglądarek).
- Copilot: naprawiony błąd stronicowania rozmów (kursor ms vs µs w PostgreSQL), 98/98.
- `browser_tests Nexus*`: 15/15 (pełny przebieg po poprawkach przełączania i tekstów, każdy test osobno, `[ OK ]`); `interactive_ui_tests Nexus*` 2/2; `sync_integration_tests *FamilyPrefsSyncTest*` 2/2; `updater_tests` 366/366; `nexus_unittests` 54/54; WebUI 36 testów, 98,0% linii / 95,3% gałęzi.
- Copilot: test retencji uniezależniony od innych testów (wspólna baza), limit testu dokumentów z lokalnym modelem 480 s; integracja 19/19.

## Stan 30.09 wieczór — Windows i decyzje właściciela
- Właściciel pracuje na Windows: Windows x64 jest platformą priorytetową (ADR-0039). Narzędzia MSVC 14.51 + Windows SDK 10.0.28000.2270 pobrane od Microsoftu do `/danaco/programy/kod/msvc`, pakiet Chromium `8c7fa958ee.zip` przyjęty przez `vs_toolchain.py`; `.gclient` z `target_os = ["linux", "win"]`; `gn gen out/win-x64` OK.
- Maszyna testowa Windows 11 (`maszyna-windows`, KVM): zainstalowana, zrzut ekranu, klawiatura i mysz przez VNC sprawdzone.
- Decyzje właściciela (ADR-0040): platformy Linux+Windows+macOS+Android; usługi produkcyjne na `danaco-nexus` jak Danaco Nexus (systemd + Caddy); otwarte listy zagrożeń + Google Safe Browsing opt-in; klucze CUP i OpenPGP generuje agent na serwerze; Android rdzeń + usługi, Google Play + własny APK; jedno konto z Danaco Nexus (ADR-0041, proponowana — czeka na wybór chmury A/B).
- Oficjalny `out/linux-x64` zbudowany 30.09 15:49 (`chrome`); `updater_test` nie powstał — potrzebny do kroku 8 F14.

## Stan 1.10 noc — Windows uruchomiony, błąd WebUI
- `out/win-x64` zbudowany (chrome, mini_installer), zainstalowany i uruchomiony w `maszyna-windows` (zrzuty `logs/windows/`).
- Błąd we wszystkich wersjach (także Linux): komponenty DS `nx-*` nie były nigdy rejestrowane (`import '@nexus/lit'` nic nie definiuje), widoki pełnej karty nie miały CSS; po rejestracji druga kopia Lit łamała Trusted Types (`lit-html` dwa razy) i strona była pusta. Poprawione (nexus-one-browser `5cd945e`). Bramka F9 („spełnione”) była błędna — testy sprawdzały DOM, nie wygląd. Brakuje testu na zbudowanych zasobach w prawdziwej przeglądarce.
- Windows — braki brandingu: katalog instalacji `Chromium`, wydawca „The Chromium Authors”, ilustracje pierwszego uruchomienia z logo Chromium, „Gemini” i „Google Chrome”, pasek „Google API keys are missing” (także Linux), skrót `Ctrl+Shift+.` przez VNC nie otworzył panelu (do sprawdzenia).
- Właściciel poprosił o projekt wizualny okna: istnieje tylko DS (tokeny, komponenty, logo ADR-0020); makiety całego okna nie było — do opracowania i akceptacji.

## Stan 1.10 rano — elementy z makiety (ADR-0042) i ochrona (ADR-0044)
- Nowa karta wg makiety (logo z orbitującym satelitą, animowane tło, rozmowa z Nexusem w polu, podpowiedzi, kafelki, karty), zwijanie rozmowy; strona powitalna przeprojektowana (logo, tło, przeglądarka domyślna); ustawienia Nexus: układ okna (strona lewa/prawa, pasek modułów, zwijanie rozmowy), przeglądarka domyślna, ochrona.
- Pasek modułów przy krawędzi okna (łatka 140): Asystent, Cloud, Kolekcje, Notatki, Historia, ustawienia; strona wg preferencji panelu bocznego; ukrywanie. Ikony Nexus na pasku narzędzi; Asystent, Cloud, Kolekcje przypięte domyślnie (łatka 100).
- Logo Satelita na Lagunie w generatorze marki: 124 zasoby, 35 nadpisań Chromium, ikony wektorowe produktu (`product*.icon`).
- Windows: tożsamość instalacji „Danaco\Nexus One”, ProgID i GUID-y Nexus (łatka 120) — instalacja z wcześniejszych buildów „Chromium” nie zostanie zaktualizowana w miejscu (inna ścieżka); upstreamowy kreator pierwszego uruchomienia wyłączony (łatka 130); pasek „Google API keys are missing” usunięty (łatka 110).
- Błąd tłumaczeń: 547 komunikatów z nazwą produktu wypadało z tłumaczeń (identyfikatory GRIT liczone z treści) — `rebrand-strings.py` przenosi tłumaczenia na nowe identyfikatory.
- Ochrona (ADR-0044): serwer aktualizacji scala URLhaus + Phishing.Database (`update-threats`, 386 511 hostów 1.10), przeglądarka pobiera listę raz na dobę i blokuje hosty stroną ostrzeżenia; znaczek „Ochrona aktywna” w pasku adresu (łatka 150). Do zrobienia: przechowywanie listy jako skróty 64-bit (pamięć).
- Tryb lokalny asystenta usunięty (ADR-0043).
- Testy: WebUI 57/57 (99,4% / 95,6%), `browser_tests Nexus*` 21/21, `nexus_unittests` zielone, update-server 27/27.
- NIE DZIAŁA jeszcze: odpowiedzi asystenta i chmura w przeglądarce — adresy usług wskazują `nexus-one.app`, logowanie przez stare `nexus-account`. Następny blok: klient OIDC Nexusa w przeglądarce (PKCE, `nexus-one-desktop`, przechwycenie callbacku), asystent na `/api/conversations` + `/api/runs/{id}/events`, chmura na `/api/cloud`, fasada Gaia dla Sync weryfikująca tokeny Nexusa (JWKS); testy na `test.danaco-nexus.pl`.

## Zasada pracy do pierwszego wydania (właściciel, 1.10)
Obszary `/danaco/nexus-one1` i `/danaco-projects/danaco-nexus-1.0/nexus-one/kod` budują Nexus One równolegle i niezależnie, każdy według swojego planu. Po pierwszym wydaniu właściciel zainstaluje obie przeglądarki, porówna działanie i wygląd i zdecyduje o dalszym losie projektów (możliwe dwa produkty). Wspólne są wyłącznie usługi Danaco Nexus (kontrakt OIDC z PR danaco-nexus#54). Cel tego obszaru: kompletne, instalowalne wydanie (Windows priorytet, potem Linux, macOS, Android).

## Integracja z Danaco Nexus (1.10)
- ADR-0041/0043: jedno konto, chmura i asystent Nexusa; `nexus-cloud` i `nexus-copilot` wycofywane; bez trybu lokalnego, rozmowy incognito; udostępnianie z prawem edycji przez udostępnienia Nexusa (ADR-0037 uzupełnienie).
- 5 zmian w repozytorium Nexusa przekazane sesji „Nexus” (1.10, SendMessage): plan „tylko Nexus One”, tokeny urządzenia + endpoint weryfikacji dla usług przeglądarki, CORS dla originów WebUI, rozmowy incognito, edycja pliku przez link. Czekam na kontrakt API, potem przepięcie przeglądarki.

## Procesy w tle
- `logs/build-win-x64.log` — budowa `out/win-x64` (`chrome`, `mini_installer`); potem instalacja i uruchomienie w `maszyna-windows`.

## Uwagi środowiskowe
- Zawsze `. tools/dev-env.sh` przed pnpm/Playwright (własny magazyn pnpm, przeglądarki Playwright).
- Chromium: `. przegladarka/scripts/env.sh` (cache depot_tools, BOTO_CONFIG, bez GOROOT).

## Następny krok
Windows (priorytet właściciela): po `logs/build-win-x64.log` — `chrome.exe`/`mini_installer.exe` (sprawdzić `file`: PE32+), skopiować do `maszyna-windows wymiana`, zainstalować w maszynie (folder „Shared”), zrzut ekranu działającej przeglądarki = dowód bramki F8 Windows; potem `browser_tests` dla Windows uruchomione w maszynie. Błędy kompilacji w kodzie nakładki dotąd budowanym tylko na Linux (`IS_WIN`, updater) — naprawiać w nakładce. SSH w maszynie — sprawdzić `maszyna-windows ssh` (30.09 22:12 OpenSSH jeszcze się instalował).
Stash/pop nakładki 30.09 odświeżył czasy ~214 plików: następny `autoninja -C out/linux-x64` przebuduje je przed pomiarem F11 (F11 nie w trakcie budowy Windows).
ADR-0041 czeka na wybór właściciela: chmura A (Nextcloud) / B (własny magazyn). Zmiana domen `nexus-one.app` → `danaco-nexus.pl` (łatka 080, `docs/research/update-server-notes.md`, konfiguracja Gaia). Klucze CUP i OpenPGP generuje agent (ADR-0040). `updater_test` dla `out/linux-x64` nie zbudowany.
Stan bramek: `docs/validation/gates.md`. Kolejno: F14 wg `docs/validation/f14-e2e.md` (najpierw E2E portali Cloud i asystenta na stosie compose), F11 pomiar na wariancie `linux-x64` oficjalnym (budowa kilka godzin — uruchamiać, gdy host jest wolny), F10 ZAP i przegląd ASVS L2, F13 PRD/TAD/UX aktualizacja o F8–F9.
Po budowie oficjalnej: sprawdzić ręcznie wczytanie polityki z `/etc/nexus-one/policies/managed` na `out/linux-x64` (browser_tests nadpisują `DIR_POLICY_FILES`, test ścieżki niemożliwy bez prywatnego API); ADR-0038 (podmenu „Nexus One”, skróty `Alt+Shift+1…5`, łatka 040), potem krok panelu Cloud w `browser.spec.ts`; F11 i krok 8 F14 na `out/linux-x64`.
CL-04 „edycja” przez link udostępnienia — ADR-0037 (API, portal, testy).
Polecenie właściciela „nowy logotyp spójny z Danaco Nexus” — wykonane (ADR-0020); nie powtarzać.
F4 Nexus Account (NestJS) równolegle z kompilacją Chromium; F1 dokumenty research z weryfikacją ścieżek `rg` w drzewie.

## Stan 1.10 przedpołudnie — konto, asystent i pliki Nexusa (ADR-0045)
- Przeglądarka loguje się kontem Danaco Nexus (OIDC, PKCE, `nexus-one-desktop`, rotacja tokenu
  odświeżania szyfrowanego OSCrypt); strony dostają tokeny Nexusa; po zalogowaniu/wylogowaniu
  w innej karcie strony odświeżają stan same (zdarzenie `account-changed`).
- Asystent (nowa karta i panel) prowadzi rozmowy Nexusa: `/api/conversations`, wiadomości
  z `kontekst_strony`, strumień `/api/runs/{id}/events`; błędy 402 z „Zobacz plany” (`zakup_url`).
- API Nexusa nie ma CORS: strony z prawem do sieci mają listę dostępu CORS (jak rozszerzenia).
- Panel Cloud na `/api/cloud/*`: przeglądanie, szukanie, pobieranie, przesyłanie (duże pliki
  w kawałkach), udostępnianie linkiem także z edycją, hasłem i datą wygaśnięcia; „Otwórz w Nexusie”.
  Nowa karta: tryb „Szukaj w plikach”, karta „Ostatnie w Cloud”. Ustawienia: konto, „Zarządzaj
  kontem”, „Wyloguj się”. Tytuły kart po polsku (z tłumaczeń).
- **Sprawdzone na żywo na przedsionku** (`infrastruktura/e2e/nexus-staging-smoke.py`, konto testowe
  od sesji Nexusa): logowanie → `/oauth/authorize` z parametrami przeglądarki → kod → tokeny ES256
  (`aud` nexus-api + nexus-one-sync, 15 min) → rotacja per zasób → uprawnienia (plan pro) → rozmowa
  z kontekstem strony → SSE z odpowiedzią modelu. 11/12 — `email_verified=false` dla konta
  testowego (Nexus nie blokuje niepotwierdzonych adresów) → poprawione w `nexus-account`.
- Produkcja `danaco-nexus.pl` nie ma jeszcze endpointów OIDC Nexus One (404) — kompilacje dla
  właściciela (`win-x64`, `linux-x64`) wskazują przedsionek (`build/args/staging.gni`); strona
  logowania przedsionka pyta o hasło Basic przedsionka. Chmura przedsionka: 502 (bez Nextcloud,
  decyzja właściciela po stronie Nexusa).
- `nexus-account`: wymiana tokenu Nexusa na sesję Chromium Sync (RFC 8693, JWKS Nexusa,
  powiązanie po `sub`) — testy integracyjne z lokalnym wystawcą ES256. Strona przeglądarki
  (ustawienie konta głównego Chromium z tej sesji) — następny krok, zależny od B-08.
- Testy: WebUI 65/65 (99,4% linii / 96,4% gałęzi), `nexus_unittests` zielone, `browser_tests Nexus*`
  23/23 (w tym `NexusAccountBrowserTest`: logowanie na lokalnym wystawcy, rotacja, unieważnienie,
  wylogowanie; zapytanie strony do API bez CORS), `nexus-account` 231+ testów.
- Zostaje: jedno logowanie dla Sync (B-08), lista zagrożeń jako skróty 64-bit, usunięcie
  identyfikatorów konsumentów OAuth z łatki 030, rozmowy incognito (czeka na Nexus:
  `POST /api/conversations {"incognito": true}`), macOS, Android, klucze CUP/OpenPGP, F10/F11/F13/F14.
- **Windows sprawdzony w maszynie testowej (1.10, 08:37):** instalacja `mini_installer` →
  nowa karta (tryb „Szukaj w plikach”, tytuł „Nowa karta”) → „Zaloguj się” → strona logowania
  Nexusa na przedsionku (hasło Basic przedsionka) → „Zalogowano” → komunikat znika sam → pytanie
  na nowej karcie → odpowiedź asystenta Nexusa; ustawienia: „Zalogowano jako …”, „Wyloguj się”;
  panele boczne Asystent i Cloud (Cloud: „chwilowo niedostępny” — 502 przedsionka); logowanie
  przetrwało ponowną instalację. Zrzuty `logs/windows/1001-*.png`.
- Naprawione po drodze: panele boczne nie pojawiały się na Windows (czekanie na
  `requestAnimationFrame` w niepokazanym panelu), okno „Ustaw jako domyślną” z ilustracją
  „Google Chrome” (nadpisanie ilustracji), nazwa asystenta „Nexus Copilot” → „Asystent Nexus”,
  zdublowany komunikat błędu w Cloud.
- Instalator dla właściciela: `dist/windows/NexusOne2-instalator-win-x64-2026-10-01.exe`
  (SHA-256 `ad6303be…e550`, plik `.sha256` obok). Tożsamość „Danaco\Nexus One”; nexus-one1
  potwierdził brak kolizji (u nich jeszcze tożsamość Chromium, appid updatera różne).
- Znaczek „Ochrona aktywna” tylko z załadowaną listą zagrożeń: serwer listy obszaru nexus-one2
  nie jest wdrożony (B-08), więc w kompilacji dla właściciela ochrona jest włączona, ale bez listy
  — sekcja ustawień mówi „lista nie została jeszcze pobrana”.
- Na końcowym drzewie: `browser_tests Nexus*` 23/23, `nexus_unittests` zielone, WebUI 66/66.

## Stan 1.10 popołudnie — domknięte braki (ADR-0046)
- **Jedno logowanie działa na żywo:** logowanie kontem Nexus ustawia konto Chromium z Sync
  (wymiana tokenu w Nexus One Account). Sprawdzone w maszynie Windows na wydaniu 154.0.8037.1001:
  profil zalogowany wcześniej przeszedł na Sync sam (`sync-internals`: Sync Feature Enabled,
  transport Active, serwer `test.danaco-nexus.pl/nexus-one2/sync`), zakładka utworzona w nim
  pojawiła się w drugim, czystym profilu po zalogowaniu tym samym kontem
  (`logs/windows/1001-sync-internals.png`, `1001-synced-bookmark.png`).
- Usługi nexus-one2 na przedsionku (konto/Gaia + wymiana tokenu, Sync, aktualizacje + lista
  zagrożeń) — systemd + compose, trasy Caddy od Nexusa; „Ochrona aktywna” z listą 386 tys. hostów.
- Klucze CUP (wersja 2) i OpenPGP wygenerowane na serwerze; magazyn pnpm naprawiony (B-06).
- Lista zagrożeń jako 64-bitowe klucze; martwe identyfikatory OAuth i stary przepływ logowania
  przez portal usunięte; wejścia Chromium do logowania prowadzą do Nexusa.
- Chmura przedsionka odpowiada już 200 (Nexus podpiął Nextcloud).
- Wersja produktu 154.0.8037.1001 (aktualizacja w miejscu sprawdzona w maszynie).
- Instalator: `dist/windows/NexusOne2-154.0.8037.1001-win-x64.exe` (SHA-256 `eeb1468a…113c`).
- Testy: `browser_tests Nexus*` 25/25, `nexus_unittests` zielone, WebUI 67/67, `nexus-account`
  231/231, `nexus-staging-smoke.py` 14/14.
- Nadal: macOS (B-09, potrzebny Mac), Android (B-10, po wyborze przeglądarki), produkcja Nexusa
  bez OIDC Nexus One, rozmowy incognito (Nexus), podpis Authenticode (B-05). Na Linuksie test
  dwóch przeglądarek (`infrastruktura/e2e/sync-two-browsers.mjs`) wymaga budowy wydaniowej —
  budowa testowa z DCHECK pada na upstreamowym DCHECK animacji na stronie logowania Nexusa.

## Stan 1.10 wieczór — produkcja Nexusa, incognito, luki z decyzji właściciela (ADR-0046, ADR-0047)
- Nexus wdrożył OIDC Nexus One na produkcji, incognito i linki z edycją; stos produkcyjny nexus-one2
  (`api.danaco-nexus.pl/nexus-one2/*`, 8990–8992) działa obok przedsionka. Kompilacje dla właściciela
  łączą się z produkcją (logowanie własnym kontem), budowy testowe — z przedsionkiem.
- Przeglądarka: rozmowy incognito (przełącznik, zawsze w oknie incognito, kasowanie rozmowy),
  `allow_edit`/`edycja` w udostępnieniach, edycja plików tekstowych w panelu Cloud z wykrywaniem
  zmian w Nexusie, karta „Dziś w kalendarzu” na nowej karcie, przełącznik Google Safe Browsing
  (aktywny tylko z kluczem Google API), wersja 154.0.8037.1002.
- Repozytorium apt podpisane kluczem pakietów (`deploy/publish-packages.sh`, serwer aktualizacji
  `/repo/`); instrukcja dla właściciela `docs/instalacja-wlasciciel.md`.
- Na żywo (przedsionek, `nexus-staging-smoke.py`) 20/20: OIDC, rozmowa z kontekstem strony + SSE,
  kalendarz, incognito (utworzenie, skasowanie), chmura (lista, wysłanie pliku), link z edycją.
- Serwer aktualizacji produkcji odpowiada z podpisem CUP kluczem 2; `nexus-account` przyjmuje
  ID tokeny klientów `nexus-one-desktop` i `nexus-one-android` (przygotowanie pod Androida).
- Budowa Windows przerwana raz przez moją zmianę tekstów w trakcie budowy (nagłówek tekstów
  wyprzedził zasoby GRIT) — przebudowa po kolei: Linux test → Windows → Linux wydanie.

## Stan 1.10 południe — Windows 1002, zasady profilu (ADR-0048)
- Windows 154.0.8037.1002 zbudowany i zainstalowany w maszynie testowej (SHA-256 `chrome.dll` zgodny
  z budową); działa z produkcją: lista zagrożeń 386 517 hostów („Ochrona aktywna”), przełącznik
  Google Safe Browsing nieaktywny z wyjaśnieniem, przełącznik incognito przy polu rozmowy
  (`logs/windows/1002-*.png`). Instalator: `dist/windows/NexusOne2-154.0.8037.1002-win-x64.exe`
  (SHA-256 `eb3f1e3f…7e23`); 1001 usunięty.
- Kontrakt Nexusa ma `GET /api/nexus-one/zasady-profilu` (wcześniej pominięty): przeglądarka
  stosuje zasady konta jako zasady Chromium (ADR-0048, łatka 160) — gałąź `feat/profile-policy`
  w nexus-one-browser, scalenie i testy po wydaniu Linuksa (`logs/merge-policy.sh`). Na żywo
  (przedsionek) 21/21 z nowym zakresem `nexus.browser_policy`.
- Nowa karta: wiersz stanu z makiety („Synchronizacja: aktualna · Cloud x / y”), odnośniki kart
  („Otwórz”, „Wszystkie”, „Nowa” — moduły panelu bocznego, zapis kart okna jako przestrzeni),
  kafelek „Dodaj” (własne skróty przed najczęściej odwiedzanymi), pliki w „Ostatnie w Cloud”
  z typem (PDF/DOC/XLS…) i czasem zmiany („dziś, 09:12”, „wczoraj”). WebUI 80/80, 98,7% / 96,0%.
- Makieta — czego nie ma z przyczyn zewnętrznych: spinacz i mikrofon w polu rozmowy (BLOCKERS B-12).
- Semgrep (`p/default`, `p/c`, `p/typescript`) na nakładce z nowym kodem: 0 znalezisk.
- Pasek adresu: `@nexus <pytanie>` pyta asystenta Nexusa (ADR-0049, łatka 170, `?ask=` nowej
  karty) — w gałęzi `feat/profile-policy`, do zbudowania i sprawdzenia razem z ADR-0048.
- Luka znaleziona 1.10: automatyczne aktualizacje Windows nie działają — instalator `mini_installer`
  nie instaluje Nexus One Updatera, a `releases.json` serwera aktualizacji produkcji jest pusty.
  Plan: cel `updater` dla `win-x64` (UpdaterSetup z tagiem aplikacji Nexus One), instalator
  przeglądarki jako pakiet „full” w `/repo/windows/` i wpis w `releases.json` (appid z łatki 080),
  sprawdzenie w maszynie: instalacja przez UpdaterSetup i aktualizacja 1003 → 1004.
- ADR-0050 (proponowana) — przygotowane: łatka 180 i `app_guid` w łatce 120 (gałąź
  `feat/windows-update`), `infrastruktura/deploy/publish-windows.sh` (CRX3 + `releases.json`),
  `logs/updater-guids.py` (własne GUID-y COM updatera). Do zrobienia: klucz wydań CRX
  w `/etc/danaco/nexus-one2` (poza katalogiem zlecenia — po decyzji/poleceniu), budowa `updater`
  dla Windows i `tag_exe`/`crx3_build_action` dla Linuksa, `RELEASES_FILE` z `/repo/`, test w maszynie.
- Etap B Androida — pierwszy krok w kodzie: logika konta Nexus bez nawigacji desktopu
  (`BeginSignIn`, `nexus_signin_navigation`), w gałęzi `feat/profile-policy` (testy razem z ADR-0048).
- `scripts/syntax-check.py` (nakładka): kompilacja `-fsyntax-only` plików nakładki i plików Chromium
  po łatkach, bez budowy — wykrył 3 błędy w kodzie ADR-0048 (poprawione); łatki 090/160/170 i nowy
  kod nakładki kompilują się.
- Luka „ta sama historia co w Nexusie”: panel asystenta nie pokazywał wcześniejszych rozmów —
  dodana „Historia” (lista `GET /api/conversations`, tury `GET /api/conversations/{id}`, kontynuacja);
  na żywo 23/23 (`nexus-staging-smoke.py` sprawdza listę i tury). WebUI 82/82, 98,8% / 95,9%.
- Spinacz z makiety: pliki z Cloud / z komputera do pytania (`POST /api/cloud/do-rozmowy`, B-12 —
  zostaje tylko mikrofon). WebUI 84/84, 98,6% / 95,7%.
- Luka „chmura taka jak w Nexusie”: panel Cloud miał tylko przeglądanie, wysyłanie, edycję
  i udostępnianie — dodane: nowy folder, zmiana nazwy, kosz (usuwanie, przywracanie), wersje pliku.
  WebUI 87/87, 98,7% / 95,8%.
- Cloud: także przenoszenie i ulubione; na żywo 28/28 (wersje, zmiana nazwy, kosz). WebUI 90/90.
- Cloud: „Dysk na komputerze” (WebDAV urządzenia, `POST /api/nexus-one/chmura/dostep`), folder jako ZIP;
  na żywo 29/29. WebUI 93/93, 98,7% / 95,9%. Gałąź `feat/profile-policy`: 33 commity do scalenia po wydaniu Linuksa 1002.
- Okno incognito: panel asystenta nie pokazuje „Historii” i nie wznawia zapisanych rozmów (ADR-0043).
  WebUI 94/94, 98,7% / 96,0%. Odczyt pliku zasad profilu w wątku wywołującym tylko przy
  synchronicznym tworzeniu profilu (`force_immediate_policy_load`) — tak jak `UserCloudPolicyStore`
  i `JsonPrefStore` w tym samym przebiegu.
- Wydanie Linuksa 1002 (12:00): pakiety, repozytoria apt/dnf, instalacje w kontenerach — zielone.
- Windows 1002 w maszynie testowej zalogowany do przedsionka Nexusa (`logs/vm-staging.sh 1002`):
  logowanie i Chromium Sync aktywne; zrzut ustawień `logs/windows/1002-staging/settings.png`.
- Scalenie `feat/profile-policy` do `main` (12:06): nexus_unittests 75/75, browser_tests Nexus* 28/28,
  FamilyPrefsSync 2/2. `export-patches.sh` zapisał łatki 090/160/170 puste (`git apply --3way`
  zostawia zmiany w indeksie, a eksport różnicował względem indeksu) — commit cofnięty, pierwsza
  próba budowy 1003 przerwana na łatce 090, wydanie uruchomione ponownie 12:09. Poprawka
  eksportu (różnica względem HEAD, pusta łatka = błąd) w gałęzi `feat/open-tabs`.
- Gałąź `feat/open-tabs`: podpowiedzi z makiety „Podsumuj otwarte karty” / „Porównaj otwarte
  strony” (treść kart okna jako kontekst strony, wspólny limit 60 000 znaków, ≤ 12 kart),
  „Znajdź plik w Cloud”; cztery karty w układzie 2×2. WebUI 97/97, 98,7% / 96,0%; składnia C++ ok;
  podgląd `logs/preview-newtab-tabs.png`. Do zbudowania w 1004.
- `feat/open-tabs`: panel asystenta jak na makiecie (nagłówek ze znakiem, odpowiedzi w kartach,
  pole „Napisz do Nexusa…” na dole) — podgląd `logs/preview-panel-mock.png`; WebUI 97/97,
  98,7% / 96,2%. Poprawka `export-patches.sh` w tej samej gałęzi.
- Gałąź `feat/omnibox-ask` (z `feat/open-tabs`): pasek adresu z makiety — „Zapytaj Nexus, szukaj
  w … albo wpisz adres” i wiersz „@nexus – Zapytaj Nexus” pod podpowiedziami (łatka 190, test
  `OmniboxOffersToAskNexus`). `syntax-check.py` nie sprawdzał dotąd łatek: `git apply` w `out/`
  (wewnątrz repozytorium Chromium) po cichu pomijał ścieżki i kompilował niezmienione kopie —
  teraz `patch -p1` i błąd, gdy kopia się nie zmieniła. Łatki 090/160/170 i tak przeszły
  prawdziwą kompilację przy scaleniu (12:06).
- Wydanie 1003: instalator Windows 12:29 (SHA-256 `a4f89dc1…ceff15e`), w maszynie zainstalowany
  (`chrome.dll` zgodny z budową); Linux 1003 w budowie (`logs/linux-release-1003.log`).
- Windows 1003 w maszynie, profil zalogowany w 1002 (bez ponownego logowania): Cloud działa
  („Cloud 0 B / 2 GB” na nowej karcie), ale Chromium Sync po ponownym uruchomieniu stoi w
  „Initializing” (zgoda Sync `false`, „Server Connection: not attempted”) — do zbadania
  (`logs/vm-sync-debug.log`, `logs/windows/chrome_debug-1003.log`). Wcześniejsze testy Sync
  sprawdzały tylko świeże logowanie, nigdy restart przeglądarki.
  Przyczyna: Chromium wysyła token do `/oauth2/v1/userinfo` jako `Authorization: OAuth …`
  (`GaiaOAuthClient::GetUserInfo`), Nexus One Account przyjmował tylko `Bearer` → 401, brak danych
  konta po starcie (przy świeżym logowaniu dane przychodziły inną drogą). Poprawka w `nexus-account`
  (57d00dc, test integracyjny), wdrożenie na przedsionek (`logs/deploy-account.sh`), potem produkcja.
  Przy okazji: Chromium na desktopie synchronizuje konto w trybie „transport” (bez zgody Sync) —
  wiersz stanu nowej karty liczy stan transportu (`feat/omnibox-ask` 113a29a), test dwóch
  przeglądarek sprawdza tylko transport.
  Sprawdzone 12:46: po wdrożeniu poprawki na przedsionek i ponownym uruchomieniu Nexus One 1003
  w maszynie Windows Sync ma stan „Active” po 15 s (`logs/vm-sync-debug-2.log`). Dodatkowo
  `accountcapabilities:batchGet` (wcześniej 404) — konto dorosłe, konsumenckie.
  12:52 — ponownie po wdrożeniu capabilities: Sync „Active” po 15 s, bez nowych okien przy starcie
  (`logs/vm-sync-debug-3.log`, `logs/windows/1003-after-capabilities.png`). Obraz
  `nexus-account-api` wdrożony na przedsionek i produkcję (12:46 schemat userinfo, 12:49 capabilities);
  dowody: testy integracyjne 9/9, jednostkowe 74/74, smoke przedsionka 31/31, VM.
- `apply-patches.sh` zostawia indeks Chromium na HEAD (`git reset -q` po nałożeniu) — `feat/omnibox-ask`.
- Wydanie 1003 zakończone 12:55: Linux opublikowany (apt i dnf instalują 1003), `apt upgrade`
  1002 → 1003 ok. Cykl 1004 uruchomiony (`logs/cycle-1004.sh`, `logs/cycle-1004.log`): scalenie
  `feat/omnibox-ask` + testy, Windows + Linux, maszyna Windows, potem Android etap A (z gałęzią
  `feat/android-branding`: nazwa i ikony Nexus One — `scripts/android-icons.py`).
- Sync dwóch przeglądarek na przedsionku (1002 Linux): po zalogowaniu `/oauth/authorize` daje 404
  (strona błędu Nexusa) — do wyjaśnienia; o 11:58 to samo logowanie z Windows przeszło.

### Kolejność po wydaniu Linuksa 1002 (stan 1.10, 11:50)
1. `logs/after-linux.sh` (ręcznie po zakończeniu `logs/after-tests.sh`): F11 (`logs/f11-measure.log`),
   Sync dwóch przeglądarek na budowie wydaniowej (`logs/sync-two-browsers.log`), scalenie
   `feat/profile-policy` + testy (`logs/merge-policy.log`), przy zielonych testach wydanie 1003
   (`logs/release-1003.log`: Windows, Linux, repozytoria, `apt upgrade` 1002→1003).
2. Po 1003: instalacja w maszynie Windows (`logs/vm-install.sh`), potem `logs/vm-staging.sh 1003`:
   logowanie do przedsionka Nexusa przez CDP (tunel SSH: przedsionek z pętli zwrotnej serwera,
   osobny profil), Sync, wiersz stanu nowej karty, zrzuty w `logs/windows/1003-staging/`.
   Następnie etap A Androida osobno (`logs/android-a.sh`, `logs/android-a.log`).
3. Gałąź `feat/windows-update` (ADR-0050) — po kluczu wydań CRX; `feat/account-core` już w 1003.
- Gałąź `feat/newtab-polish` (na `feat/android-branding`): kolekcje na nowej karcie opisane jak na
  makiecie („strony, notatki”), przestrzenie z dopiskiem „zsynchronizowane” przy aktywnym Sync
  (przestrzenie wędrują z Sync, łatka 070). Do wydania 1005.
- Semgrep na nowym kodzie (most kart, pasek adresu, WebUI, OAuth konta): 0 wyników.
- Cykl 1004, pierwsza próba (12:59): nexus_unittests 76/76, browser_tests 29/30 —
  `OmniboxOffersToAskNexus` padł na DCHECK (dopasowanie typu wyszukiwania bez słowa kluczowego).
  Poprawka: `match.keyword = @nexus` (opis „Zapytaj Nexus” daje kontroler), łatka 190 z eksportu
  (pozostałe łatki wyszły z eksportu identyczne — poprawka `export-patches.sh` potwierdzona).
  Druga próba od 13:01; gałęzie `feat/android-branding` i `feat/newtab-polish` przeniesione na `main`.
- F11 na oficjalnej budowie: start 336 ms, nowa karta 102 ms, 412 MB (Edge 366 / 140 / 473).
- Cykl 1004, druga próba: testy zielone (WebUI 96/96, nexus_unittests, browser_tests 30/30,
  FamilyPrefsSync 2/2), wydanie 1004 w budowie od 13:04 (`logs/release-1004.log`).
- `nexus-account`: adres awatara z segmentem rozmiaru Chromium (`/v1/avatars/s256-c-ns/…`, było 404)
  — test integracyjny 10/10, wdrożenie na przedsionek i produkcję (`logs/deploy-account-*.log`).
- E2E dwóch przeglądarek z zablokowanymi service workerami (B-13): logowanie przechodzi; Sync
  świeżego profilu na Linuksie 1003 nie był „Active” w 120 s — diagnoza w toku
  (`logs/sync-two-browsers-7.log`).
