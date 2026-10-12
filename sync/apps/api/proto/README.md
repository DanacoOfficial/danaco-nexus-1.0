# sync/apps/api/proto — Definicje protokołu Sync

## Cel
Kopia definicji protobuf protokołu Chromium Sync w wersji przypiętej do budowy. Serwer mówi protokołem źródłowym bajt w bajt, więc pliki `.proto` są wzięte bez zmian z Chromium
([Serwer protokołu Sync](../../../../docs/adr/0005-sync-protocol-server.md)). Katalog `chromium/` jest odtwarzany w całości skryptem `scripts/sync-proto.sh`, dlatego nie zawiera własnych plików opisowych.

## Kto korzysta
Generator klas protobuf (`buf generate`, protoc-gen-es) i dewelopersi serwera Sync ([Serwer Sync](../../../docs/sync.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `chromium/REVISION` | wersja Chromium i rewizja, z której pochodzi kopia | `sync-proto.sh` | tak |
| `chromium/components/sync/protocol/*.proto` | definicje wiadomości klient–serwer, specyfikacje typów danych (zakładki, hasła, preferencje, historia, urządzenia), Nigori i metadane | `sync-proto.sh` | tak |

## Sprzątanie
Zawartość `chromium/` nie jest edytowana ręcznie; przy podniesieniu wersji Chromium skrypt `sync-proto.sh` kasuje katalog i kopiuje go ponownie.

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |



---

*Koniec dokumentu. sync/apps/api/proto — Definicje protokołu Sync

## Cel
Kopia definicji protobuf protokołu Chromium Sync w wersji przypiętej do budowy. Serwer mówi protokołem źródłowym bajt w bajt, więc pliki `.proto` są wzięte bez zmian z Chromium
([Serwer protokołu Sync](../../../../docs/adr/0005-sync-protocol-server.md)). Katalog `chromium/` jest odtwarzany w całości skryptem `scripts/sync-proto.sh`, dlatego nie zawiera własnych plików opisowych.

## Kto korzysta
Generator klas protobuf (`buf generate`, protoc-gen-es) i dewelopersi serwera Sync ([Serwer Sync](../../../docs/sync.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `chromium/REVISION` | wersja Chromium i rewizja, z której pochodzi kopia | `sync-proto.sh` | tak |
| `chromium/components/sync/protocol/*.proto` | definicje wiadomości klient–serwer, specyfikacje typów danych (zakładki, hasła, preferencje, historia, urządzenia), Nigori i metadane | `sync-proto.sh` | tak |

## Sprzątanie
Zawartość `chromium/` nie jest edytowana ręcznie; przy podniesieniu wersji Chromium skrypt `sync-proto.sh` kasuje katalog i kopiuje go ponownie. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
