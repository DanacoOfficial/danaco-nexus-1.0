# Aktualizator (`//chrome/updater`) i protokół Omaha

| Element | Ścieżka | Rola |
|---|---|---|
| Aktualizator | `chrome/updater/` | usługa systemowa/użytkownika (Windows, macOS) |
| Usługa aktualizacji | `chrome/updater/update_service_impl.cc` | sprawdzanie, pobieranie, instalacja |
| Branding updatera | `chrome/updater/branding.gni` | nazwy, identyfikatory, adresy serwera |
| Klient protokołu | `components/update_client/update_client.h` | Omaha 4 (JSON) |
| Serializacja | `components/update_client/protocol_serializer_json.cc` | format żądania `updatecheck`, `event`, `ping` |
| CUP | `components/client_update_protocol/cup.cc` | podpis odpowiedzi serwera ECDSA (ochrona przed podstawieniem) |
| Różnicowe | `components/zucchini/` | łatki binarne |
| Instalator Windows | `chrome/installer/mini_installer/`, `chrome/installer/setup/` | instalacja/aktualizacja plików |
| Pakiety Linux | `chrome/installer/linux/debian/`, `chrome/installer/linux/rpm/` | deb, rpm, skrypty repozytorium |

## Wnioski dla Nexus (ADR-0007)

- Branding updatera przez `chrome/updater/branding.gni` (łatka) — nazwa „Nexus One Updater”, adres
  `https://update.<domena>/service/update2/json`, klucz publiczny CUP.
- Serwer aktualizacji w `infrastruktura/update-server` implementuje odpowiedzi Omaha 4 z podpisem CUP.
- Linux: pakiety z `chrome/installer/linux` z nazwą `nexus-one`, repozytoria APT/RPM podpisane GPG.
