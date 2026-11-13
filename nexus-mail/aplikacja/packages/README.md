# Nexus Mail — Pakiety klienckie

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Pakiety klienckie |
| **Klasa dokumentu** | Nawigacja |
| **Odbiorcy** | deweloper aplikacji Nexus Mail, agent budujący klientów, kontrola wydań Nexus Mail |
| **Przeznaczenie** | Wymienia pakiety wspólne aplikacji klienckich, aby deweloper znalazł pakiet i jego opis. |
| **Zakres** | wykaz pakietów w katalogu `aplikacja/packages/`, zasady sprzątania katalogu |
| **Poza zakresem** | opis działania pakietu (README każdego pakietu), aplikacje klienckie ([Aplikacje klienckie](../apps/README.md)) |
| **Dokument nadrzędny** | [Nexus Mail — monorepo klientów](../README.md) |
| **Dokumenty powiązane** | [Pakiet brand](brand/README.md) · [Pakiet design-system](design-system/README.md) · [Pakiet i18n](i18n/README.md) · [Aplikacje klienckie](../apps/README.md) |
| **Źródła normatywne** | zawartość katalogu `aplikacja/packages/` |
| **Zasada nadrzędna** | Wykaz odzwierciedla katalog `packages/`; katalog bez wpisu w wykazie jest usterką dokumentu. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Sprzątanie](#4-sprzątanie)
5. [Kryteria odbioru](#5-kryteria-odbioru)

---

## 1. Cel

Pakiety wspólne aplikacji klienckich Nexus Mail.

---

## 2. Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `bff/` | warstwa BFF z sesją i proxy JMAP | zespół (git) | tak |
| `brand/` | `@nexus-mail/brand`: znak Nexus Mail i generator zasobów ([opis](brand/README.md)) | zespół (git) | tak |
| `client-core/` | `@nexus-mail/client-core`: logika wspólna desktopu i mobile (logowanie, konto, poczta, kalendarz, asystent, push) | zespół (git) | tak |
| `design-system/` | `@nexus-mail/design-system`: tokeny, motywy i komponenty ([opis](design-system/README.md)) | zespół (git) | tak |
| `domain/` | model domeny poczty | zespół (git) | tak |
| `i18n/` | `@nexus-mail/i18n`: teksty, odmiana przez liczebnik, formatowanie dat i liczb (pl, en) ([opis](i18n/README.md)) | zespół (git) | tak |
| `jmap-client/` | klient JMAP | zespół (git) | tak |
| `sync/` | synchronizacja klientów | zespół (git) | tak |

---

## 4. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym
wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

---

## 5. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Każdy katalog z `aplikacja/packages/` ma wpis w wykazie | porównanie `ls aplikacja/packages` z rozdziałem „Wykaz” |
| Każdy wpis wykazu wskazuje istniejący katalog | `ls aplikacja/packages` |

---

*Koniec dokumentu. Pakiety klienckie — Nawigacja, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
