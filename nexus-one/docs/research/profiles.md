# System profili

| Element | Ścieżka | Rola |
|---|---|---|
| `Profile` | `chrome/browser/profiles/profile.h` | kontekst przeglądania (katalog danych, prefs, usługi) |
| `ProfileImpl` | `chrome/browser/profiles/profile_impl.cc` | implementacja profilu na dysku |
| `ProfileManager` | `chrome/browser/profiles/profile_manager.cc` | tworzenie, ładowanie, usuwanie profili |
| `ProfileAttributesStorage` | `chrome/browser/profiles/profile_attributes_storage.cc` | metadane profili w `Local State` (nazwa, avatar, stan) |
| Fabryki usług | `components/keyed_service/content/browser_context_keyed_service_factory.h`, `chrome/browser/profiles/profile_keyed_service_factory.h` | jedna instancja usługi na profil, zależności między usługami |
| Profil incognito | `chrome/browser/profiles/off_the_record_profile_impl.cc` | profil tymczasowy powiązany z oryginalnym |
| Nadzorowani użytkownicy | `components/supervised_user/` | filtrowanie URL, ustawienia rodzica |

## Wnioski dla Nexus

- Typ profilu Nexus (prywatny/biznesowy/rodzinny) przechowywany w `ProfileAttributesStorage` (nowy klucz)
  i w prefach profilu; usługa `NexusProfileTypeService` (KeyedService) udostępnia go innym usługom.
- Profil biznesowy: polityki z chmury Nexus (Account → `organizations`) ładowane przez własny
  `PolicyProvider` na poziomie profilu; SSO przez konto Nexus organizacji.
- Profil rodzinny: filtr treści na bazie `components/supervised_user/core/browser/` (listy dozwolone/blokowane,
  `SupervisedUserURLFilter`) bez usług Google (Family Link) — reguły z konta Nexus rodzica.
- Każdy profil ma własne konto Sync (osobny `SyncService` per profil — natywnie w Chromium).
