---
status: accepted
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0010. Brak kluczy Google API i usług Google

## Kontekst i problem

Chromium domyślnie komunikuje się z usługami Google: Sync, Safe Browsing, geolokalizacja, podpowiedzi
wyszukiwania, tłumaczenie, raporty awarii, metryki UMA, GCM, komponenty (`component_updater`), wyszukiwarka
domyślna. Nexus nie posiada kluczy Google API i nie może przekazywać danych użytkowników Google poza jawnie
wybranymi funkcjami.

## Decyzja

| Obszar | Działanie | Mechanizm |
|---|---|---|
| Klucze API | brak; `google_api_key=""`, `google_default_client_id=""`, `google_default_client_secret=""` w `args.gn`; ostrzeżenie o brakujących kluczach wyłączone łatką | `google_apis/BUILD.gn`, `chrome/browser/ui/startup/google_api_keys_infobar_delegate.cc` |
| Sync | przekierowany na Nexus (ADR-0005) | `components/sync/base/sync_util.cc` (`kSyncServiceURL`) |
| Logowanie Google w przeglądarce | zastąpione kontem Nexus | `chrome/browser/signin/` + `nexus/browser/account/` |
| Metryki UMA, raporty awarii | zgoda domyślnie wyłączona; adres serwera metryk pusty, więc nawet po zgodzie nic nie jest wysyłane; raporty awarii Crashpad zapisywane lokalnie | łatka `chrome/browser/metrics/`, `components/metrics/metrics_service_client.cc` |
| Safe Browsing | domyślnie wyłączony (wymaga serwerów Google); użytkownik może go włączyć w ustawieniach z informacją o przekazywaniu skrótów adresów do Google | preferencja `safebrowsing.enabled` domyślnie `false` |
| Podpowiedzi wyszukiwania i wyszukiwarka domyślna | lista wyszukiwarek bez Google jako domyślnej (DuckDuckGo domyślnie, Google dostępny do wyboru) | `third_party/search_engines_data/resources/definitions/prepopulated_engines.json` |
| Tłumaczenie stron | wyłączone domyślnie (serwis Google) | preferencja `translate.enabled` domyślnie `false` |
| GCM/Push | Web Push działa przez FCM tylko na żądanie strony — wymaga Google; wyłączony | `components/gcm_driver` (brak kluczy → niedostępny) |
| Component updater | działa dla komponentów bezpieczeństwa (CRLSet, certyfikaty) — źródło Google, jawnie opisane w polityce prywatności | `components/component_updater` |
| Chrome Web Store | zachowany (ADR-0008) | — |

## Konsekwencje

- Dobre: brak przepływu danych do Google poza jawnie wybranymi funkcjami (CWS, CRLSet).
- Złe: Web Push niedostępny; Safe Browsing wymaga świadomego włączenia.
