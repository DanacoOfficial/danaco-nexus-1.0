<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Testy warstwy serwerowej Nexusa

## Cel

Testy pytest usługi Nexusa wraz z atrapami usług zewnętrznych i modułami pomocniczymi.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `deploy/wydania`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `biuro_pomoc.py` | Wspólne atrapy testów modułu biuro: zalogowany klient API, serwer IMAP/SMTP, serwer CalDAV | zespół (git) | tak |
| `code_cli_broker_mock.py` | Mock brokera Code CLI (gniazdo UNIX w wątku) dla funkcji pomocniczych modelu | zespół (git) | tak |
| `conftest.py` | Wspólne dane testów: syntetyczne skany, kontekst narzędzi, ustawienia | zespół (git) | tak |
| `fake_claude.py` | Atrapa Claude Code CLI dla testów (``claude -p --output-format stream-json``) | zespół (git) | tak |
| `home_atrapa.py` | Atrapa Nexus Home dla testów Nexusa: punkty z umowy kont (``repozytorium/umowy/konta/openapi.yaml``) | zespół (git) | tak |
| `sesja_pomoc.py` | Sesja Nexusa w testach bez przechodzenia logowania w Home: wpis sesji i ciasteczko dla przestrzeni | zespół (git) | tak |
| `skrzynki_pomoc.py` | Wspólne dane testów modułu skrzynek: ustawienia, baza, konta Home z planem i atrapa Stalwarta | zespół (git) | tak |
| `stalwart_atrapa.py` | Atrapa API zarządzania Stalwarta 0.16 (JMAP po HTTP) dla testów modułu skrzynek | zespół (git) | tak |
| `test_agenci.py` | Testy modułu agenci: flagi CLI trybów rozmów, podagenci, powiadomienia, kolejka na SQLite, | zespół (git) | tak |
| `test_agent.py` | Testy przebiegu agenta przez Claude Code CLI (atrapa ``tests/fake_claude.py``) | zespół (git) | tak |
| `test_agregaty_dziennika.py` | Agregaty dziennika dostępu dla pomiaru SEO (``deploy/seo/agregaty_dziennika.py``) | zespół (git) | tak |
| `test_android_klucz.py` | Klucz podpisu APK: bez klucza budowa staje, odcisk porównywany bez ujawniania hasła | zespół (git) | tak |
| `test_api.py` | Testy API: logowanie, ochrona CSRF, pliki, rozmowy, kolejka zadań i strumień zdarzeń | zespół (git) | tak |
| `test_api_polecenia.py` | API listy poleceń „/” dla menu w polu wiadomości (``GET /api/polecenia``) | zespół (git) | tak |
| `test_aplikacje.py` | Szablony aplikacji: wykaz i założenie projektu w module Kod | zespół (git) | tak |
| `test_asystent_plan.py` | Asystent według planu w Nexus Home: rozmowy i zlecenia wymagają usługi ``agent`` | zespół (git) | tak |
| `test_baza_postgres_procesu.py` | Testy trybu PostgreSQL w pytest-xdist: każdy proces na własnej bazie (tests/conftest.py) | zespół (git) | tak |
| `test_bezpieczenstwo.py` | Testy poprawek bezpieczeństwa nowych powierzchni publicznych: konta, chmura, krótkie odpowiedzi modelu | zespół (git) | tak |
| `test_biuro_cloud.py` | Testy modułu Cloud: API na atrapie Nextcloud (WebDAV, chunked upload, OCS) i prawdziwy Nextcloud | zespół (git) | tak |
| `test_biuro_kalendarz.py` | Testy kalendarza: klient CalDAV na atrapie serwera, narzędzia agenta, API modułu, prawdziwy Nextcloud | zespół (git) | tak |
| `test_biuro_poczta.py` | Testy poczty: parsowanie wiadomości, klient IMAP/SMTP (atrapy), narzędzia agenta i API modułu | zespół (git) | tak |
| `test_kontrola_shellcheck.py` | Kontrola wydań (haki ``deploy/wydania/aplikacja.sh``): shellcheck obejmuje wszystkie skrypty powłoki | zespół (git) | tak |
| `test_cennik_kredytow.py` | Cennik kredytów (decyzja właściciela 04.10.2026): zapis do pamięci modelu, dopłata czasowa | zespół (git) | tak |
| `test_chmura_klient.py` | Chmura: zapis pliku z kontrolą wersji tak, jak wysyła go wspólny podgląd plików | zespół (git) | tak |
| `test_chmura_konta.py` | Własne konta Nextcloud dla planów z synchronizacją (atrapa Nextclouda w pamięci) | zespół (git) | tak |
| `test_cloud.py` | Testy narzędzi chmury osobistej (Nextcloud przez WebDAV) | zespół (git) | tak |
| `test_dokumentacja_ukladu.py` | Dokumentacja operacyjna opisuje układ ns341156, a nie dawny układ katalogu projektu | zespół (git) | tak |
| `test_dopiski.py` | Wiadomości dopisane w trakcie pracy agenta (``nexus.dopiski``) | zespół (git) | tak |
| `test_dzienniki.py` | Dzienniki aplikacji bez pełnych adresów e-mail: skrzynki, poczta portalu i kolejka korespondencji | zespół (git) | tak |
| `test_dzienniki_json.py` | Dzienniki JSON: pola stałe, kontekst zadania, maskowanie adresów i tokenów | zespół (git) | tak |
| `test_dzierzawa_powiadomienia.py` | Dzierżawa procesu i proces powiadomień: jedna instancja słucha kanału | zespół (git) | tak |
| `test_edycja_plikow.py` | Edycja plików rozmów: odczyt i zapis treści z kontrolą If-Match | zespół (git) | tak |
| `test_edycja_plikow_kod.py` | Zapis pliku z okna (nadpisanie) – część serwera Kodu | zespół (git) | tak |
| `test_file_service.py` | Pliki widziane przez narzędzia: tylko pliki konta, dla którego pracuje narzędzie | zespół (git) | tak |
| `test_higiena.py` | Higiena komentarzy w kodzie warstwy serwerowej: bez kodów roboczych i bez kroniki zmian | zespół (git) | tak |
| `test_gotowosc_procesu_roboczego.py` | Gotowość procesu roboczego: brak programu narzędzi zatrzymuje start albo tylko zapisuje błąd | zespół (git) | tak |
| `test_identyfikator_procesu_roboczego.py` | Identyfikator procesu roboczego nie powtarza się, gdy nowy proces dostanie PID poprzedniego | zespół (git) | tak |
| `test_importy.py` | Moduły, od których startuje usługa, importują się w świeżym interpreterze | zespół (git) | tak |
| `test_incognito.py` | Rozmowy incognito: poza listą, eksportem, Plikami, historią i bazą wiedzy; kasowane po końcu | zespół (git) | tak |
| `test_indeksy.py` | Uzgadnianie indeksów schematu poza startem usług (``nexus-cli schemat --indeksy``) | zespół (git) | tak |
| `test_instalacja_sumy.py` | deploy/instalacja.sh: binarium Qdranta pobrane z sieci przechodzi kontrolę SHA-256 przed rozpakowaniem | zespół (git) | tak |
| `test_instrukcje_programow.py` | Instrukcje programów serwera (skille): narzędzie ``program_instrukcja`` i generator indeksu | zespół (git) | tak |
| `test_integralnosc_wydania.py` | Integralność wersji: manifest SHA-256 budowy i kontrola cykliczna production i stagingu | zespół (git) | tak |
| `test_izolacja_kont.py` | Izolacja kont: rozmowy, pliki i przebiegi widzi wyłącznie ich właściciel | zespół (git) | tak |
| `test_jednostki_systemd.py` | Jednostki systemd z szablonów i wartości serwera ns341156 | zespół (git) | tak |
| `test_jednostki_procesow.py` | Szablony jednostek procesów media, powiadomień i alarmów z szablonów platformy | zespół (git) | tak |
| `test_jezyk_witryny.py` | Kontrola języka tekstów witryny (``deploy/seo/jezyk_witryny.py``) | zespół (git) | tak |
| `test_kanaly.py` | Kanały dla wyszukiwarek: mapa witryny, robots.txt i zgodność obu z trasowaniem portalu | zespół (git) | tak |
| `test_katalog_serwera.py` | Katalog programów serwera przed wydaniem: skille, ścieżki i działanie programów | zespół (git) | tak |
| `test_katalog_zadania_watek.py` | Katalog zadania znika w wątku puli, a nie w pętli zdarzeń procesu roboczego | zespół (git) | tak |
| `test_katalogi_danych.py` | Katalogi danych kont i katalogi robocze jako ustawienia (przeprowadzka na ns341156) | zespół (git) | tak |
| `test_klon_piaskownica.py` | Klon repozytorium modułu Kod idzie przez piaskownicę: czyste środowisko, sieć przez proxy | zespół (git) | tak |
| `test_kod_terminal.py` | Terminal pomocniczy modułu Kod: wykonanie polecenia w projekcie i jego granice | zespół (git) | tak |
| `test_kolejka_priorytety.py` | Priorytety kolejki, ponowienia błędów przejściowych, zadania martwe, pule rozmów, widok kolejki | zespół (git) | tak |
| `test_klienci_aktualizacje.py` | Wersje minimalne klientów i kanał aktualizacji Nexus Desktop | zespół (git) | tak |
| `test_magazyn.py` | Magazyn plików: dysk i S3 (klient w pamięci), wybór z konfiguracji, migracja plików | zespół (git) | tak |
| `magazyn_s3_pomoc.py` | Klient S3 w pamięci do testów magazynu | zespół (git) | tak |
| `test_porzadki_migawki.py` | Proces porządków i migawki zapisów sesji CLI | zespół (git) | tak |
| `test_skalowanie.py` | Dzierżawa gniazda komputera, limit strumieni, pule połączeń, klienci procesów mowy i indeksowania | zespół (git) | tak |
| `test_zdarzenia_sse.py` | Schemat zdarzeń SSE jako jedno źródło typów serwera i klientów | zespół (git) | tak |
| `test_kolejka_zadan.py` | Kolejka zadań od strony klienta: miejsce zadania w kolejce i czas oczekiwania na start | zespół (git) | tak |
| `test_komentarze_historia.py` | Zapadka komentarzy z narracją historii i datami w kodzie klientów | zespół (git) | tak |
| `test_konfiguracja_cli.py` | Konfiguracja Claude Code CLI agenta (plan naprawczy, część G): flagi, plik ``--settings``, | zespół (git) | tak |
| `test_konta_claude.py` | Kilka kont Claude w profilu CLI: wybór, przerwy po limicie i przejście przebiegu na inne konto | zespół (git) | tak |
| `test_konto.py` | Ustawienia konta: profil z Nexus Home, preferencje, sesje i eksport danych | zespół (git) | tak |
| `test_code_cli_profile.py` | Broker Code CLI, jego klient oraz szybkie pytanie i kontrola kont przez profile ``nexus/*`` | zespół (git) | tak |
| `test_kontrole.py` | Rejestr kontroli diagnostyki w modułach ``nexus.kontrole``, tryb cykliczny i pętle produkcyjne | zespół (git) | tak |
| `test_kontrole_konfiguracja.py` | Kontrola „pliki konfiguracji”: ręczne kopie „*.przed-*” w katalogu konfiguracji dają ostrzeżenie | zespół (git) | tak |
| `test_kontrole_limit_czasu.py` | Kontrola „limit czasu zadania”: różnica wobec wartości domyślnej musi mieć zapisaną decyzję | zespół (git) | tak |
| `test_kontrole_poczta_certyfikat.py` | Kontrola „certyfikat poczty”: timer danaco-mail-cert musi działać tam, gdzie jest serwer poczty | zespół (git) | tak |
| `test_kontrole_staging.py` | Kontrola „ścieżki etapu”: staging widzi production wyłącznie przez gniazda bazy i Valkey | zespół (git) | tak |
| `test_kontrole_ptrace.py` | Kontrola „ptrace”: ``kernel.yama.ptrace_scope`` co najmniej 1 | zespół (git) | tak |
| `test_kontrole_rola_bazy.py` | Kontrola „rola bazy”: ostrzeżenie, gdy aplikacja łączy się z PostgreSQL superużytkownikiem | zespół (git) | tak |
| `test_korespondencja.py` | Korespondencja stała Nexusa: szablony, nadawca i kolejka wysyłki | zespół (git) | tak |
| `test_kredyty.py` | Kredyty konta: cennik pracy w Nexusie i rozliczenie w księdze Nexus Home | zespół (git) | tak |
| `test_licznik_prob.py` | Licznik nieudanych prób w Valkey: blokada po limicie, zerowanie po sukcesie, rezerwa w pamięci | zespół (git) | tak |
| `test_wylogowanie_zaplecza.py` | Odbiorca wylogowania jednokrotnego z Home: podpis, jednorazowość `jti`, skutek dla sesji | zespół (git) | tak |
| `test_zakres_narzedzi_klucza.py` | Narzędzia agenta ograniczone do zakresów klucza urządzenia, którym zlecono przebieg | zespół (git) | tak |
| `test_licznik_logowan.py` | Licznik nieudanych prób logowania nie zostawia w pamięci wpisów, które niczego nie blokują | zespół (git) | tak |
| `test_limit_zadan_komunikat.py` | Komunikat odmowy przy pełnym limicie zadań naraz | zespół (git) | tak |
| `test_metryki_alerts.py` | Metryki Prometheus, punkt gotowości, identyfikator żądania i alarmy progowe | zespół (git) | tak |
| `test_marka_w_repozytorium.py` | Pakiety marki w gicie: lekkie źródła wymagane przez interfejs, bez renderów i nagrań | zespół (git) | tak |
| `test_materialy_daty.py` | Daty materiałów portalu z nagłówka pliku (``opublikowano``, ``zmieniono``) | zespół (git) | tak |
| `test_materialy_portalu_tresci.py` | Treści portalu w ``docs/architecture/nexus/portal``: tytuły SEO 30–60 znaków, kontrakt adresów stron | zespół (git) | tak |
| `test_materialy_prerender.py` | Prerender po publikacji materiału (``nexus.portal.prerender``) i kontrola ``deploy/seo/surowy.py`` | zespół (git) | tak |
| `test_materialy_przyklady.py` | Pliki przykładowe witryny: każdy odnośnik ``/przyklady/…`` w treściach portalu | zespół (git) | tak |
| `test_miniatury_usuwanie.py` | Usunięcie pliku kasuje też jego miniaturę; sprzątanie usuwa miniatury plików, których już nie ma | zespół (git) | tak |
| `test_migracje.py` | Migracje schematu (Alembic): pusta baza, baza sprzed migracji, zgodność z modelami, start procesów | zespół (git) | tak |
| `test_migracje_dodajace.py` | Rewizje po początkowej są wyłącznie dodające: starsza wersja działa na nowszym schemacie | zespół (git) | tak |
| `test_most_mcp.py` | Most do serwera MCP: przelotka w piaskownicy ↔ gniazdo ↔ serwer narzędzi na zewnątrz | zespół (git) | tak |
| `test_narzedzie_srodowisko.py` | Narzędzie ``srodowisko`` (strefy środowisk: Windows) z atrapą usługi ``danaco-srodowiska`` | zespół (git) | tak |
| `test_nexus_cli.py` | `deploy/nexus-cli.sh` uruchamia kod wersji etapu, a nie drzewa roboczego | zespół (git) | tak |
| `test_nexus_one.py` | Token Nexus One z Nexus Home w API asystenta i chmury: zakresy, odbiorca, 402, uprawnienia, SSE | zespół (git) | tak |
| `test_rodziny_organizacje.py` | Rodziny i organizacje: członkostwo, zaproszenia, zasady Chromium dziecka i organizacji, katalog zasad, usunięcie konta, punkty wewnętrzne dla Home | zespół (git) | tak |
| `test_nexus_one_api_przegladarki.py` | Nexus One: dostęp WebDAV urządzenia, zasady profilu, następne wydarzenia kalendarza | zespół (git) | tak |
| `test_nowosci.py` | „Co nowego”: wykaz zmian wydania czytany z dziennika zmian | zespół (git) | tak |
| `test_obrazy_gumka.py` | Gumka z edytora obrazu w Plikach: maska jako data URL PNG → zlecenie 202 → nowy plik | zespół (git) | tak |
| `test_ocr_core.py` | Testy rdzenia OCR: przygotowanie obrazu, warstwa tekstowa PDF, silnik Tesseract | zespół (git) | tak |
| `test_oczekujace_konta.py` | Działania oczekujące (szkice maili, usunięcia wydarzeń) widzi i wykonuje tylko konto, które je zleciło | zespół (git) | tak |
| `test_opis_przed_uzyciem.py` | Opis programu obowiązkowy przed pierwszym użyciem w zadaniu (krok C10 planu naprawczego) | zespół (git) | tak |
| `test_piaskownica.py` | Piaskownica agenta: co proces CLI widzi, a czego nie | zespół (git) | tak |
| `test_pliki.py` | Przestrzeń plików konta: katalogi użytkownika, filtrowanie, wyszukiwanie, porządkowanie | zespół (git) | tak |
| `test_pliki_baza_wiedzy.py` | Usunięcie zaindeksowanego pliku w module Pliki usuwa też jego fragmenty z bazy wiedzy | zespół (git) | tak |
| `test_pochodzenie.py` | Wyniki programów generatywnych oznaczone jako treść AI (IPTC ``DigitalSourceType``, pierwszy etap) | zespół (git) | tak |
| `test_poczta_certyfikat.py` | Kopia i kontrola certyfikatu poczty (``deploy/poczta/danaco-mail-cert``) | zespół (git) | tak |
| `test_poczta_stalwart.py` | Serwer poczty Stalwart w repozytorium (deploy/poczta, platforma/caddy/mail.caddy repozytorium głównego) | zespół (git) | tak |
| `test_podglad_plikow.py` | Nagłówki ramek dla podglądu plików w czacie | zespół (git) | tak |
| `test_podglad_www.py` | Testy trybu podglądu stron z narzędziami inspekcji | zespół (git) | tak |
| `test_podpis_pulpitu.py` | Podpis Authenticode Nexus Desktop (desktop/podpisz.sh) na certyfikacie próbnym | zespół (git) | tak |
| `test_pomiar_koszyka.py` | Pomiar koszyka zadań wzorcowych: koszyk, pliki wejściowe, przebiegi przez API i zbiór z bazy | zespół (git) | tak |
| `test_portal.py` | Testy portalu produktowego: treści, ochrona punktów edycyjnych, kanały SEO i konta klientów | zespół (git) | tak |
| `test_portal_eksport.py` | Eksport opublikowanych treści portalu do budowy witryny rodziny Nexus (osobne repozytorium) | zespół (git) | tak |
| `test_postgres.py` | Testy na PostgreSQL: kolejka zadań, odzyskiwanie przerwanych zadań, pełny przebieg | zespół (git) | tak |
| `test_programy.py` | Wszystkie programy serwera w rozmowie: spis (``server_programs``) i piaskownica (``run_program``) | zespół (git) | tak |
| `test_programy_serwera.py` | Programy serwera dla agenta: dziedziny na starcie, programy dziedziny na żądanie, ukryte narzędzia | zespół (git) | tak |
| `test_projekt_kod.py` | Ikony i zestaw stron: wyszukiwanie ikon, witryny z Web Kitu, szablony i uwagi o zasobach | zespół (git) | tak |
| `test_przebieg_blad_bazy.py` | Chwilowy błąd bazy w trakcie przebiegu nie wyłącza anulowania, sygnału życia ani strażnika kredytów | zespół (git) | tak |
| `test_przebieg_wyjatek_poza_obsluga.py` | Wyjątek przebiegu poza obsługą w ``AgentRunner.execute`` nie zostawia przebiegu w stanie „running” | zespół (git) | tak |
| `test_staging_setup.py` | `deploy/wydania/staging-setup.sh`: przedsionek na zasobach osobnych od produkcji | zespół (git) | tak |
| `test_przegladarka_agenta.py` | Przeglądarka agenta i zestaw stron: narzędzia, granice adresów, sterownik | zespół (git) | tak |
| `test_przegladarka_na_zywo.py` | Przeglądarka agenta na żywo: sterownik (gniazdo sesji CDP, proxy, sterowanie, bezczynność) | zespół (git) | tak |
| `test_przestrzen_konta.py` | Przestrzeń konta przy przyjmowaniu plików | zespół (git) | tak |
| `test_przybornik.py` | Szybka akcja przybornika: jedno polecenie na zaznaczonym tekście, bez rozmowy | zespół (git) | tak |
| `test_publikacja_stron.py` | Kontrola planu dla publikacji stron klientów (``platnosci.publikacja``, ``NEXUS_STRONY_LIMITY``) | zespół (git) | tak |
| `test_pulapy.py` | Pułap kredytów jednego zadania według krotności pracy agenta z planu Nexus Home | zespół (git) | tak |
| `test_pulpit.py` | Nexus Desktop: WebSocket komputerów i przekaźnik narzędzi pc_* (fałszywy komputer) | zespół (git) | tak |
| `test_qdrant_klucz.py` | Klucz API Qdranta: bez ustawienia połączenie jak dotąd, z plikiem klucza — klucz wszędzie | zespół (git) | tak |
| `test_research.py` | Testy modułu Research: ochrona SSRF, pobieranie stron, bazy prac naukowych, narzędzia i API | zespół (git) | tak |
| `test_retencja_dziennikow.py` | Retencja dzienników: dobowy dziennik serwera MCP i sprzątanie dzienników poczty | zespół (git) | tak |
| `test_rozszerzenie.py` | Testy modułu API rozszerzenia przeglądarki | zespół (git) | tak |
| `test_ruch_kopia.py` | Kopia kodu referencyjnego pakietu ruchu w interfejsie nie rozjeżdża się z pakietem | zespół (git) | tak |
| `test_runner_node_bin.py` | Wybór binarki Node dla proxy MCP: brak dostępu do katalogu wersji Code CLI nie przerywa przebiegu (zapas z PATH) | zespół (git) | tak |
| `test_scena_hero.py` | Scena hero strony produktu: wycinek filmu budowany przy zasobach (frontend/scripts/scena-hero.py) | zespół (git) | tak |
| `test_sciezki_instalacji.py` | Ścieżki instalacji w ustawieniach: domyślnie układ serwera ns341156, nadpisywane zmiennymi | zespół (git) | tak |
| `test_sciezki_programow.py` | Ścieżki programów serwera: $NEXUS_PROGRAMS_DIR według dziedzin, usługi samego Nexusa w $NEXUS_SERVICES_DIR | zespół (git) | tak |
| `test_serwer_narzedzi_bledy.py` | Serwer narzędzi MCP: nieoczekiwany błąd narzędzia nie przekazuje modelowi i klientowi wnętrza serwera | zespół (git) | tak |
| `test_sesja_bez_konta.py` | Sesja okna albo klucz urządzenia konta, którego Nexus Home już nie zna, nie dostaje żadnych danych | zespół (git) | tak |
| `test_skrzynki.py` | Moduł skrzynek: założenie przy opłaconym planie, nazwy i kolizje, wyłączony moduł (atrapa Stalwarta) | zespół (git) | tak |
| `test_slady.py` | Ślady OpenTelemetry: identyfikator śladu to run_id, rodzic przechodzi do serwera MCP | zespół (git) | tak |
| `test_stronicowanie.py` | Stronicowanie listy rozmów i historii rozmowy | zespół (git) | tak |
| `test_skrzynki_api.py` | Trasy ``/api/poczta/skrzynki``: izolacja kont i moduł wyłączony bez ustawień Stalwarta | zespół (git) | tak |
| `test_skrzynki_klient.py` | Klient API zarządzania Stalwarta: kształt wywołań JMAP i obsługa błędów (atrapa HTTP) | zespół (git) | tak |
| `test_skrzynki_uzgodnienie.py` | Cykl życia skrzynek: wstrzymanie po wygaśnięciu subskrypcji, eksport i skasowanie po 30 dniach | zespół (git) | tak |
| `test_speech.py` | Testy transkrypcji mowy (faster-whisper) | zespół (git) | tak |
| `test_srodowisko.py` | Plik `.env.example` musi dać się wczytać i powłoką, i systemd | zespół (git) | tak |
| `test_assetlinks.py` | Testy `/.well-known/assetlinks.json` (odciski aplikacji Android) i flagi `GET /api/urzadzenia/nexus-one` | zespół (git) | tak |
| `test_start.py` | Testy modułu „start”: pobieranie instalatorów, Web Push, zadania w toku, tryb osadzony | zespół (git) | tak |
| `test_start_cli_sprzatanie.py` | Nieudany start CLI nie zostawia otwartego mostu MCP ani katalogów zadania | zespół (git) | tak |
| `test_sumy_programow.py` | Sumy programów agenta w rejestrze katalogu: kontrola doctor | zespół (git) | tak |
| `test_terminal_ws.py` | Terminal powłoki przez WebSocket: uwierzytelnienie, ``Origin``, limity i prawdziwa powłoka | zespół (git) | tak |
| `test_tools.py` | Testy narzędzi agenta wykonywanych bezpośrednio (bez modelu) | zespół (git) | tak |
| `test_tozsamosc.py` | Silnik nie wychodzi na wierzch: ani w instrukcji agenta, ani w interfejsie | zespół (git) | tak |
| `test_tresci_portalu_bez_konta_probnego.py` | Treści portalu (docs/architecture/nexus/portal) bez konta próbnego, wejścia bez rejestracji i dawnych planów | zespół (git) | tak |
| `test_tworczy.py` | Testy modułów twórczych: strony WWW, obrazy (tło, gumka), tłumaczenie dokumentów | zespół (git) | tak |
| `test_uslugi_pomocnicze.py` | Szablony usług pomocniczych (pg_hba.conf, valkey.conf, config.yaml Qdranta, Caddyfile chmury, | zespół (git) | tak |
| `test_usuwanie_konta.py` | Usunięcie danych konta: tylko dane tego konta, razem z plikami na dysku; konto właściciela nietykalne | zespół (git) | tak |
| `test_uwagi_witryny.py` | Uwagi o witrynie przed publikacją: zasoby z cudzych serwerów i cudze adresy kanoniczne | zespół (git) | tak |
| `test_wlasciciel_wymagany.py` | Pominięte konto w usłudze plików, bazie wiedzy i kontekście narzędzia to błąd wywołania | zespół (git) | tak |
| `test_wlasni_agenci.py` | Agenci zdefiniowani przez użytkownika: tworzenie, uruchamianie, rozdział kont | zespół (git) | tak |
| `test_wydania.py` | Haki wydań Nexusa (deploy/wydania/aplikacja.sh) uruchamiane wspólnymi skryptami wydań | zespół (git) | tak |
| `test_wysylka_probna.py` | Próba korespondencji stałej (narzedzia/poczta/wysylka_probna.py): kontrola treści, wysyłka lokalna | zespół (git) | tak |
| `test_wznowienie_bez_sesji.py` | Wznowienie przebiegu, którego zapis sesji CLI nie przetrwał, przekazuje modelowi treść zadania | zespół (git) | tak |
| `test_wznowienie_rozliczenie.py` | Wznowiony przebieg nie obciąża drugi raz za wywołania narzędzi rozliczone przed wznowieniem | zespół (git) | tak |
| `test_xml_bezpieczny.py` | XML z sieci (WebDAV, CalDAV, arXiv) rozbierany przez defusedxml — bez encji i odwołań zewnętrznych | zespół (git) | tak |
| `test_zadania_modulow.py` | Zadania modułów twórczych w bazie: kolejka, odzyskiwanie po restarcie, proces media | zespół (git) | tak |
| `test_zaleznosci_npm.py` | Zależności npm: wersje z poprawkami podatności i skan osv-scanner wszystkich blokad | zespół (git) | tak |
| `test_zasoby_biblioteki.py` | Biblioteki materiałów serwera: wykaz i wstawianie do szkicu strony | zespół (git) | tak |
| `test_zaznaczanie.py` | Zaznaczanie obiektu myszką: prośba agenta (``ask_user_selection``) i moduł „Wycinanie” | zespół (git) | tak |
| `test_zewnetrzne.py` | Zasoby z cudzych serwerów ściągnięte do strony (``site_vendor_assets``) | zespół (git) | tak |
| `test_zgloszenia.py` | Formularz kontaktowy: powiadomienie zespołu, potwierdzenie dla nadawcy, znacznik odpowiedzi | zespół (git) | tak |
| `test_znaczniki.py` | Znaczniki strony wstawiane po stronie serwera | zespół (git) | tak |
| `test_events.py` | szyna powiadomień zadań: powrót do Redisa po jego przerwie | zespół (git) | tak |
| `test_izolacja_narzedzi.py` | izolacja narzędzi domyślnie włączona: ustawienie, odmowa bez `bwrap`, kontrola | zespół (git) | tak |
| `test_klucze_urzadzen_zakres.py` | klucze urządzeń: termin, zakresy i wpisy dziennika audytowego | zespół (git) | tak |
| `test_limit_zadan.py` | ograniczenie częstości żądań API | zespół (git) | tak |
| `test_narzedzia_limity.py` | limity zasobów i izolacja plikowa programów narzędzi | zespół (git) | tak |
| `test_narzedzie_srodowisko_studio.py` | narzędzie `srodowisko`, strefa studia projektowego | zespół (git) | tak |
| `test_studio_podglad.py` | podgląd piaskownicy studia: tylko właściciel rozmowy | zespół (git) | tak |
| `test_uklad.py` | układ katalogów etapów | zespół (git) | tak |
| `test_wizerunek.py` | Zgoda na wizerunek: rejestr zgód, kontrola programów twarzy, wycofanie z usunięciem danych, zgoda znika z kontem | zespół (git) | tak |
| `test_wspolna_przestrzen_asystenta.py` | Jeden asystent na użytkownika: rozmowy z Nexusa, Nexus One i Nexus Mail w przestrzeni konta, izolacja między kontami | zespół (git) | tak |
| `test_zdarzenia_konta_home.py` | zdarzenia Home o koncie: usunięcie konta, dane ponad plan, wyzwalacz audytu | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
