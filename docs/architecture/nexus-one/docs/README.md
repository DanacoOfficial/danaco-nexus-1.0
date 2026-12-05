# docs — Dokumentacja Nexus One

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

## Cel
Dokumenty produktu: wymagania i architektura, rejestr decyzji, badania kodu Chromium, bezpieczeństwo, stan weryfikacji, wydania, integracje, projekt wizualny oraz instrukcje instalacji i plan wersji Android.

## Kto korzysta
Właściciel produktu, dewelopersi, projektanci, testerzy i administratorzy. Rejestr wszystkich decyzji: [Rejestr decyzji](../../../adr/nexus-one/decisions.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `architecture/` | wymagania, architektura, model danych, kontrakty, sekwencje, doświadczenie użytkownika, widoki WebUI ([Architektura i wymagania](architecture/README.md)) | człowiek | tak |
| `adr/` | dokumenty decyzji ([Dokumenty decyzji](../../../adr/nexus-one/README.md)) | człowiek | tak |
| `research/` | badania kodu Chromium ([Badania kodu Chromium 154.0.8037.57](research/README.md)) | człowiek | tak |
| `security/` | model zagrożeń i kontrola ASVS ([Bezpieczeństwo](security/README.md)) | człowiek | tak |
| `validation/` | stan weryfikacji kontroli ([Weryfikacja](validation/README.md)) | człowiek | tak |
| `wydania/` | opisy wydań przeglądarki i raporty konfliktów przy przejściu na nową wersję Chromium ([Wydania Nexus One](wydania/README.md)) | człowiek i `update-chromium.py` | tak |
| `integration/` | integracje z Nexusem i Nexus Home ([Integracje Nexus One z innymi aplikacjami](integration/README.md)) | człowiek | tak |
| `design/` | projekt wizualny i zrzuty stron ([Projekt wizualny Nexus One](design/README.md)) | człowiek | tak |
| `android-plan.md` | Android: plan i stan | człowiek | tak |
| `instalacja-uzytkownik.md` | [Instalacja i pierwsze uruchomienie](instalacja-uzytkownik.md) | człowiek | tak |
| `instalacja-wlasciciel.md` | [Instalacja i sprawdzenie (dla właściciela i administratora)](instalacja-wlasciciel.md) | człowiek | tak |

## Sprzątanie
Katalog zawiera dokumenty; nieaktualne usuwa się razem z odsyłaczami do nich.

---

*Koniec dokumentu. docs — Dokumentacja Nexus One — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
